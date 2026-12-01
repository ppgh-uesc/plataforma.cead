import { requireModeratorOrAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ForumAdminPanel } from "@/components/admin/forum-admin";
import type { ForumCategory, ForumTopic } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminForumPage() {
  const ctx = await requireModeratorOrAdmin();
  const supabase = await createSupabaseServerClient();

  const [{ data: categories }, { data: topics }] = await Promise.all([
    supabase
      .from("forum_categories")
      .select("*")
      .is("group_id", null)
      .order("display_order", { ascending: true }),
    supabase
      .from("forum_topics")
      .select("*")
      .is("deleted_at", null)
      .order("last_activity_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">Moderação</p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Fórum e Categorias</h1>
      </header>

      <ForumAdminPanel
        categories={(categories as ForumCategory[]) ?? []}
        topics={(topics as ForumTopic[]) ?? []}
        userId={ctx.userId}
        canCreateCategories={ctx.profile.role_slug === "administrador"}
      />
    </div>
  );
}
