import type { Metadata } from "next";
import { Compass } from "lucide-react";
import { getResearchLines } from "@/lib/public-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Linhas e Núcleos de Pesquisa",
};

export const revalidate = 60;

export default async function LinhasPesquisaPage() {
  const lines = await getResearchLines();

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Eixos Investigativos
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">
          Linhas e Núcleos de Pesquisa
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Frentes temáticas que articulam pesquisadores, grupos de estudo, projetos financiados e
          produção científica do CEAD.
        </p>
      </header>

      {lines.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {lines.map((line) => (
            <Card key={line.id}>
              <CardHeader>
                <CardTitle>{line.title}</CardTitle>
                {line.coordinator_name ? (
                  <p className="text-xs font-medium text-navy-700">
                    Coordenação: {line.coordinator_name}
                  </p>
                ) : null}
                <CardDescription>{line.summary}</CardDescription>
              </CardHeader>
              {line.description ? (
                <CardContent className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {line.description}
                </CardContent>
              ) : null}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Compass}
          title="Nenhuma linha de pesquisa cadastrada"
          description="Os administradores podem cadastrar linhas e núcleos de pesquisa diretamente pelo painel administrativo do portal."
        />
      )}
    </div>
  );
}
