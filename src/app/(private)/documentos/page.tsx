import { Search } from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { DocumentsRepository } from "@/components/documents/documents-repository";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { DocumentCategory, DocumentRecord, ResearchGroup } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DocumentosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; escopo?: string }>;
}) {
  const ctx = await requireApprovedUser();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const q = params.q?.trim() || "";
  const categoryId = params.categoria?.trim() || "";
  const scope = params.escopo?.trim() || "";

  let docsQuery = supabase
    .from("documents")
    .select(
      "*, uploader:profiles(id, full_name, institution), category:document_categories(id, name, slug), group:groups(id, name, slug)"
    )
    .is("deleted_at", null);

  if (q) {
    docsQuery = docsQuery.or(
      `title.ilike.%${q}%,description.ilike.%${q}%,original_filename.ilike.%${q}%`
    );
  }
  if (categoryId) {
    docsQuery = docsQuery.eq("category_id", categoryId);
  }
  if (scope === "all_members" || scope === "group_only") {
    docsQuery = docsQuery.eq("access_scope", scope);
  }

  const [{ data: docs }, { data: categories }, { data: memberships }, quota] =
    await Promise.all([
      docsQuery.order("created_at", { ascending: false }).limit(30),
      supabase.from("document_categories").select("*").order("name", { ascending: true }),
      supabase
        .from("group_members")
        .select("group:groups(id, name, slug, description, is_active, created_at, created_by, research_line_id)")
        .eq("user_id", ctx.userId),
      getStorageQuotaStatus(),
    ]);

  const myGroups = (memberships ?? [])
    .map((m) => (Array.isArray(m.group) ? m.group[0] : m.group))
    .filter((g): g is ResearchGroup => Boolean(g));

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Acervo Seguro
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Repositório Documental</h1>
        <p className="text-sm text-slate-600">
          Organização de fontes, artigos, planilhas e apresentações com controle de acesso por
          grupo e links temporários protegidos.
        </p>
      </header>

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
                defaultValue={q}
                placeholder="Buscar documentos por título, descrição ou arquivo..."
                className="pl-9"
              />
            </div>

            <Select name="categoria" defaultValue={categoryId}>
              <option value="">Todas as pastas</option>
              {((categories as DocumentCategory[]) ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <div className="flex gap-2">
              <Select name="escopo" defaultValue={scope}>
                <option value="">Todos os acessos</option>
                <option value="all_members">Compartilhados</option>
                <option value="group_only">Exclusivos de grupo</option>
              </Select>
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <DocumentsRepository
        documents={(docs as unknown as DocumentRecord[]) ?? []}
        categories={(categories as DocumentCategory[]) ?? []}
        myGroups={myGroups}
        quota={quota}
        currentUserId={ctx.userId}
        currentRole={ctx.profile.role_slug}
      />
    </div>
  );
}
