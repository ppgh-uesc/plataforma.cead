"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Lock, LogIn } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TurnstileWidget } from "@/components/security/turnstile-widget";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "/dashboard";
  const urlError = searchParams.get("erro");
  const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError === "supabase-nao-configurado"
      ? "As credenciais do Supabase ainda não foram configuradas no ambiente (.env.local)."
      : urlError === "link-invalido"
        ? "O link de verificação ou recuperação expirou ou é inválido."
        : urlError === "mfa-necessario"
          ? "Confirme o código 2FA do seu aplicativo autenticador para acessar o painel administrativo."
          : null
  );

  useEffect(() => {
    if (urlError !== "mfa-necessario") return;
    let active = true;
    (async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
          const { data: factors } = await supabase.auth.mfa.listFactors();
          const verified = (factors?.totp ?? []).find((f) => f.status === "verified");
          if (active && verified) {
            setMfaFactorId(verified.id);
          }
        }
      } catch {
        // ignore if unauthenticated
      }
    })();
    return () => {
      active = false;
    };
  }, [urlError]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
        options: turnstileToken ? { captchaToken: turnstileToken } : undefined,
      });

      if (authError) {
        setError("E-mail ou senha inválidos. Verifique seus dados e tente novamente.");
        return;
      }

      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verified = (factors?.totp ?? []).find((f) => f.status === "verified");
        if (verified) {
          setMfaFactorId(verified.id);
          return;
        }
      }

      router.push(safeNext);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível conectar ao serviço de autenticação."
      );
    } finally {
      setLoading(false);
      setTurnstileReset((prev) => prev + 1);
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    if (!mfaFactorId) return;

    const normalized = mfaCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(normalized)) {
      setError("Informe o código de 6 dígitos do aplicativo autenticador.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: normalized,
      });

      if (verifyError) {
        setError("Código 2FA inválido ou expirado. Tente novamente com o próximo código.");
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Não foi possível validar o código 2FA.");
    } finally {
      setLoading(false);
    }
  }

  if (mfaFactorId) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-navy-800">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Verificação em Duas Etapas
            </span>
          </div>
          <CardTitle>Confirmar Código 2FA</CardTitle>
          <CardDescription>
            Sua conta possui autenticação em duas etapas ativa. Digite o código de 6 dígitos
            gerado pelo aplicativo autenticador.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleVerifyMfa} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="mfa-code" className="text-xs font-semibold text-slate-700">
                Código do aplicativo autenticador
              </label>
              <Input
                id="mfa-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="text-center font-mono text-lg tracking-widest"
                autoFocus
              />
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              >
                {error}
              </div>
            ) : null}

            <div className="flex gap-2">
              <Button type="submit" className="flex-1" disabled={loading || mfaCode.length !== 6}>
                {loading ? "Verificando..." : "Validar e Entrar"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={async () => {
                  const supabase = getSupabaseBrowserClient();
                  await supabase.auth.signOut();
                  setMfaFactorId(null);
                  setMfaCode("");
                  setError(null);
                }}
              >
                Voltar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2 text-navy-800">
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider">Área Restrita</span>
        </div>
        <CardTitle>Entrar na Plataforma</CardTitle>
        <CardDescription>
          Acesse o ambiente colaborativo, fórum de discussões e repositório documental do CEAD.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold text-slate-700">
              E-mail institucional ou cadastrado
            </label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pesquisador@universidade.edu.br"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-semibold text-slate-700">
                Senha
              </label>
              <Link href="/recuperar-senha" className="text-xs font-medium text-navy-800 hover:underline">
                Esqueci minha senha
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <TurnstileWidget onTokenChange={setTurnstileToken} resetCounter={turnstileReset} />

          {error ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              {error}
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            {loading ? "Autenticando..." : "Entrar"}
          </Button>
        </form>

        <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          Ainda não possui acesso?{" "}
          <Link href="/cadastro" className="font-semibold text-navy-800 hover:underline">
            Solicitar cadastro de pesquisador
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="text-center text-sm text-slate-500">Carregando...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
