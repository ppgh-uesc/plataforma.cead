import type { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface MemoryBucket {
  hits: number;
  expiresAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export function getClientIp(request: NextRequest | Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

function checkMemoryRateLimit(key: string, maxHits: number, windowSeconds: number): boolean {
  const now = Date.now();
  const current = memoryBuckets.get(key);

  if (!current || current.expiresAt <= now) {
    memoryBuckets.set(key, { hits: 1, expiresAt: now + windowSeconds * 1000 });
    return true;
  }

  if (current.hits >= maxHits) {
    return false;
  }

  current.hits += 1;
  return true;
}

/**
 * Checks a persistent rate-limit bucket in PostgreSQL via Supabase RPC,
 * falling back cleanly to an in-memory sliding window when offline or prior to migration 0008.
 */
export async function checkRateLimit(options: {
  scope: string;
  identifier: string;
  maxHits: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean }> {
  const key = `${options.scope}:${options.identifier}`.slice(0, 180);

  if (isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createSupabaseAdminClient();
      const { data, error } = await admin.rpc("check_rate_limit", {
        p_key: key,
        p_max_hits: options.maxHits,
        p_window_seconds: options.windowSeconds,
      });

      if (!error && typeof data === "boolean") {
        return { allowed: data };
      }
    } catch {
      // Fallback to per-instance memory limiter if migration 0008 has not yet been applied
    }
  }

  return {
    allowed: checkMemoryRateLimit(key, options.maxHits, options.windowSeconds),
  };
}
