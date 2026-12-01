"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TurnstileWidget } from "@/components/security/turnstile-widget";

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/api/auth/callback?next=/redefinir-senha`,
        captchaToken: turnstileToken || undefined,
      });
      if (resetError) {
        setError(resetError.message);
      } else {
        // Mensagem neutra evita enumeração de contas existentes
        setMessage(
          "Se o e-mail informado estiver cadastrado, enviaremos um link temporário para redefinição de senha."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao solicitar recuperação de senha.");
    } finally {
      setLoading(false);
      setTurnstileReset((prev) => prev + 1);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recuperar Senha</CardTitle>
        <CardDescription>
          Informe o e-mail cadastrado para receber um link seguro de redefinição de senha.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-xs font-semibold text-slate-700">
              E-mail cadastrado
            </label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="pesquisador@universidade.edu.br"
            />
          </div>

          {error ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          ) : null}

          {message ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {message}
            </div>
          ) : null}

          <TurnstileWidget onTokenChange={setTurnstileToken} resetCounter={turnstileReset} />

          <Button type="submit" className="w-full" disabled={loading}>
            <Mail className="h-4 w-4" aria-hidden="true" />
            {loading ? "Enviando..." : "Enviar Link de Recuperação"}
          </Button>
        </form>

        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="font-medium text-navy-800 hover:underline">
            Voltar ao login
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
