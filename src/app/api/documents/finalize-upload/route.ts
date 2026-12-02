import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionProfile, recordAuditLog } from "@/lib/auth/session";
import { SupabaseStorageProvider } from "@/lib/storage/drivers/supabase";
import { S3StorageProvider } from "@/lib/storage/drivers/s3";
import { resolveStorageProviderKind } from "@/lib/storage/provider";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { validateUploadMetadata, verifyMagicBytes } from "@/lib/storage/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatBytes, sanitizeFilename } from "@/lib/utils";

const finalizeSchema = z.object({
  storageKey: z.string().trim().min(5).max(300),
  filename: z.string().trim().min(1).max(240),
  mimeType: z.string().trim().max(160).optional().default(""),
  sizeBytes: z.number().int().positive(),
  title: z.string().trim().min(2, "Informe um título para o documento.").max(180),
  description: z.string().trim().max(2000).optional().default(""),
  category_id: z.string().uuid().nullable().optional(),
  group_id: z.string().uuid().nullable().optional(),
  access_scope: z.enum(["all_members", "group_only", "restricted"]).default("all_members"),
  forum_topic_id: z.string().uuid().nullable().optional(),
  forum_post_id: z.string().uuid().nullable().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCurrentSessionProfile();
    if (!ctx || ctx.profile.status !== "approved") {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = finalizeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Metadados inválidos." },
        { status: 400 }
      );
    }

    const meta = parsed.data;
    if (!meta.storageKey.startsWith("docs/") || meta.storageKey.includes("..")) {
      return NextResponse.json({ error: "Chave de armazenamento inválida." }, { status: 400 });
    }

    if (meta.access_scope === "group_only" && !meta.group_id) {
      return NextResponse.json(
        { error: "Selecione o grupo de pesquisa para documentos exclusivos de grupo." },
        { status: 400 }
      );
    }

    const check = validateUploadMetadata({
      filename: meta.filename,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes,
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();

    if (meta.group_id && ctx.profile.role_slug !== "administrador") {
      const { data: membership } = await supabase
        .from("group_members")
        .select("id")
        .eq("group_id", meta.group_id)
        .eq("user_id", ctx.userId)
        .maybeSingle();

      if (!membership) {
        return NextResponse.json(
          { error: "Você não integra o grupo selecionado." },
          { status: 403 }
        );
      }
    }

    const quota = await getStorageQuotaStatus();
    if (quota.usedBytes + meta.sizeBytes > quota.quotaBytes) {
      return NextResponse.json(
        {
          error: `Capacidade de armazenamento insuficiente. Disponível: ${formatBytes(
            quota.remainingBytes
          )}.`,
        },
        { status: 413 }
      );
    }

    const providerKind = resolveStorageProviderKind();
    if (providerKind !== "s3" && providerKind !== "supabase") {
      return NextResponse.json(
        { error: "Provedor de armazenamento não suporta finalização assinada." },
        { status: 400 }
      );
    }

    const storage =
      providerKind === "s3" ? new S3StorageProvider() : new SupabaseStorageProvider();
    const headerBytes = await storage.readHeaderBytes(meta.storageKey, 32);
    if (!verifyMagicBytes(check.extension, headerBytes)) {
      await storage.delete(meta.storageKey);
      return NextResponse.json(
        { error: "Assinatura binária do arquivo não corresponde ao formato declarado." },
        { status: 400 }
      );
    }

    const safeName = sanitizeFilename(meta.filename);
    // Separa INSERT e SELECT para evitar conflito com RLS can_access_document() dentro do RETURNING *
    const { error: insertError } = await supabase.from("documents").insert({
      title: meta.title,
      description: meta.description,
      category_id: meta.category_id ?? null,
      group_id: meta.group_id ?? null,
      access_scope: meta.access_scope,
      storage_provider: providerKind,
      storage_key: meta.storageKey,
      original_filename: safeName,
      extension: check.extension,
      mime_type: check.mimeType,
      size_bytes: meta.sizeBytes,
      checksum_sha256: null,
      uploaded_by: ctx.userId,
      forum_topic_id: meta.forum_topic_id ?? null,
      forum_post_id: meta.forum_post_id ?? null,
    });

    if (insertError) {
      await storage.delete(meta.storageKey);
      return NextResponse.json(
        { error: `Erro ao registrar documento: ${insertError.message}` },
        { status: 500 }
      );
    }

    const { data: inserted, error: selectError } = await supabase
      .from("documents")
      .select("*")
      .eq("storage_key", meta.storageKey)
      .single();

    if (selectError || !inserted) {
      return NextResponse.json(
        { error: `Documento enviado, mas houve falha ao carregar os metadados.` },
        { status: 500 }
      );
    }

    await recordAuditLog({
      actorId: ctx.userId,
      action: "document.upload",
      entityType: "documents",
      entityId: inserted.id,
      details: {
        title: meta.title,
        size_bytes: meta.sizeBytes,
        access_scope: meta.access_scope,
        provider: providerKind,
      },
    });

    return NextResponse.json({ document: inserted }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao finalizar envio do arquivo." },
      { status: 500 }
    );
  }
}
