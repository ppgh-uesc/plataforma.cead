import Link from "next/link";
import {
  FileText,
  MessageSquare,
  MessagesSquare,
  Users,
  ArrowRight,
  Clock,
} from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NotificationsPanel } from "@/components/private/notifications-panel";
import { formatBytes, formatRelativeBR } from "@/lib/utils";
import type { NotificationItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await requireApprovedUser();
  const supabase = await createSupabaseServerClient();

  const [
    { data: recentTopics },
    { data: recentDocs },
    { data: myGroups },
    { data: notifications },
    { count: unreadMsgCount },
  ] = await Promise.all([
    supabase
      .from("forum_topics")
      .select("id, title, reply_count, last_activity_at, category:forum_categories(name), author:profiles(full_name)")
      .is("deleted_at", null)
      .order("last_activity_at", { ascending: false })
      .limit(5),
    supabase
      .from("documents")
      .select("id, title, extension, size_bytes, created_at, uploader:profiles(full_name)")
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("group_members")
      .select("group_role, group:groups(id, name, slug, description)")
      .eq("user_id", ctx.userId),
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .limit(8),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", ctx.userId)
      .eq("type", "direct_message")
      .eq("is_read", false),
  ]);

  const groupsList = (myGroups ?? [])
    .map((m) => ({
      role: m.group_role,
      group: Array.isArray(m.group) ? m.group[0] : m.group,
    }))
    .filter((item) => Boolean(item.group));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
            Painel do Pesquisador
          </p>
          <h1 className="font-serif text-2xl font-bold text-navy-950 sm:text-3xl">
            Boas-vindas, {ctx.profile.full_name}
          </h1>
          <p className="text-sm text-slate-600">
            {[ctx.profile.academic_degree, ctx.profile.institution]
              .filter(Boolean)
              .join(" • ") || "Pesquisador integrado ao CEAD"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/forum"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-navy-900 px-3.5 text-xs font-medium text-white hover:bg-navy-800"
          >
            <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Novo Tópico
          </Link>
          <Link
            href="/documentos"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Enviar Documento
          </Link>
        </div>
      </header>

      {/* Indicadores rápidos */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="p-4">
            <CardDescription className="text-xs font-semibold uppercase">
              Mensagens Não Lidas
            </CardDescription>
            <div className="flex items-center justify-between pt-1">
              <span className="font-serif text-2xl font-bold text-navy-950">
                {unreadMsgCount ?? 0}
              </span>
              <MessageSquare className="h-5 w-5 text-navy-700" aria-hidden="true" />
            </div>
            <Link href="/mensagens" className="text-xs font-medium text-navy-800 hover:underline">
              Abrir mensagens
            </Link>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="p-4">
            <CardDescription className="text-xs font-semibold uppercase">
              Meus Grupos
            </CardDescription>
            <div className="flex items-center justify-between pt-1">
              <span className="font-serif text-2xl font-bold text-navy-950">
                {groupsList.length}
              </span>
              <Users className="h-5 w-5 text-navy-700" aria-hidden="true" />
            </div>
            <Link href="/grupos" className="text-xs font-medium text-navy-800 hover:underline">
              Ver grupos de pesquisa
            </Link>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="p-4">
            <CardDescription className="text-xs font-semibold uppercase">
              Discussões Recentes
            </CardDescription>
            <div className="flex items-center justify-between pt-1">
              <span className="font-serif text-2xl font-bold text-navy-950">
                {(recentTopics ?? []).length}
              </span>
              <MessagesSquare className="h-5 w-5 text-navy-700" aria-hidden="true" />
            </div>
            <Link href="/forum" className="text-xs font-medium text-navy-800 hover:underline">
              Acessar fórum
            </Link>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="p-4">
            <CardDescription className="text-xs font-semibold uppercase">
              Documentos Recentes
            </CardDescription>
            <div className="flex items-center justify-between pt-1">
              <span className="font-serif text-2xl font-bold text-navy-950">
                {(recentDocs ?? []).length}
              </span>
              <FileText className="h-5 w-5 text-navy-700" aria-hidden="true" />
            </div>
            <Link href="/documentos" className="text-xs font-medium text-navy-800 hover:underline">
              Abrir repositório
            </Link>
          </CardHeader>
        </Card>
      </div>

      {/* Grade principal de atividades */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Discussões recentes */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Discussões Recentes</CardTitle>
                <CardDescription>Últimas movimentações nos fóruns autorizados.</CardDescription>
              </div>
              <Link href="/forum" className="text-xs font-medium text-navy-800 hover:underline">
                Ver tudo
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(recentTopics ?? []).length > 0 ? (
                recentTopics!.map((topic) => {
                  const category = Array.isArray(topic.category)
                    ? topic.category[0]
                    : topic.category;
                  const author = Array.isArray(topic.author) ? topic.author[0] : topic.author;
                  return (
                    <Link
                      key={topic.id}
                      href={`/forum/topico/${topic.id}`}
                      className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {topic.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {category?.name ?? "Fórum"} • por {author?.full_name ?? "Pesquisador"} •{" "}
                          {topic.reply_count} resposta{topic.reply_count === 1 ? "" : "s"}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatRelativeBR(topic.last_activity_at)}
                      </span>
                    </Link>
                  );
                })
              ) : (
                <p className="text-xs text-slate-500">
                  Nenhuma discussão iniciada ainda. Seja o primeiro a abrir um tópico no fórum.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Documentos recentes */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base">Documentos Adicionados Recentemente</CardTitle>
                <CardDescription>Materiais acessíveis ao seu perfil e grupos.</CardDescription>
              </div>
              <Link href="/documentos" className="text-xs font-medium text-navy-800 hover:underline">
                Repositório
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {(recentDocs ?? []).length > 0 ? (
                recentDocs!.map((doc) => {
                  const uploader = Array.isArray(doc.uploader) ? doc.uploader[0] : doc.uploader;
                  return (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="uppercase">
                            {doc.extension}
                          </Badge>
                          <p className="truncate text-sm font-medium text-slate-900">{doc.title}</p>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Enviado por {uploader?.full_name ?? "Pesquisador"} •{" "}
                          {formatBytes(doc.size_bytes)} • {formatRelativeBR(doc.created_at)}
                        </p>
                      </div>
                      <a
                        href={`/api/documents/${doc.id}/download`}
                        className="shrink-0 text-xs font-semibold text-navy-800 hover:underline"
                      >
                        Baixar
                      </a>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-500">Nenhum documento compartilhado ainda.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Coluna lateral: Notificações + Grupos */}
        <div className="space-y-6">
          <NotificationsPanel
            initialNotifications={(notifications as NotificationItem[]) ?? []}
            userId={ctx.userId}
          />

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Grupos dos Quais Participa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {groupsList.length > 0 ? (
                groupsList.map(({ role, group }) => (
                  <Link
                    key={group!.id}
                    href={`/grupos/${group!.slug}`}
                    className="flex items-center justify-between rounded-md border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{group!.name}</p>
                      <p className="text-[11px] text-slate-500 capitalize">
                        Papel: {role === "admin" ? "Administrador do grupo" : "Integrante"}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </Link>
                ))
              ) : (
                <p className="text-xs text-slate-500">
                  Você ainda não integra nenhum grupo de pesquisa.{" "}
                  <Link href="/grupos" className="font-medium text-navy-800 hover:underline">
                    Explorar grupos
                  </Link>
                  .
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
