import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getStorageProvider } from "@/lib/storage/provider";
import { assertSafePublicHttpsUrl } from "@/lib/security/url-guard";
import type { StorageProviderKind } from "@/types/database";

async function streamFromStorage(
  providerKind: StorageProviderKind,
  storageKey: string,
  filename: string,
  mimeType: string
) {
  const provider = getStorageProvider(providerKind);
  const result = await provider.getDownload(storageKey, filename, true);

  let bytes: ArrayBuffer;
  if (result.mode === "buffer" && result.buffer) {
    bytes = new Uint8Array(result.buffer).buffer;
  } else if (result.mode === "redirect" && result.signedUrl) {
    const upstream = await fetch(result.signedUrl);
    if (!upstream.ok) throw new Error("Falha ao carregar prévia protegida.");
    bytes = await upstream.arrayBuffer();
  } else {
    throw new Error("Arquivo indisponível.");
  }

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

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
    const admin = createSupabaseAdminClient();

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

      if (point.imagem_storage_key) {
        const providerKind = (process.env.STORAGE_PROVIDER ?? "supabase") as StorageProviderKind;
        return await streamFromStorage(
          providerKind,
          point.imagem_storage_key,
          `${point.id}.jpg`,
          "image/jpeg"
        );
      }

      if (point.imagem_url) {
        const safeUrl = assertSafePublicHttpsUrl(point.imagem_url);
        const imgRes = await fetch(safeUrl.toString(), { redirect: "error" });
        if (!imgRes.ok) {
          return NextResponse.json({ error: "Imagem indisponível." }, { status: 404 });
        }
        const buf = await imgRes.arrayBuffer();
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": imgRes.headers.get("content-type") ?? "image/jpeg",
            "Content-Disposition": "inline",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
          },
        });
      }

      return NextResponse.json({ error: "Sem imagem associada." }, { status: 404 });
    }

    const { data: doc } = await admin
      .from("atlas_documents")
      .select("*")
      .eq("id", id)
      .eq("is_published", true)
      .maybeSingle();

    if (!doc || !doc.storage_key || !doc.storage_provider) {
      return NextResponse.json({ error: "Documento protegido não encontrado." }, { status: 404 });
    }

    return await streamFromStorage(
      doc.storage_provider as StorageProviderKind,
      doc.storage_key,
      doc.original_filename ?? "documento.pdf",
      doc.mime_type ?? "application/pdf"
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao gerar prévia." },
      { status: 500 }
    );
  }
}
