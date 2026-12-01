import type { StorageProviderKind } from "@/types/database";
import { LocalStorageProvider } from "./drivers/local";
import { S3StorageProvider } from "./drivers/s3";
import { SupabaseStorageProvider } from "./drivers/supabase";
import type { StorageProvider } from "./types";

export function getStorageProvider(kindOverride?: StorageProviderKind): StorageProvider {
  const kind = (kindOverride ?? process.env.STORAGE_PROVIDER ?? "local") as StorageProviderKind;

  switch (kind) {
    case "supabase":
      return new SupabaseStorageProvider();
    case "s3":
      return new S3StorageProvider();
    case "local":
    default:
      return new LocalStorageProvider();
  }
}
