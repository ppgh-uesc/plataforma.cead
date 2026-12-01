import Link from "next/link";
import { Lock, MessagesSquare, Pin, Search } from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NewTopicForm } from "@/components/forum/new-topic-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRelativeBR } from "@/lib/utils";
import type { ForumCategory } from "@/types/database";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

export default async function ForumPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; q?: string; ordem?: string; pagina?: string }>;
}) {
  const ctx = await requireApprovedUser();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const categorySlug = params.categoria?.trim() || "";
  const query = params.q?.trim() || "";
  const orderBy = params.ordem === "data" ? "created_at" : "last_activity_at";
  const currentPage = Math.max(1, Number(params.pagina ?? "1") || 1);
  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const { data: categories } = await supabase
    .from("forum_categories")
    .select("*")
    .is("group_id", null)
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  const categoryList = (categories as ForumCategory[]) ?? [];
  const selectedCategory = categoryList.find((c) => c.slug === categorySlug);

  let topicsQuery = supabase
    .from("forum_topics")
    .select(
      "id, title, is_pinned, is_locked, reply_count, last_activity_at, created_at, category:forum_categories(id, name, slug), author:profiles(id, full_name, institution)",
      { count: "exact" }
    )
    .is("group_id", null)
    .is("deleted_at", null);

  if (selectedCategory) {
    topicsQuery = topicsQuery.eq("category_id", selectedCategory.id);
  }
  if (query) {
    topicsQuery = topicsQuery.or(`title.ilike.%${query}%,content.ilike.%${query}%`);
  }

  const { data: topics, count } = await topicsQuery
    .order("is_pinned", { ascending: false })
    .order(orderBy, { ascending: false })
    .range(from, to);

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
            Debate Científico
          </p>
          <h1 className="font-serif text-2xl font-bold text-navy-950 sm:text-3xl">
            Fórum de Discussão
          </h1>
          <p className="text-sm text-slate-600">
            Espaço para debates metodológicos, bibliografias, projetos e comunicados do CEAD.
          </p>
        </div>
      </header>

      <NewTopicForm
        categories={categoryList}
        userId={ctx.userId}
        defaultCategoryId={selectedCategory?.id}
      />

      {/* Filtros e busca */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2 relative">
              <Search
                className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <Input
                name="q"
                defaultValue={query}
                placeholder="Buscar tópicos por palavra-chave..."
                className="pl-9"
              />
            </div>

            <Select name="categoria" defaultValue={categorySlug}>
              <option value="">Todas as categorias</option>
              {categoryList.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <div className="flex gap-2">
              <Select name="ordem" defaultValue={params.ordem ?? "atividade"}>
                <option value="atividade">Mais ativos</option>
                <option value="data">Mais recentes</option>
              </Select>
              <Button type="submit" variant="secondary">
                Filtrar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Categorias rápidas */}
      <div className="flex flex-wrap gap-2">
        <Link href="/forum">
          <Badge variant={!categorySlug ? "navy" : "outline"}>Todas</Badge>
        </Link>
        {categoryList.map((cat) => (
          <Link key={cat.id} href={`/forum?categoria=${cat.slug}`}>
            <Badge variant={categorySlug === cat.slug ? "navy" : "outline"}>{cat.name}</Badge>
          </Link>
        ))}
      </div>

      {/* Lista paginada */}
      {(topics ?? []).length > 0 ? (
        <div className="space-y-3">
          {topics!.map((topic) => {
            const cat = Array.isArray(topic.category) ? topic.category[0] : topic.category;
            const author = Array.isArray(topic.author) ? topic.author[0] : topic.author;
            return (
              <Card key={topic.id} className="hover:border-slate-300 transition-colors">
                <CardHeader className="p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {topic.is_pinned ? (
                          <Badge variant="navy" className="gap-1">
                            <Pin className="h-3 w-3" aria-hidden="true" />
                            Fixado
                          </Badge>
                        ) : null}
                        {topic.is_locked ? (
                          <Badge variant="warning" className="gap-1">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Fechado
                          </Badge>
                        ) : null}
                        {cat ? <Badge variant="outline">{cat.name}</Badge> : null}
                      </div>

                      <CardTitle className="text-base">
                        <Link
                          href={`/forum/topico/${topic.id}`}
                          className="hover:text-navy-700"
                        >
                          {topic.title}
                        </Link>
                      </CardTitle>

                      <p className="text-xs text-slate-500">
                        Por{" "}
                        {author ? (
                          <Link
                            href={`/perfil/${author.id}`}
                            className="font-medium text-slate-700 hover:underline"
                          >
                            {author.full_name}
                          </Link>
                        ) : (
                          "Pesquisador"
                        )}
                        {author?.institution ? ` (${author.institution})` : ""} •{" "}
                        {formatRelativeBR(topic.created_at)}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-2 text-xs text-slate-500 shrink-0">
                      <span className="font-semibold text-navy-900">
                        {topic.reply_count} resposta{topic.reply_count === 1 ? "" : "s"}
                      </span>
                      <span>Atividade {formatRelativeBR(topic.last_activity_at)}</span>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })}

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
              <span>
                Página {currentPage} de {totalPages}
              </span>
              <div className="flex gap-2">
                {currentPage > 1 ? (
                  <Link
                    href={`/forum?pagina=${currentPage - 1}${categorySlug ? `&categoria=${categorySlug}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
                  >
                    Anterior
                  </Link>
                ) : null}
                {currentPage < totalPages ? (
                  <Link
                    href={`/forum?pagina=${currentPage + 1}${categorySlug ? `&categoria=${categorySlug}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50"
                  >
                    Próxima
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={MessagesSquare}
          title="Nenhum tópico encontrado"
          description="Ajuste os filtros de busca ou inicie uma nova discussão para a equipe."
        />
      )}
    </div>
  );
}
