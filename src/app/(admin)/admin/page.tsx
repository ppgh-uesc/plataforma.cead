import Link from "next/link";
import { requireModeratorOrAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBytes } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const ctx = await requireModeratorOrAdmin();
  const supabase = await createSupabaseServerClient();

  const [
    { count: pendingCount },
    { count: approvedCount },
    { count: topicsCount },
    { count: docsCount },
    { count: groupsCount },
    { count: openContacts },
    quota,
  ] = await Promise.all([
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("profiles").select("*", { count: "exact", head: true }).eq("status", "approved"),
    supabase.from("forum_topics").select("*", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("documents").select("*", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("groups").select("*", { count: "exact", head: true }).eq("is_active", true),
    supabase
      .from("contact_messages")
      .select("*", { count: "exact", head: true })
      .eq("is_resolved", false),
    getStorageQuotaStatus(),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Estatísticas e Controle
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Visão Geral da Plataforma</h1>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ctx.profile.role_slug === "administrador" ? (
          <Card>
            <CardHeader>
              <CardDescription>Cadastros Pendentes de Aprovação</CardDescription>
              <CardTitle className="text-3xl">{pendingCount ?? 0}</CardTitle>
              <Link href="/admin/usuarios" className="text-xs font-medium text-navy-800 hover:underline">
                Gerenciar aprovações
              </Link>
            </CardHeader>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardDescription>Pesquisadores Aprovados</CardDescription>
            <CardTitle className="text-3xl">{approvedCount ?? 0}</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Tópicos no Fórum</CardDescription>
            <CardTitle className="text-3xl">{topicsCount ?? 0}</CardTitle>
            <Link href="/admin/forum" className="text-xs font-medium text-navy-800 hover:underline">
              Moderar discussões
            </Link>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Documentos Ativos</CardDescription>
            <CardTitle className="text-3xl">{docsCount ?? 0}</CardTitle>
            <Link href="/admin/documentos" className="text-xs font-medium text-navy-800 hover:underline">
              Controlar repositório
            </Link>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Grupos de Pesquisa Ativos</CardDescription>
            <CardTitle className="text-3xl">{groupsCount ?? 0}</CardTitle>
            <Link href="/admin/grupos" className="text-xs font-medium text-navy-800 hover:underline">
              Administrar grupos
            </Link>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Uso de Armazenamento</CardDescription>
            <CardTitle className="text-2xl">
              {formatBytes(quota.usedBytes)} / {formatBytes(quota.quotaBytes)}
            </CardTitle>
            <p className="text-xs text-slate-500">
              {quota.usagePercent}% utilizado
              {ctx.profile.role_slug === "administrador" ? (
                <>
                  {" • "}
                  <Link href="/admin/armazenamento" className="text-navy-800 hover:underline">
                    Detalhes e Backup
                  </Link>
                </>
              ) : null}
            </p>
          </CardHeader>
        </Card>

        {ctx.profile.role_slug === "administrador" ? (
          <Card>
            <CardHeader>
              <CardDescription>Mensagens de Contato Pendentes</CardDescription>
              <CardTitle className="text-3xl">{openContacts ?? 0}</CardTitle>
              <Link href="/admin/conteudo" className="text-xs font-medium text-navy-800 hover:underline">
                Abrir CMS e contatos
              </Link>
            </CardHeader>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
