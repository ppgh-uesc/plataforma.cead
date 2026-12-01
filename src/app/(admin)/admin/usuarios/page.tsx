import { requireAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UsersManager } from "@/components/admin/users-manager";
import type { Profile, Role } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const ctx = await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const [{ data: users }, { data: roles }] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, role:roles(*)")
      .order("status", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("roles").select("*").order("slug", { ascending: true }),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Controle de Acesso
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Usuários e Aprovações</h1>
      </header>

      <UsersManager
        initialUsers={(users as unknown as Profile[]) ?? []}
        roles={(roles as Role[]) ?? []}
        adminId={ctx.userId}
      />
    </div>
  );
}
