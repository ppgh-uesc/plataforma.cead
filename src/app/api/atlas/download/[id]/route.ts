import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionProfile, recordAuditLog } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getStorageProvider } from "@/lib/storage/provider";
import {
  assertSafePublicHttpsUrl,
  sanitizeContentDispositionFilename,
} from "@/lib/security/url-guard";
import type { StorageProviderKind } from "@/types/database";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "Banco não configurado." }, { status: 503 });
    }

    const { id } = await context.params;
    const type = request.nextUrl.searchParams.get("type") ?? "document";
    const token = request.nextUrl.searchParams.get("token")?.trim() || null;

    const session = await getCurrentSessionProfile().catch(() => null);
    const isAdmin =
      session?.profile.status === "approved" && session.profile.role_slug === "administrador";

    const admin = createSupabaseAdminClient();

    // Verifica autorização explícita quando exigida
    const checkAuthorization = async (
      targetType: "document" | "point_image",
      targetId: string
    ) => {
      if (isAdmin) return true;

      if (token) {
        const { data: reqByToken } = await admin
          .from("atlas_download_requests")
          .select("id, status, expires_at, download_count")
          .eq("authorization_token", token)
          .eq("target_type", targetType)
          .eq(targetType === "document" ? "document_id" : "point_id", targetId)
          .eq("status", "approved")
          .maybeSingle();

        if (
          reqByToken &&
          (!reqByToken.expires_at || new Date(reqByToken.expires_at) > new Date())
        ) {
          await admin
            .from("atlas_download_requests")
            .update({ download_count: (reqByToken.download_count ?? 0) + 1 })
            .eq("id", reqByToken.id);
          return true;
        }
      }

      if (session?.userId) {
        const { data: reqByUser } = await admin
          .from("atlas_download_requests")
          .select("id, expires_at, download_count")
          .eq("requester_user_id", session.userId)
          .eq("target_type", targetType)
          .eq(targetType === "document" ? "document_id" : "point_id", targetId)
          .eq("status", "approved")
          .maybeSingle();

        if (
          reqByUser &&
          (!reqByUser.expires_at || new Date(reqByUser.expires_at) > new Date())
        ) {
          await admin
            .from("atlas_download_requests")
            .update({ download_count: (reqByUser.download_count ?? 0) + 1 })
            .eq("id", reqByUser.id);
          return true;
        }
      }

      return false;
    };

    if (type === "point_image") {
      const { data: point } = await admin
        .from("atlas_points")
        .select("*")
        .eq("id", id)
        .eq("is_published", true)
        .maybeSingle();

      if (!point) {
        return NextResponse.json({ error: "Ponto não encontrado." }, { status: 404 });
      }

      if (point.imagem_protegida) {
        const allowed = await checkAuthorization("point_image", point.id);
        if (!allowed) {
          return NextResponse.json(
            { error: "Download bloqueado. Solicite autorização à coordenação do CEAD." },
            { status: 403 }
          );
        }
      }

      if (session?.userId) {
        await recordAuditLog({
          actorId: session.userId,
          action: "atlas.download_point_image",
          entityType: "atlas_points",
          entityId: point.id,
        });
      }

      if (point.imagem_storage_key) {
        const provider = getStorageProvider(
          (process.env.STORAGE_PROVIDER ?? "supabase") as StorageProviderKind
        );
        const dl = await provider.getDownload(
          point.imagem_storage_key,
          `${point.id}.jpg`,
          false
        );
        if (dl.mode === "redirect" && dl.signedUrl) {
          return NextResponse.redirect(dl.signedUrl);
        }
        if (dl.mode === "buffer" && dl.buffer) {
          const safeName = sanitizeContentDispositionFilename(`${point.id}.jpg`, "ponto.jpg");
          return new NextResponse(new Uint8Array(dl.buffer), {
            status: 200,
            headers: {
              "Content-Type": "image/jpeg",
              "Content-Disposition": `attachment; filename="${safeName}"`,
              "X-Content-Type-Options": "nosniff",
              "Cache-Control": "private, no-store",
            },
          });
        }
      }

      if (point.imagem_url) {
        const safeUrl = assertSafePublicHttpsUrl(point.imagem_url);
        const imgRes = await fetch(safeUrl.toString(), { redirect: "error" });
        if (!imgRes.ok) {
          return NextResponse.json({ error: "Imagem indisponível." }, { status: 404 });
        }
        const buf = await imgRes.arrayBuffer();
        const safeName = sanitizeContentDispositionFilename(`${point.id}.jpg`, "ponto.jpg");
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": imgRes.headers.get("content-type") ?? "image/jpeg",
            "Content-Disposition": `attachment; filename="${safeName}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }

      return NextResponse.json({ error: "Imagem indisponível." }, { status: 404 });
    }

    const { data: doc } = await admin
      .from("atlas_documents")
      .select("*")
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle();

    if (!doc) {
      return NextResponse.json({ error: "Documento não encontrado." }, { status: 404 });
    }

    if (doc.requires_authorization) {
      const allowed = await checkAuthorization("document", doc.id);
      if (!allowed) {
        return NextResponse.json(
          { error: "Download restrito mediante autorização administrativa." },
          { status: 403 }
        );
      }
    }

    if (session?.userId) {
      await recordAuditLog({
        actorId: session.userId,
        action: "atlas.download_document",
        entityType: "atlas_documents",
        entityId: doc.id,
      });
    }

    if (doc.storage_key && doc.storage_provider) {
      const provider = getStorageProvider(doc.storage_provider as StorageProviderKind);
      const dl = await provider.getDownload(
        doc.storage_key,
        doc.original_filename ?? "documento.pdf",
        false
      );
      if (dl.mode === "redirect" && dl.signedUrl) {
        return NextResponse.redirect(dl.signedUrl);
      }
      if (dl.mode === "buffer" && dl.buffer) {
        const safeName = sanitizeContentDispositionFilename(
          doc.original_filename ?? "documento.pdf",
          "documento.pdf"
        );
        return new NextResponse(new Uint8Array(dl.buffer), {
          status: 200,
          headers: {
            "Content-Type": doc.mime_type ?? "application/pdf",
            "Content-Disposition": `attachment; filename="${safeName}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }
    }

    if (doc.external_url) {
      const safeUrl = assertSafePublicHttpsUrl(doc.external_url);
      return NextResponse.redirect(safeUrl.toString());
    }

    return NextResponse.json({ error: "Arquivo indisponível." }, { status: 404 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao processar download." },
      { status: 500 }
    );
  }
}
