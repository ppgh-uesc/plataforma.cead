import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function GruposPage() {
  const ctx = await requireApprovedUser();
  const supabase = await createSupabaseServerClient();

  const [{ data: groups }, { data: myMemberships }] = await Promise.all([
    supabase
      .from("groups")
      .select("id, name, slug, description, created_at")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("group_members")
      .select("group_id, group_role")
      .eq("user_id", ctx.userId),
  ]);

  const roleByGroup = new Map<string, string>();
  for (const m of myMemberships ?? []) {
    roleByGroup.set(m.group_id, m.group_role);
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Núcleos Colaborativos
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Grupos de Pesquisa</h1>
        <p className="text-sm text-slate-600">
          Cada grupo possui integrantes próprios, fórum de discussões interno e repositório
          documental exclusivo.
        </p>
      </header>

      <CreateGroupForm userId={ctx.userId} />

      {(groups ?? []).length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {groups!.map((group) => {
            const myRole = roleByGroup.get(group.id);
            const canEnter = Boolean(myRole) || ctx.profile.role_slug === "administrador";
            return (
              <Card key={group.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={myRole ? "navy" : "outline"}>
                      {myRole === "admin"
                        ? "Administrador do grupo"
                        : myRole === "member"
                          ? "Integrante"
                          : "Acesso restrito a membros"}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg">{group.name}</CardTitle>
                  <CardDescription>
                    {group.description || "Grupo de pesquisa vinculado ao CEAD."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {canEnter ? (
                    <Link
                      href={`/grupos/${group.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:underline"
                    >
                      Abrir ambiente do grupo
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Solicite inclusão a um administrador do grupo ou da plataforma.
                    </span>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="Nenhum grupo de pesquisa cadastrado"
          description="Crie o primeiro grupo de pesquisa para organizar discussões e arquivos dedicados."
        />
      )}
    </div>
  );
}
