import type { Metadata } from "next";
import { FolderKanban } from "lucide-react";
import { getResearchProjects } from "@/lib/public-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Projetos de Pesquisa",
};

export const revalidate = 60;

export default async function ProjetosPage() {
  const projects = await getResearchProjects(100);

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Iniciativas Científicas
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">Projetos Desenvolvidos</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Projetos em andamento, pesquisas concluídas e frentes de investigação interinstitucionais
          vinculadas ao CEAD.
        </p>
      </header>

      {projects.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {projects.map((project) => (
            <Card key={project.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={project.status === "em_andamento" ? "navy" : "outline"}>
                    {project.status === "em_andamento"
                      ? "Em andamento"
                      : project.status === "concluido"
                        ? "Concluído"
                        : "Planejado"}
                  </Badge>
                  <span className="font-mono text-xs text-slate-500">
                    {project.start_year}
                    {project.end_year ? `–${project.end_year}` : "–Atual"}
                  </span>
                </div>
                <CardTitle>{project.title}</CardTitle>
                <CardDescription>{project.summary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                {project.description ? (
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {project.description}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-500">
                  {project.coordinator_name ? (
                    <span>Coordenação: {project.coordinator_name}</span>
                  ) : null}
                  {project.funding_agency ? (
                    <span>Fomento: {project.funding_agency}</span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="Nenhum projeto publicado"
          description="Os projetos de pesquisa cadastrados e publicados pelo painel administrativo aparecerão aqui."
        />
      )}
    </div>
  );
}
