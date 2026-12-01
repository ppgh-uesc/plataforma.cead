import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireApprovedUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function ResearcherProfileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireApprovedUser();
  const { id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*, role:roles(slug, name)")
    .eq("id", id)
    .eq("status", "approved")
    .maybeSingle();

  if (!profile) notFound();

  const { data: memberships } = await supabase
    .from("group_members")
    .select("group_role, group:groups(id, name, slug)")
    .eq("user_id", profile.id);

  const groups = (memberships ?? [])
    .map((m) => ({
      role: m.group_role,
      group: Array.isArray(m.group) ? m.group[0] : m.group,
    }))
    .filter((g) => Boolean(g.group));

  return (
    <div className="space-y-6 max-w-3xl">
      <Link
        href="/forum"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-800 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Voltar
      </Link>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-navy-100 font-serif text-xl font-bold text-navy-900 overflow-hidden">
              {profile.avatar_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_path}
                  alt={profile.full_name}
                  className="h-full w-full object-cover"
                />
              ) : (
                profile.full_name.slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <CardTitle className="text-xl">{profile.full_name}</CardTitle>
              <CardDescription>
                {[profile.academic_degree, profile.institution].filter(Boolean).join(" • ")}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-700">
          {profile.research_area ? (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Área de Pesquisa</p>
              <p>{profile.research_area}</p>
            </div>
          ) : null}

          {profile.bio ? (
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Biografia</p>
              <p className="whitespace-pre-line leading-relaxed">{profile.bio}</p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 text-xs">
            {profile.lattes_url ? (
              <a
                href={profile.lattes_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-navy-800 hover:underline"
              >
                Currículo Lattes
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
            {profile.orcid ? (
              <span className="font-mono text-slate-500">ORCID: {profile.orcid}</span>
            ) : null}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-semibold uppercase text-slate-500">
              Grupos de Pesquisa
            </p>
            {groups.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {groups.map(({ group }) => (
                  <Link key={group!.id} href={`/grupos/${group!.slug}`}>
                    <Badge variant="navy">{group!.name}</Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Nenhum grupo vinculado.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
