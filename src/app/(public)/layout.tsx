import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { getSiteSettings } from "@/lib/public-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const revalidate = 60;

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();

  let isAuthenticated = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      isAuthenticated = Boolean(data.user);
    } catch {
      isAuthenticated = false;
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <PublicHeader
        shortName={settings.short_name}
        institutionName={settings.institution_name}
        isAuthenticated={isAuthenticated}
      />
      <main className="flex-1">{children}</main>
      <PublicFooter
        institutionName={settings.institution_name}
        shortName={settings.short_name}
        contactEmail={settings.contact_email}
        address={settings.address}
      />
    </div>
  );
}
