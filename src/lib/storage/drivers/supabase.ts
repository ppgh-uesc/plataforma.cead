import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { StorageDownloadResult, StorageProvider, UploadObjectInput } from "../types";

export class SupabaseStorageProvider implements StorageProvider {
  readonly kind = "supabase" as const;
  readonly bucket: string;

  constructor(bucket?: string) {
    this.bucket =
      bucket?.trim() || process.env.STORAGE_SUPABASE_BUCKET?.trim() || "cead-documentos";
  }

  private async ensurePrivateBucket() {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.storage.getBucket(this.bucket);
    if (!data) {
      await admin.storage.createBucket(this.bucket, { public: false });
    }
  }

  async upload({ key, body, contentType }: UploadObjectInput): Promise<void> {
    const admin = createSupabaseAdminClient();
    let { error } = await admin.storage
      .from(this.bucket)
      .upload(key, body, { contentType, upsert: false });

    if (error && /not found|bucket/i.test(error.message)) {
      await this.ensurePrivateBucket();
      const retry = await admin.storage
        .from(this.bucket)
        .upload(key, body, { contentType, upsert: false });
      error = retry.error;
    }

    if (error) {
      throw new Error(`Erro no upload para Supabase Storage: ${error.message}`);
    }
  }

  async createSignedUpload(key: string): Promise<{ signedUrl: string; token: string; path: string }> {
    const admin = createSupabaseAdminClient();
    let { data, error } = await admin.storage.from(this.bucket).createSignedUploadUrl(key);

    if (error && /not found|bucket/i.test(error.message)) {
      await this.ensurePrivateBucket();
      const retry = await admin.storage.from(this.bucket).createSignedUploadUrl(key);
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      throw new Error(
        error?.message
          ? `Falha ao preparar envio ao Supabase Storage: ${error.message}`
          : "Não foi possível gerar URL assinada para envio."
      );
    }

    return data;
  }

  async readHeaderBytes(key: string, length = 32): Promise<Buffer> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.storage.from(this.bucket).createSignedUrl(key, 60);
    if (error || !data?.signedUrl) {
      throw new Error("Arquivo enviado não encontrado no armazenamento.");
    }

    const res = await fetch(data.signedUrl, {
      headers: { Range: `bytes=0-${Math.max(7, length - 1)}` },
    });
    if (!res.ok) {
      throw new Error("Não foi possível validar a assinatura do arquivo enviado.");
    }
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  }

  async getDownload(
    key: string,
    filename: string,
    inline: boolean
  ): Promise<StorageDownloadResult> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.storage
      .from(this.bucket)
      .createSignedUrl(key, 90, { download: inline ? false : filename });

    if (error || !data?.signedUrl) {
      throw new Error("Não foi possível gerar link temporário do documento.");
    }

    return { mode: "redirect", signedUrl: data.signedUrl };
  }

  async delete(key: string): Promise<void> {
    const admin = createSupabaseAdminClient();
    await admin.storage.from(this.bucket).remove([key]);
  }
}
