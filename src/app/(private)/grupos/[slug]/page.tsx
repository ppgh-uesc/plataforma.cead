import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import {
  GroupWorkspace,
  type GroupMemberEntry,
} from "@/components/groups/group-workspace";
import type {
  DocumentCategory,
  DocumentRecord,
  ForumCategory,
  ForumTopic,
  ResearchGroup,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const ctx = await requireApprovedUser();
  const { slug } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: group } = await supabase
    .from("groups")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (!group) notFound();

  const { data: members } = await supabase
    .from("group_members")
    .select(
      "id, user_id, group_role, profile:profiles(id, full_name, institution, academic_degree)"
    )
    .eq("group_id", group.id);

  const myMembership = (members ?? []).find((m) => m.user_id === ctx.userId);
  if (!myMembership && ctx.profile.role_slug !== "administrador") {
    redirect("/grupos?erro=sem-acesso-ao-grupo");
  }

  const [
    { data: topics },
    { data: forumCategories },
    { data: documents },
    { data: docCategories },
    { data: candidateUsers },
    quota,
  ] = await Promise.all([
    supabase
      .from("forum_topics")
      .select("*")
      .eq("group_id", group.id)
      .is("deleted_at", null)
      .order("last_activity_at", { ascending: false })
      .limit(30),
    supabase
      .from("forum_categories")
      .select("*")
      .eq("group_id", group.id)
      .order("display_order", { ascending: true }),
    supabase
      .from("documents")
      .select(
        "*, uploader:profiles(id, full_name, institution), category:document_categories(id, name, slug)"
      )
      .eq("group_id", group.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase.from("document_categories").select("*").order("name", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, institution")
      .eq("status", "approved")
      .order("full_name", { ascending: true })
      .limit(250),
    getStorageQuotaStatus(),
  ]);

  const normalizedMembers: GroupMemberEntry[] = (members ?? [])
    .map((m) => {
      const p = Array.isArray(m.profile) ? m.profile[0] : m.profile;
      if (!p) return null;
      return {
        id: m.id,
        user_id: m.user_id,
        group_role: m.group_role as "admin" | "member",
        profile: p,
      };
    })
    .filter((x): x is GroupMemberEntry => Boolean(x));

  return (
    <div className="space-y-6">
      <Link
        href="/grupos"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-800 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Voltar para Grupos de Pesquisa
      </Link>

      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Grupo de Pesquisa
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">{group.name}</h1>
        {group.description ? (
          <p className="mt-1 text-sm text-slate-600">{group.description}</p>
        ) : null}
      </header>

      <GroupWorkspace
        group={group as ResearchGroup}
        members={normalizedMembers}
        candidateUsers={candidateUsers ?? []}
        topics={(topics as ForumTopic[]) ?? []}
        forumCategories={(forumCategories as ForumCategory[]) ?? []}
        documents={(documents as unknown as DocumentRecord[]) ?? []}
        docCategories={(docCategories as DocumentCategory[]) ?? []}
        quota={quota}
        currentUserId={ctx.userId}
        currentRole={ctx.profile.role_slug}
        isGroupAdmin={myMembership?.group_role === "admin"}
      />
    </div>
  );
}
