import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface StorageQuotaStatus {
  usedBytes: number;
  quotaBytes: number;
  warningPercent: number;
  usagePercent: number;
  isNearLimit: boolean;
  isFull: boolean;
  remainingBytes: number;
}

export function getConfiguredQuotaBytes(): number {
  const raw = Number(process.env.STORAGE_QUOTA_BYTES ?? 1073741824); // 1 GB padrão
  return Number.isFinite(raw) && raw > 0 ? raw : 1073741824;
}

export function getWarningPercent(): number {
  const raw = Number(process.env.STORAGE_WARNING_PERCENT ?? 80);
  return Number.isFinite(raw) && raw > 0 && raw < 100 ? raw : 80;
}

export async function getStorageQuotaStatus(): Promise<StorageQuotaStatus> {
  const quotaBytes = getConfiguredQuotaBytes();
  const warningPercent = getWarningPercent();

  let usedBytes = 0;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.rpc("get_storage_usage_bytes");
      usedBytes = Number(data ?? 0);
    } catch {
      usedBytes = 0;
    }
  }

  const usagePercent = Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);

  return {
    usedBytes,
    quotaBytes,
    warningPercent,
    usagePercent,
    isNearLimit: usagePercent >= warningPercent,
    isFull: usedBytes >= quotaBytes,
    remainingBytes,
  };
}
