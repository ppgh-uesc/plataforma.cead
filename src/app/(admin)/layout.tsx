import { requireModeratorOrAdmin } from "@/lib/auth/session";
import { AdminShell } from "@/components/layout/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireModeratorOrAdmin();

  return (
    <AdminShell fullName={ctx.profile.full_name} roleSlug={ctx.profile.role_slug}>
      {children}
    </AdminShell>
  );
}
