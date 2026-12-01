import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyTurnstileToken } from "@/lib/security/turnstile";

const contactSchema = z.object({
  sender_name: z.string().trim().min(3, "Informe seu nome completo.").max(120),
  sender_email: z.string().trim().email("Informe um e-mail válido.").max(160),
  subject: z.string().trim().min(4, "Informe o assunto.").max(160),
  message: z.string().trim().min(10, "A mensagem deve ter ao menos 10 caracteres.").max(3000),
  website: z.string().max(0).optional(), // honeypot
  turnstileToken: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      scope: "contact",
      identifier: ip,
      maxHits: 4,
      windowSeconds: 60,
    });

    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Muitas tentativas em sequência. Aguarde um minuto antes de enviar outra mensagem." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = contactSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 }
      );
    }

    if (parsed.data.website && parsed.data.website.length > 0) {
      return NextResponse.json({ ok: true });
    }

    const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
    if (!turnstile.ok) {
      return NextResponse.json({ error: turnstile.error }, { status: 400 });
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Banco de dados ainda não conectado para registrar mensagens." },
        { status: 503 }
      );
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { error } = await supabase.from("contact_messages").insert({
      sender_name: parsed.data.sender_name,
      sender_email: parsed.data.sender_email,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });

    if (error) {
      return NextResponse.json(
        { error: "Não foi possível gravar a mensagem no momento." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
}
