import { requireAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { AtlasAdminManager } from "@/components/admin/atlas-admin-manager";
import type { AtlasDocument, AtlasDownloadRequest, AtlasPoint } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminAtlasPage() {
  const ctx = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const [{ data: points }, { data: documents }, { data: requests }] = await Promise.all([
    supabase.from("atlas_points").select("*").order("nome", { ascending: true }),
    supabase.from("atlas_documents").select("*").order("created_at", { ascending: false }),
    supabase
      .from("atlas_download_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Cartografia e Controle de Acervo
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">
          Atlas e Autorizações de Download
        </h1>
      </header>

      <AtlasAdminManager
        initialPoints={(points as AtlasPoint[]) ?? []}
        initialDocuments={(documents as AtlasDocument[]) ?? []}
        initialRequests={(requests as AtlasDownloadRequest[]) ?? []}
        adminId={ctx.userId}
      />
    </div>
  );
}
