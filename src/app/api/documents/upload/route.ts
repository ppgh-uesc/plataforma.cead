import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionProfile, recordAuditLog } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStorageProvider } from "@/lib/storage/provider";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { validateUploadBuffer } from "@/lib/storage/validation";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { formatBytes, sanitizeFilename } from "@/lib/utils";

const metadataSchema = z.object({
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

    const rate = await checkRateLimit({
      scope: "doc-upload",
      identifier: `${ctx.userId}:${getClientIp(request)}`,
      maxHits: 20,
      windowSeconds: 300,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Muitos envios em sequência. Aguarde alguns minutos antes de enviar novos arquivos." },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Nenhum arquivo enviado." }, { status: 400 });
    }

    const parsedMeta = metadataSchema.safeParse({
      title: formData.get("title") || file.name,
      description: formData.get("description") || "",
      category_id: formData.get("category_id") || null,
      group_id: formData.get("group_id") || null,
      access_scope: formData.get("access_scope") || "all_members",
      forum_topic_id: formData.get("forum_topic_id") || null,
      forum_post_id: formData.get("forum_post_id") || null,
    });

    if (!parsedMeta.success) {
      return NextResponse.json(
        { error: parsedMeta.error.issues[0]?.message ?? "Metadados inválidos." },
        { status: 400 }
      );
    }

    const meta = parsedMeta.data;
    if (meta.access_scope === "group_only" && !meta.group_id) {
      return NextResponse.json(
        { error: "Selecione o grupo de pesquisa para documentos exclusivos de grupo." },
        { status: 400 }
      );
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

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateUploadBuffer({
      filename: file.name,
      mimeType: file.type,
      buffer,
    });

    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const quota = await getStorageQuotaStatus();
    if (quota.usedBytes + buffer.length > quota.quotaBytes) {
      return NextResponse.json(
        {
          error: `Capacidade de armazenamento insuficiente. Disponível: ${formatBytes(
            quota.remainingBytes
          )}. Contate a administração.`,
        },
        { status: 413 }
      );
    }

    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
    const safeName = sanitizeFilename(file.name);
    const storageKey = `docs/${yyyy}/${mm}/${crypto.randomUUID()}-${safeName}`;

    const provider = getStorageProvider();
    await provider.upload({
      key: storageKey,
      body: buffer,
      contentType: validation.mimeType,
    });

    // Separa INSERT e SELECT para evitar conflito com RLS can_access_document() dentro do RETURNING *
    const { error: insertError } = await supabase.from("documents").insert({
      title: meta.title,
      description: meta.description,
      category_id: meta.category_id ?? null,
      group_id: meta.group_id ?? null,
      access_scope: meta.access_scope,
      storage_provider: provider.kind,
      storage_key: storageKey,
      original_filename: safeName,
      extension: validation.extension,
      mime_type: validation.mimeType,
      size_bytes: buffer.length,
      checksum_sha256: validation.sha256,
      uploaded_by: ctx.userId,
      forum_topic_id: meta.forum_topic_id ?? null,
      forum_post_id: meta.forum_post_id ?? null,
    });

    if (insertError) {
      await provider.delete(storageKey);
      return NextResponse.json(
        { error: `Erro ao registrar documento: ${insertError.message}` },
        { status: 500 }
      );
    }

    const { data: inserted, error: selectError } = await supabase
      .from("documents")
      .select("*")
      .eq("storage_key", storageKey)
      .single();

    if (selectError || !inserted) {
      return NextResponse.json(
        { error: "Documento enviado, mas houve falha ao carregar os metadados." },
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
        size_bytes: buffer.length,
        access_scope: meta.access_scope,
        provider: provider.kind,
      },
    });

    return NextResponse.json({ document: inserted }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro interno ao enviar arquivo." },
      { status: 500 }
    );
  }
}
