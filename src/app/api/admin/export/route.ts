import { NextResponse } from "next/server";
import { getCurrentSessionProfile, recordAuditLog } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const ctx = await getCurrentSessionProfile();
  if (!ctx || ctx.profile.status !== "approved" || ctx.profile.role_slug !== "administrador") {
    return NextResponse.json({ error: "Somente administradores podem exportar dados." }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();

  const [
    { data: siteSettings },
    { data: profiles },
    { data: researchLines },
    { data: researchers },
    { data: researchProjects },
    { data: publications },
    { data: news },
    { data: groups },
    { data: forumCategories },
    { data: forumTopics },
    { data: forumPosts },
    { data: documents },
  ] = await Promise.all([
    admin.from("site_settings").select("*"),
    admin.from("profiles").select("id, full_name, email, institution, academic_degree, research_area, status, role_id, created_at"),
    admin.from("research_lines").select("*"),
    admin.from("researchers").select("*"),
    admin.from("research_projects").select("*"),
    admin.from("publications").select("*"),
    admin.from("news").select("*"),
    admin.from("groups").select("*"),
    admin.from("forum_categories").select("*"),
    admin.from("forum_topics").select("id, category_id, group_id, author_id, title, content, is_pinned, is_locked, created_at, deleted_at"),
    admin.from("forum_posts").select("id, topic_id, author_id, content, created_at, deleted_at"),
    admin.from("documents").select("id, title, description, original_filename, storage_provider, storage_key, mime_type, size_bytes, checksum_sha256, access_scope, group_id, uploaded_by, created_at, deleted_at"),
  ]);

  await recordAuditLog({
    actorId: ctx.userId,
    action: "admin.export_backup",
    entityType: "platform",
    details: { exported_at: new Date().toISOString() },
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: ctx.email,
    tables: {
      site_settings: siteSettings ?? [],
      profiles: profiles ?? [],
      research_lines: researchLines ?? [],
      researchers: researchers ?? [],
      research_projects: researchProjects ?? [],
      publications: publications ?? [],
      news: news ?? [],
      groups: groups ?? [],
      forum_categories: forumCategories ?? [],
      forum_topics: forumTopics ?? [],
      forum_posts: forumPosts ?? [],
      documents_manifest: documents ?? [],
    },
  };

  const filename = `cead-backup-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
