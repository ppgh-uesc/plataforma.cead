import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { SupabaseStorageProvider } from "@/lib/storage/drivers/supabase";
import { S3StorageProvider } from "@/lib/storage/drivers/s3";
import { resolveStorageProviderKind } from "@/lib/storage/provider";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { validateUploadMetadata } from "@/lib/storage/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatBytes, sanitizeFilename } from "@/lib/utils";

const prepareSchema = z.object({
  filename: z.string().trim().min(1).max(240),
  mimeType: z.string().trim().max(160).optional().default(""),
  sizeBytes: z.number().int().positive(),
  access_scope: z.enum(["all_members", "group_only", "restricted"]).default("all_members"),
  group_id: z.string().uuid().nullable().optional(),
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
        { error: "Muitos envios em sequência. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = prepareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados do arquivo inválidos." },
        { status: 400 }
      );
    }

    const meta = parsed.data;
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

    if (meta.group_id && ctx.profile.role_slug !== "administrador") {
      const supabase = await createSupabaseServerClient();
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
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
    const safeName = sanitizeFilename(meta.filename);
    const storageKey = `docs/${yyyy}/${mm}/${crypto.randomUUID()}-${safeName}`;

    if (providerKind === "s3") {
      const s3 = new S3StorageProvider();
      const signedUrl = await s3.createSignedPutUpload(storageKey, check.mimeType);
      return NextResponse.json({
        mode: "s3_signed",
        storageKey,
        signedUrl,
        safeName,
        extension: check.extension,
        mimeType: check.mimeType,
      });
    }

    if (providerKind === "supabase" && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const supabaseStorage = new SupabaseStorageProvider();
      const signed = await supabaseStorage.createSignedUpload(storageKey);

      return NextResponse.json({
        mode: "signed",
        bucket: supabaseStorage.bucket,
        storageKey,
        path: signed.path,
        token: signed.token,
        safeName,
        extension: check.extension,
        mimeType: check.mimeType,
      });
    }

    return NextResponse.json({ mode: "direct" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao preparar envio." },
      { status: 500 }
    );
  }
}
