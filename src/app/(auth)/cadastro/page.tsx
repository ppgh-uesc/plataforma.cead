"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TurnstileWidget } from "@/components/security/turnstile-widget";

export default function CadastroPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [academicDegree, setAcademicDegree] = useState("");
  const [researchArea, setResearchArea] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password.length < 8) {
      setError("A senha deve ter no mínimo 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("As senhas informadas não coincidem.");
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/api/auth/callback?next=/aguardando-aprovacao`,
          captchaToken: turnstileToken || undefined,
          data: {
            full_name: fullName.trim(),
            institution: institution.trim(),
            academic_degree: academicDegree.trim(),
            research_area: researchArea.trim(),
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push("/aguardando-aprovacao");
        router.refresh();
      } else {
        setSuccess(
          "Solicitação registrada! Verifique seu e-mail para confirmar o endereço e aguarde a aprovação da coordenação administrativa."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao registrar solicitação.");
    } finally {
      setLoading(false);
      setTurnstileReset((prev) => prev + 1);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Solicitar Cadastro</CardTitle>
        <CardDescription>
          Cadastros são analisados e aprovados manualmente pela administração do CEAD antes da
          liberação do acesso privado.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="full_name" className="text-xs font-semibold text-slate-700">
              Nome completo *
            </label>
            <Input
              id="full_name"
              required
              minLength={3}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nome completo"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="email" className="text-xs font-semibold text-slate-700">
              E-mail *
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="institution" className="text-xs font-semibold text-slate-700">
                Instituição *
              </label>
              <Input
                id="institution"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Ex.: UESC, UFBA, USP"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="academic_degree" className="text-xs font-semibold text-slate-700">
                Formação acadêmica *
              </label>
              <Input
                id="academic_degree"
                required
                value={academicDegree}
                onChange={(e) => setAcademicDegree(e.target.value)}
                placeholder="Ex.: Doutorado em História"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="research_area" className="text-xs font-semibold text-slate-700">
              Área de pesquisa *
            </label>
            <Input
              id="research_area"
              required
              value={researchArea}
              onChange={(e) => setResearchArea(e.target.value)}
              placeholder="Ex.: História do Atlântico, Diásporas, Humanidades Digitais"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="password" className="text-xs font-semibold text-slate-700">
                Senha (mín. 8 caracteres) *
              </label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="confirm_password" className="text-xs font-semibold text-slate-700">
                Confirmar senha *
              </label>
              <Input
                id="confirm_password"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              {error}
            </div>
          ) : null}

          {success ? (
            <div
              role="status"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
            >
              {success}
            </div>
          ) : null}

          <TurnstileWidget onTokenChange={setTurnstileToken} resetCounter={turnstileReset} />

          <Button type="submit" className="w-full" disabled={loading}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {loading ? "Registrando..." : "Enviar Solicitação de Cadastro"}
          </Button>
        </form>

        <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-600">
          Já possui conta aprovada?{" "}
          <Link href="/login" className="font-semibold text-navy-800 hover:underline">
            Fazer login
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
