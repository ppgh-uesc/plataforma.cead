import Link from "next/link";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProfileEditorForm } from "@/components/private/profile-editor-form";
import { MfaEnrollmentPanel } from "@/components/private/mfa-enrollment-panel";

export const dynamic = "force-dynamic";

export default async function MeuPerfilPage() {
  const ctx = await requireApprovedUser();
  const supabase = await createSupabaseServerClient();

  const { data: memberships } = await supabase
    .from("group_members")
    .select("group_role, group:groups(id, name, slug)")
    .eq("user_id", ctx.userId);

  const groups = (memberships ?? [])
    .map((m) => ({
      role: m.group_role,
      group: Array.isArray(m.group) ? m.group[0] : m.group,
    }))
    .filter((item) => Boolean(item.group));

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Identidade do Pesquisador
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Meu Perfil</h1>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Dados Acadêmicos e Biografia</CardTitle>
              <CardDescription>
                Essas informações identificam você no fórum, mensagens, grupos e repositório.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileEditorForm profile={ctx.profile} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Segurança da Conta (2FA)</CardTitle>
              <CardDescription>
                Adicione uma segunda camada de proteção contra invasão de senha.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <MfaEnrollmentPanel />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-navy-100 font-serif text-lg font-bold text-navy-900 overflow-hidden">
                  {ctx.profile.avatar_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ctx.profile.avatar_path}
                      alt={ctx.profile.full_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    ctx.profile.full_name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base truncate">{ctx.profile.full_name}</CardTitle>
                  <Badge variant="navy" className="mt-1 capitalize">
                    {ctx.profile.role_slug}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-slate-600">
              <p>{ctx.profile.institution || "Instituição não informada"}</p>
              <p>{ctx.profile.academic_degree || "Formação não informada"}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Grupos de Participação</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {groups.length > 0 ? (
                groups.map(({ role, group }) => (
                  <Link
                    key={group!.id}
                    href={`/grupos/${group!.slug}`}
                    className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                  >
                    <span className="font-medium text-slate-800">{group!.name}</span>
                    <Badge variant="outline">{role === "admin" ? "Admin" : "Membro"}</Badge>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-500">Sem participação em grupos.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
