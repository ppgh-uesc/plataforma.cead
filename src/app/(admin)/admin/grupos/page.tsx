import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireModeratorOrAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function AdminGroupsPage() {
  const ctx = await requireModeratorOrAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: groups } = await supabase
    .from("groups")
    .select("*")
    .order("name", { ascending: true });

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Núcleos e Equipes
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Grupos de Pesquisa</h1>
      </header>

      <CreateGroupForm userId={ctx.userId} />

      <div className="grid gap-4 md:grid-cols-2">
        {(groups ?? []).map((g) => (
          <Card key={g.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{g.name}</CardTitle>
                <Badge variant={g.is_active ? "success" : "outline"}>
                  {g.is_active ? "Ativo" : "Inativo"}
                </Badge>
              </div>
              <CardDescription>{g.description || "Sem descrição."}</CardDescription>
            </CardHeader>
            <CardContent>
              <Link
                href={`/grupos/${g.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-800 hover:underline"
              >
                Gerenciar integrantes, fórum e acervo
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
