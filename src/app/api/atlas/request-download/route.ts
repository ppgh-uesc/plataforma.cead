import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

const requestSchema = z.object({
  target_type: z.enum(["document", "point_image"]),
  document_id: z.string().uuid().nullable().optional(),
  point_id: z.string().trim().min(1).nullable().optional(),
  requester_name: z.string().trim().min(3, "Informe seu nome completo.").max(140),
  requester_email: z.string().trim().email("Informe um e-mail válido.").max(160),
  requester_institution: z.string().trim().max(160).optional().default(""),
  justification: z
    .string()
    .trim()
    .min(10, "Descreva a finalidade acadêmica (mín. 10 caracteres).")
    .max(2000),
  turnstileToken: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Banco de dados não configurado." },
        { status: 503 }
      );
    }

    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      scope: "atlas-request",
      identifier: ip,
      maxHits: 6,
      windowSeconds: 300,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Limite de solicitações atingido temporariamente. Aguarde alguns minutos." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    const data = parsed.data;
    if (!data.document_id && !data.point_id) {
      return NextResponse.json(
        { error: "Item de solicitação não especificado." },
        { status: 400 }
      );
    }

    const session = await getCurrentSessionProfile().catch(() => null);
    const admin = createSupabaseAdminClient();

    const { error } = await admin.from("atlas_download_requests").insert({
      target_type: data.target_type,
      document_id: data.document_id ?? null,
      point_id: data.point_id ?? null,
      requester_user_id: session?.userId ?? null,
      requester_name: data.requester_name,
      requester_email: data.requester_email,
      requester_institution: data.requester_institution,
      justification: data.justification,
      status: "pending",
    });

    if (error) {
      return NextResponse.json(
        { error: "Não foi possível registrar a solicitação." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
}
