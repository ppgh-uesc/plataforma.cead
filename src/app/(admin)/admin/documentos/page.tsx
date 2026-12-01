import { requireModeratorOrAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { DocumentsRepository } from "@/components/documents/documents-repository";
import type { DocumentCategory, DocumentRecord, ResearchGroup } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminDocumentsPage() {
  const ctx = await requireModeratorOrAdmin();
  const supabase = await createSupabaseServerClient();

  const [{ data: docs }, { data: categories }, { data: groups }, quota] =
    await Promise.all([
      supabase
        .from("documents")
        .select(
          "*, uploader:profiles(id, full_name, institution), category:document_categories(id, name, slug), group:groups(id, name, slug)"
        )
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(80),
      supabase.from("document_categories").select("*").order("name", { ascending: true }),
      supabase.from("groups").select("*").eq("is_active", true).order("name", { ascending: true }),
      getStorageQuotaStatus(),
    ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Gestão de Acervo
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Controle Documental</h1>
      </header>

      <DocumentsRepository
        documents={(docs as unknown as DocumentRecord[]) ?? []}
        categories={(categories as DocumentCategory[]) ?? []}
        myGroups={(groups as ResearchGroup[]) ?? []}
        quota={quota}
        currentUserId={ctx.userId}
        currentRole={ctx.profile.role_slug}
      />
    </div>
  );
}
