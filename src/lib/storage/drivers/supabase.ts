import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { StorageDownloadResult, StorageProvider, UploadObjectInput } from "../types";

export class SupabaseStorageProvider implements StorageProvider {
  readonly kind = "supabase" as const;
  private readonly bucket: string;

  constructor(bucket?: string) {
    this.bucket = bucket ?? process.env.STORAGE_SUPABASE_BUCKET ?? "cead-documentos";
  }

  async upload({ key, body, contentType }: UploadObjectInput): Promise<void> {
    const admin = createSupabaseAdminClient();
    const { error } = await admin.storage
      .from(this.bucket)
      .upload(key, body, { contentType, upsert: false });

    if (error) {
      throw new Error(`Erro no upload para Supabase Storage: ${error.message}`);
    }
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
