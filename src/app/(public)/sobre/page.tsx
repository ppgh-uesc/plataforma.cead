import type { Metadata } from "next";
import { BookMarked, Compass, History, Scale, Target } from "lucide-react";
import { getSiteSettings } from "@/lib/public-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "Sobre o CEAD — Trajetória e Origens",
};

export const revalidate = 60;

const TIMELINE_EVENTS = [
  {
    year: "2005",
    title: "Criação do GPEADA",
    description:
      "Grupo de Pesquisa Estudos do Atlântico e da Diáspora Africana, credenciado no CNPq e certificado pela UESC. Início das atividades de pesquisa e extensão.",
    meta: "CNPq · UESC",
  },
  {
    year: "2009",
    title: "Projeto de Extensão Inter Locuções",
    description:
      "Primeiro projeto de extensão do grupo, vinculado à DFCH/DCIE – UESC, promovendo diálogos entre universidade e comunidade.",
    meta: "DFCH/DCIE · UESC",
  },
  {
    year: "2013–2023",
    title: "Especialização em Estudos do Atlântico e da Diáspora Africana",
    description:
      "Programa Nacional de Formação de Professores (PARFOR/UESC). Formação continuada para docentes da Educação Básica, com ênfase nas Leis 10.639/03 e 11.645/08.",
    meta: "PARFOR · UESC",
  },
  {
    year: "2016",
    title: "Instituição do CEAD",
    description:
      "Centro de Estudos do Atlântico e da Diáspora Africana, criado pela Resolução CONSEPE UESC nº 23, de 13 de maio de 2016. Consolidação das atividades de pesquisa, ensino e extensão.",
    meta: "Resolução CONSEPE nº 23/2016",
  },
  {
    year: "2018",
    title: "Mestrado em História do Atlântico e da Diáspora Africana",
    description:
      "Programa de Pós-Graduação em História (PPGH-UESC) com área de concentração em História do Atlântico e da Diáspora Africana. Formação de pesquisadores e docentes.",
    meta: "PPGH-UESC",
  },
  {
    year: "2020",
    title: "Observatório Atlante",
    description:
      "Observatório de pesquisa e extensão dedicado ao estudo do Atlântico Sul, suas dinâmicas sociais, econômicas e culturais, com ênfase na diáspora africana.",
    meta: "CEAD · UESC",
  },
  {
    year: "2023",
    title: "Observatório História Digital",
    description:
      "Núcleo dedicado à pesquisa e divulgação de fontes históricas digitais, arquivos virtuais e metodologias inovadoras para o ensino de história atlântica e afro-brasileira.",
    meta: "CEAD · UESC",
  },
];

export default async function SobrePage() {
  const settings = await getSiteSettings();

  return (
    <div className="container-academic py-12 space-y-12">
      <header className="max-w-3xl space-y-3 border-b border-slate-200 pb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Trajetória Institucional · 2005 – Dias Atuais
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950 sm:text-4xl">
          {settings.institution_name}
        </h1>
        <p className="text-base leading-relaxed text-slate-600">{settings.about_summary}</p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-navy-800">
              <History className="h-5 w-5" aria-hidden="true" />
              <CardTitle>Das Origens ao Presente</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
            {settings.history_text}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-navy-800">
              <Target className="h-5 w-5" aria-hidden="true" />
              <CardTitle>Finalidade e Objetivos</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
            {settings.objectives_text}
          </CardContent>
        </Card>
      </div>

      {/* Linha do Tempo Histórica */}
      <section className="space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
            Marcos Históricos
          </p>
          <h2 className="font-serif text-2xl font-bold text-navy-950">
            Linha do Tempo Institucional (2005–2023)
          </h2>
        </div>

        <div className="relative border-l-2 border-navy-200 pl-6 space-y-6 ml-2">
          {TIMELINE_EVENTS.map((ev) => (
            <div key={ev.year} className="relative">
              <span
                aria-hidden="true"
                className="absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-navy-800 ring-2 ring-navy-200"
              />
              <Card>
                <CardHeader className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="navy">{ev.year}</Badge>
                    <span className="text-xs font-medium text-slate-500">{ev.meta}</span>
                  </div>
                  <CardTitle className="text-lg pt-1">{ev.title}</CardTitle>
                  <p className="text-sm text-slate-700 leading-relaxed">{ev.description}</p>
                </CardHeader>
              </Card>
            </div>
          ))}
        </div>
      </section>

      {/* Fundamentação Legal */}
      <Card className="bg-navy-50/70 border-navy-100">
        <CardHeader>
          <div className="flex items-center gap-2 text-navy-900">
            <Scale className="h-5 w-5" aria-hidden="true" />
            <CardTitle>Fundamentação Legal e Missão na Educação Básica</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-slate-700">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-navy-100 bg-white p-4">
              <p className="font-semibold text-navy-950">Lei 10.639/03</p>
              <p className="mt-1 text-xs text-slate-600">
                Diretrizes curriculares nacionais para a obrigatoriedade do ensino de História e
                Cultura Afro-Brasileira.
              </p>
            </div>
            <div className="rounded-md border border-navy-100 bg-white p-4">
              <p className="font-semibold text-navy-950">Lei 11.645/08</p>
              <p className="mt-1 text-xs text-slate-600">
                Inclusão obrigatória do estudo da História e Cultura Afro-Brasileira e Indígena na
                Educação Básica.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 pt-1 text-sm text-slate-700">
            <BookMarked className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
            <p>
              <strong>Missão:</strong> Intensificar pesquisas sobre diáspora e experiências
              africanas no Atlântico, aproximando esse conhecimento da linguagem escolar e da
              comunidade em geral.
            </p>
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-600">
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
            <span>
              Base legal institucional: Resolução CONSEPE UESC nº 23, de 13 de maio de 2016.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
