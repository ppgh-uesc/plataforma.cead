import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { TopicThread } from "@/components/forum/topic-thread";
import type { DocumentRecord, ForumPost, ForumTopic } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ForumTopicDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireApprovedUser();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: topic } = await supabase
    .from("forum_topics")
    .select(
      "*, category:forum_categories(id, name, slug), author:profiles(id, full_name, institution, academic_degree, avatar_path)"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (!topic) notFound();

  const [{ data: posts }, { data: attachments }] = await Promise.all([
    supabase
      .from("forum_posts")
      .select(
        "*, author:profiles(id, full_name, institution, academic_degree, avatar_path)"
      )
      .eq("topic_id", id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true })
      .limit(100),
    supabase
      .from("documents")
      .select("*")
      .eq("forum_topic_id", id)
      .is("deleted_at", null)
      .order("created_at", { ascending: true }),
  ]);

  let isGroupAdmin = false;
  if (topic.group_id) {
    const { data: gm } = await supabase
      .from("group_members")
      .select("group_role")
      .eq("group_id", topic.group_id)
      .eq("user_id", ctx.userId)
      .maybeSingle();
    isGroupAdmin = gm?.group_role === "admin";
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <Link
        href="/forum"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-800 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Voltar para o Fórum
      </Link>

      <TopicThread
        topic={topic as unknown as ForumTopic}
        initialPosts={(posts as unknown as ForumPost[]) ?? []}
        attachments={(attachments as DocumentRecord[]) ?? []}
        currentUserId={ctx.userId}
        currentRole={ctx.profile.role_slug}
        isGroupAdmin={isGroupAdmin}
      />
    </div>
  );
}
