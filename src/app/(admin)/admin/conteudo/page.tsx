import { requireAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CEAD_DEFAULTS } from "@/lib/utils";
import { CmsManager } from "@/components/admin/cms-manager";
import type {
  GalleryItem,
  NewsItem,
  Publication,
  ResearchLine,
  ResearchProject,
  Researcher,
  SiteSettings,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const ctx = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const [
    { data: settings },
    { data: lines },
    { data: projects },
    { data: researchers },
    { data: publications },
    { data: news },
    { data: gallery },
    { data: contacts },
  ] = await Promise.all([
    supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("research_lines").select("*").order("display_order", { ascending: true }),
    supabase.from("research_projects").select("*").order("start_year", { ascending: false }),
    supabase.from("researchers").select("*").order("display_order", { ascending: true }),
    supabase.from("publications").select("*").order("year", { ascending: false }),
    supabase.from("news").select("*").order("published_at", { ascending: false }),
    supabase.from("gallery_items").select("*").order("created_at", { ascending: false }),
    supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(50),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Gerenciamento de Conteúdo
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Portal Público (CMS)</h1>
      </header>

      <CmsManager
        initialSettings={(settings as SiteSettings) ?? { id: 1, ...CEAD_DEFAULTS }}
        initialLines={(lines as ResearchLine[]) ?? []}
        initialProjects={(projects as ResearchProject[]) ?? []}
        initialResearchers={(researchers as Researcher[]) ?? []}
        initialPublications={(publications as Publication[]) ?? []}
        initialNews={(news as NewsItem[]) ?? []}
        initialGallery={(gallery as GalleryItem[]) ?? []}
        initialContacts={contacts ?? []}
        userId={ctx.userId}
      />
    </div>
  );
}
