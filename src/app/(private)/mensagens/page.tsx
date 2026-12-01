import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  MessagesWorkspace,
  type ConversationPreview,
  type DirectoryUser,
} from "@/components/messages/messages-workspace";

export const dynamic = "force-dynamic";

export default async function MensagensPage({
  searchParams,
}: {
  searchParams: Promise<{ conversa?: string }>;
}) {
  const ctx = await requireApprovedUser();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [{ data: myMemberships }, { data: users }] = await Promise.all([
    supabase
      .from("conversation_members")
      .select("conversation_id, last_read_at, conversation:conversations(id, last_message_at)")
      .eq("user_id", ctx.userId),
    supabase
      .from("profiles")
      .select("id, full_name, institution")
      .eq("status", "approved")
      .neq("id", ctx.userId)
      .order("full_name", { ascending: true })
      .limit(250),
  ]);

  const convIds = (myMemberships ?? []).map((m) => m.conversation_id);
  const { data: otherMembers } = convIds.length
    ? await supabase
        .from("conversation_members")
        .select("conversation_id, profile:profiles(id, full_name, institution)")
        .in("conversation_id", convIds)
        .neq("user_id", ctx.userId)
    : { data: [] };

  const otherMap = new Map<string, DirectoryUser>();
  for (const row of otherMembers ?? []) {
    const p = Array.isArray(row.profile) ? row.profile[0] : row.profile;
    if (p) {
      otherMap.set(row.conversation_id, p as DirectoryUser);
    }
  }

  const previews: ConversationPreview[] = (myMemberships ?? [])
    .map((m) => {
      const conv = Array.isArray(m.conversation) ? m.conversation[0] : m.conversation;
      const other = otherMap.get(m.conversation_id);
      if (!conv || !other) return null;
      return {
        id: m.conversation_id,
        last_message_at: conv.last_message_at,
        last_read_at: m.last_read_at,
        otherUser: other,
        hasUnread: new Date(conv.last_message_at) > new Date(m.last_read_at),
      };
    })
    .filter((c): c is ConversationPreview => Boolean(c))
    .sort(
      (a, b) =>
        new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
    );

  return (
    <div className="space-y-4">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Comunicação Direta
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Mensagens Privadas</h1>
      </header>

      <MessagesWorkspace
        currentUserId={ctx.userId}
        initialConversations={previews}
        directoryUsers={(users as DirectoryUser[]) ?? []}
        initialActiveId={params.conversa}
      />
    </div>
  );
}
