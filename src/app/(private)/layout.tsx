import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PrivateShell } from "@/components/layout/private-shell";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireApprovedUser();
  const supabase = await createSupabaseServerClient();

  const { count: unreadNotifCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("is_read", false);

  const { count: unreadMsgNotifCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("type", "direct_message")
    .eq("is_read", false);

  return (
    <PrivateShell
      userId={ctx.userId}
      fullName={ctx.profile.full_name}
      institution={ctx.profile.institution}
      roleSlug={ctx.profile.role_slug}
      initialUnreadNotifications={unreadNotifCount ?? 0}
      initialUnreadMessages={unreadMsgNotifCount ?? 0}
    >
      {children}
    </PrivateShell>
  );
}
