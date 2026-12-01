import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { getAtlasDocuments, getAtlasPoints } from "@/lib/atlas-data";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AtlasExplorer } from "@/components/atlas/atlas-explorer";

export const metadata: Metadata = {
  title: "Atlas da Memória Afro-Brasileira",
};

export const dynamic = "force-dynamic";

export default async function AtlasPage() {
  const [points, documents, session] = await Promise.all([
    getAtlasPoints(),
    getAtlasDocuments(),
    getCurrentSessionProfile().catch(() => null),
  ]);

  let approvedDocumentIds: string[] = [];
  let approvedPointIds: string[] = [];

  if (session?.userId && isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data: grants } = await supabase
      .from("atlas_download_requests")
      .select("target_type, document_id, point_id, expires_at")
      .eq("requester_user_id", session.userId)
      .eq("status", "approved");

    const now = new Date();
    for (const g of grants ?? []) {
      if (g.expires_at && new Date(g.expires_at) <= now) continue;
      if (g.target_type === "document" && g.document_id) {
        approvedDocumentIds.push(g.document_id);
      }
      if (g.target_type === "point_image" && g.point_id) {
        approvedPointIds.push(g.point_id);
      }
    }

    if (session.profile.role_slug === "administrador") {
      approvedDocumentIds = documents.map((d) => d.id);
      approvedPointIds = points.map((p) => p.id);
    }
  }

  const viewerLabel = session
    ? `CEAD • ${session.profile.full_name} (${session.email})`
    : "CEAD • Visualização Restrita";

  return (
    <div className="container-academic py-10 space-y-6">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy-700">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Cartografia Digital e Acervo
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950 sm:text-4xl">
          Atlas da Memória Afro-Brasileira
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Mapeamento interativo do patrimônio histórico, cultural e arqueológico de matriz
          africana e das rotas atlânticas no Brasil. Itens protegidos exigem autorização da
          coordenação para download.
        </p>
      </header>

      <AtlasExplorer
        points={points}
        documents={documents}
        approvedDocumentIds={approvedDocumentIds}
        approvedPointIds={approvedPointIds}
        viewerLabel={viewerLabel}
      />
    </div>
  );
}
