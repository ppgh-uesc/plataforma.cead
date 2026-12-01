import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentSessionProfile, recordAuditLog } from "@/lib/auth/session";
import { getStorageProvider } from "@/lib/storage/provider";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { validateUploadBuffer } from "@/lib/storage/validation";
import { formatBytes, sanitizeFilename } from "@/lib/utils";

export async function POST(request: NextRequest) {
  try {
    const ctx = await getCurrentSessionProfile();
    if (!ctx || ctx.profile.status !== "approved" || ctx.profile.role_slug !== "administrador") {
      return NextResponse.json(
        { error: "Somente administradores podem enviar acervos do Atlas." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Nenhum arquivo enviado." }, { status: 400 });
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
          )}.`,
        },
        { status: 413 }
      );
    }

    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
    const safeName = sanitizeFilename(file.name);
    const storageKey = `atlas/${yyyy}/${mm}/${crypto.randomUUID()}-${safeName}`;

    const provider = getStorageProvider();
    await provider.upload({
      key: storageKey,
      body: buffer,
      contentType: validation.mimeType,
    });

    await recordAuditLog({
      actorId: ctx.userId,
      action: "atlas.upload",
      entityType: "atlas",
      details: { storage_key: storageKey, size_bytes: buffer.length },
    });

    return NextResponse.json(
      {
        storage_provider: provider.kind,
        storage_key: storageKey,
        original_filename: safeName,
        mime_type: validation.mimeType,
        size_bytes: buffer.length,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao enviar arquivo do Atlas." },
      { status: 500 }
    );
  }
}
