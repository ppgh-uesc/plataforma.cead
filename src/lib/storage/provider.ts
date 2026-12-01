import type { StorageProviderKind } from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LocalStorageProvider } from "./drivers/local";
import { S3StorageProvider } from "./drivers/s3";
import { SupabaseStorageProvider } from "./drivers/supabase";
import type { StorageProvider } from "./types";

export function resolveStorageProviderKind(
  kindOverride?: StorageProviderKind
): StorageProviderKind {
  if (kindOverride) return kindOverride;

  const configured = process.env.STORAGE_PROVIDER?.trim() as StorageProviderKind | undefined;
  const supabaseReady = Boolean(isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY);

  // Na Vercel (sistema de arquivos somente leitura), "local" sempre falha; usa Supabase se disponível
  if (process.env.VERCEL && (!configured || configured === "local") && supabaseReady) {
    return "supabase";
  }

  if (!configured && supabaseReady && process.env.NODE_ENV === "production") {
    return "supabase";
  }

  return configured ?? "local";
}

export function getStorageProvider(kindOverride?: StorageProviderKind): StorageProvider {
  const kind = resolveStorageProviderKind(kindOverride);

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
