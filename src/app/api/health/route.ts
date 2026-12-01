import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "cead-plataforma-academica",
    supabaseConfigured: isSupabaseConfigured(),
    storageProvider: process.env.STORAGE_PROVIDER ?? "local",
    timestamp: new Date().toISOString(),
  });
}
