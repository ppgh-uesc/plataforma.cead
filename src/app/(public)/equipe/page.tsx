import type { Metadata } from "next";
import { ExternalLink, Users } from "lucide-react";
import { getResearchers } from "@/lib/public-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Equipe e Pesquisadores",
};

export const revalidate = 60;

const CATEGORY_LABELS: Record<string, string> = {
  coordenacao: "Coordenação",
  pesquisador: "Pesquisador(a)",
  colaborador: "Colaborador(a)",
  discente: "Discente",
};

export default async function EquipePage() {
  const researchers = await getResearchers();

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Corpo Científico
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">
          Equipe, Pesquisadores e Colaboradores
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Pesquisadoras, pesquisadores, colaboradores externos e discentes que integram os núcleos
          do CEAD.
        </p>
      </header>

      {researchers.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {researchers.map((person) => (
            <Card key={person.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-100 font-serif text-base font-bold text-navy-900 overflow-hidden">
                    {person.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={person.photo_url}
                        alt={person.full_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      person.full_name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <Badge variant="navy">
                      {CATEGORY_LABELS[person.category] ?? person.category}
                    </Badge>
                    <CardTitle className="text-base">{person.full_name}</CardTitle>
                    <p className="text-xs text-slate-600">{person.role_title}</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-700">
                {person.institution || person.academic_degree ? (
                  <p className="text-xs font-medium text-slate-500">
                    {[person.academic_degree, person.institution].filter(Boolean).join(" • ")}
                  </p>
                ) : null}
                {person.research_area ? (
                  <CardDescription className="text-xs">
                    <strong className="text-slate-700">Área:</strong> {person.research_area}
                  </CardDescription>
                ) : null}
                {person.bio ? (
                  <p className="text-xs leading-relaxed text-slate-600 line-clamp-4">{person.bio}</p>
                ) : null}
                <div className="flex flex-wrap gap-3 pt-1 text-xs">
                  {person.lattes_url ? (
                    <a
                      href={person.lattes_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-navy-800 hover:underline"
                    >
                      Currículo Lattes
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : null}
                  {person.orcid ? (
                    <span className="font-mono text-slate-500">ORCID: {person.orcid}</span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="Nenhum integrante publicado na vitrine"
          description="A coordenação pode cadastrar e publicar pesquisadores e colaboradores pelo painel administrativo."
        />
      )}
    </div>
  );
}
