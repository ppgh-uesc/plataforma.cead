import { redirect } from "next/navigation";
import { Clock, ShieldAlert } from "lucide-react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SignOutButton } from "@/components/auth/sign-out-button";

export default async function AguardandoAprovacaoPage() {
  const ctx = await getCurrentSessionProfile();

  if (!ctx) {
    redirect("/login");
  }

  if (ctx.profile.status === "approved") {
    redirect("/dashboard");
  }

  const isRejectedOrSuspended =
    ctx.profile.status === "rejected" || ctx.profile.status === "suspended";

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2 text-navy-800">
          {isRejectedOrSuspended ? (
            <ShieldAlert className="h-5 w-5 text-red-700" aria-hidden="true" />
          ) : (
            <Clock className="h-5 w-5 text-amber-700" aria-hidden="true" />
          )}
          <span className="text-xs font-semibold uppercase tracking-wider">
            Situação do Cadastro
          </span>
        </div>
        <CardTitle>
          {ctx.profile.status === "rejected"
            ? "Solicitação não aprovada"
            : ctx.profile.status === "suspended"
              ? "Conta temporariamente suspensa"
              : "Cadastro aguardando aprovação"}
        </CardTitle>
        <CardDescription>
          Olá, <strong>{ctx.profile.full_name}</strong> ({ctx.email}).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-slate-700">
        {ctx.profile.status === "pending" ? (
          <p className="leading-relaxed">
            Seu cadastro foi recebido com sucesso e encontra-se em fila de validação pela
            administração do CEAD. Assim que aprovado, você terá acesso completo ao painel
            colaborativo, fórum, grupos e repositório documental.
          </p>
        ) : (
          <p className="leading-relaxed">
            Seu acesso ao ambiente privado está indisponível no momento. Entre em contato com a
            coordenação institucional pelo portal público para mais informações.
          </p>
        )}

        <SignOutButton />
      </CardContent>
    </Card>
  );
}
