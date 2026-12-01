interface TurnstileVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
}

export function isTurnstileServerConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY?.trim());
}

/**
 * Verifies a Cloudflare Turnstile token when TURNSTILE_SECRET_KEY is configured.
 * If Turnstile env vars are not set yet, verification is skipped cleanly so forms remain functional.
 */
export async function verifyTurnstileToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<{ ok: boolean; error?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    return { ok: true };
  }

  if (!token || !token.trim()) {
    return {
      ok: false,
      error: "Complete a verificação anti-robô (Turnstile) antes de enviar.",
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", token.trim());
    if (remoteIp && remoteIp !== "unknown") {
      formData.set("remoteip", remoteIp);
    }

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
    });

    if (!res.ok) {
      return { ok: false, error: "Falha ao validar verificação anti-robô." };
    }

    const payload = (await res.json()) as TurnstileVerifyResponse;
    if (!payload.success) {
      return {
        ok: false,
        error: "Verificação anti-robô inválida ou expirada. Tente novamente.",
      };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Erro de comunicação na verificação anti-robô." };
  }
}
