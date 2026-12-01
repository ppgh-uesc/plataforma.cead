import type { StorageProviderKind } from "@/types/database";

export interface UploadObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
}

export interface StorageDownloadResult {
  mode: "redirect" | "buffer";
  signedUrl?: string;
  buffer?: Buffer;
}

export interface StorageProvider {
  readonly kind: StorageProviderKind;
  upload(input: UploadObjectInput): Promise<void>;
  getDownload(key: string, filename: string, inline: boolean): Promise<StorageDownloadResult>;
  delete(key: string): Promise<void>;
}
