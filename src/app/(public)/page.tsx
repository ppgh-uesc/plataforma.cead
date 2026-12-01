import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  ExternalLink,
  FileText,
  FolderKanban,
  Globe,
  Landmark,
  Lock,
  Scale,
  Users,
} from "lucide-react";
import {
  getNewsItems,
  getPublications,
  getResearchLines,
  getResearchProjects,
  getResearchers,
  getSiteSettings,
} from "@/lib/public-data";
import { ArrowDown } from "lucide-react";
import { CeadCoverVideo } from "@/components/public/cead-cover-video";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateBR } from "@/lib/utils";

export const revalidate = 60;

function getEventBadgeParts(dateStr: string | null) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, "0");
  const monthYear = new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    year: "numeric",
  })
    .format(d)
    .replace(".", "");
  return { day, monthYear };
}

export default async function HomePage() {
  const [settings, lines, projects, researchers, publications, news] = await Promise.all([
    getSiteSettings(),
    getResearchLines(),
    getResearchProjects(4),
    getResearchers(),
    getPublications(100),
    getNewsItems(4),
  ]);

  return (
    <div>
      {/* Capa Full-Width em Vídeo 1080p com crossfade suave sem vibração no loop */}
      <section className="relative w-full overflow-hidden border-b border-slate-200 bg-[#edf2f5]">
        <CeadCoverVideo />
        <a
          href="#apresentacao"
          aria-label="Rolar para o conteúdo institucional"
          className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white/90 text-navy-900 shadow-sm backdrop-blur hover:bg-white transition-colors"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
        </a>
      </section>

      {/* Bloco Institucional + Ações Rápidas */}
      <section id="apresentacao" className="border-b border-slate-200 bg-white">
        <div className="container-academic py-10 sm:py-12 space-y-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <Badge variant="navy">Universidade Estadual de Santa Cruz (UESC)</Badge>
              <h1 className="font-serif text-2xl font-bold leading-tight text-navy-950 sm:text-3xl">
                {settings.institution_name}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600">
                {settings.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/sobre"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800 transition-colors"
              >
                Trajetória e História
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/atlas"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-navy-50 border border-navy-100 px-4 text-sm font-medium text-navy-900 hover:bg-navy-100 transition-colors"
              >
                <Compass className="h-4 w-4 text-navy-800" aria-hidden="true" />
                Atlas Afro-Brasileiro
              </Link>
              <Link
                href="/login"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors"
              >
                <Lock className="h-4 w-4 text-navy-800" aria-hidden="true" />
                Área Restrita
              </Link>
            </div>
          </div>

          {/* Quadro Institucional CONSEPE 23/2016 */}
          <div className="rounded-lg border-2 border-navy-800 bg-slate-50 p-6 sm:p-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
              <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
              Institucional • Resolução CONSEPE UESC nº 23/2016
            </span>
            <p className="text-sm sm:text-base leading-relaxed text-slate-800">
              {settings.about_summary}
            </p>
            <div className="rounded-md border-l-4 border-navy-800 bg-navy-50 px-4 py-3 text-sm text-navy-950">
              <strong>Missão:</strong> Intensificar pesquisas sobre diáspora e experiências
              africanas no Atlântico, aproximando esse conhecimento da linguagem escolar e da
              comunidade em geral.
            </div>
          </div>

          {/* Indicadores reais do banco */}
          <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-4">
            <div>
              <p className="font-serif text-2xl font-bold text-navy-900">{lines.length}</p>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Núcleos e Linhas
              </p>
            </div>
            <div>
              <p className="font-serif text-2xl font-bold text-navy-900">{projects.length}</p>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Projetos Publicados
              </p>
            </div>
            <div>
              <p className="font-serif text-2xl font-bold text-navy-900">{researchers.length}</p>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Pesquisadores
              </p>
            </div>
            <div>
              <p className="font-serif text-2xl font-bold text-navy-900">{publications.length}</p>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Publicações Catalogadas
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Agenda CEAD / Próximas Atividades (PAA) */}
      <section className="container-academic py-14 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
              Agenda CEAD
            </p>
            <h2 className="font-serif text-2xl font-bold text-navy-950">
              Próximas Atividades e Notícias (PAA)
            </h2>
          </div>
          <Link href="/noticias" className="text-sm font-medium text-navy-800 hover:underline">
            Ver agenda completa
          </Link>
        </div>

        {news.length > 0 ? (
          <div className="space-y-3">
            {news.map((item) => {
              const dateBadge = getEventBadgeParts(item.event_date);
              return (
                <Card key={item.id}>
                  <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                    {dateBadge ? (
                      <div className="shrink-0 rounded-lg bg-navy-50 border border-navy-100 px-5 py-3 text-center min-w-24">
                        <p className="font-serif text-2xl font-bold text-navy-950 leading-none">
                          {dateBadge.day}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-navy-800">
                          {dateBadge.monthYear}
                        </p>
                      </div>
                    ) : null}

                    <div className="flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy" className="capitalize">
                          {item.kind}
                        </Badge>
                        {!dateBadge ? (
                          <span className="text-xs text-slate-500">
                            {formatDateBR(item.published_at)}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-navy-950">
                        <Link href={`/noticias/${item.slug}`} className="hover:text-navy-700">
                          {item.title}
                        </Link>
                      </h3>
                      <p className="text-sm text-slate-600">{item.summary}</p>
                      {item.event_location ? (
                        <p className="text-xs text-slate-500">
                          <strong>Local:</strong> {item.event_location}
                        </p>
                      ) : null}
                    </div>

                    <Link
                      href={`/noticias/${item.slug}`}
                      className="shrink-0 text-xs font-semibold text-navy-800 hover:underline"
                    >
                      Detalhes →
                    </Link>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardDescription>
                Nenhuma atividade ou notícia publicada ainda no painel administrativo.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </section>

      {/* Núcleos e Setores + Fundamentação Legal */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="container-academic space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
                Estrutura Organizacional
              </p>
              <h2 className="font-serif text-2xl font-bold text-navy-950">
                Núcleos, Setores e Linhas de Pesquisa
              </h2>
            </div>
            <Link
              href="/linhas-pesquisa"
              className="text-sm font-medium text-navy-800 hover:underline"
            >
              Explorar todos os núcleos
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {lines.length > 0 ? (
              lines.slice(0, 6).map((line) => (
                <Card key={line.id}>
                  <CardHeader>
                    <div className="mb-1 flex items-center gap-2 text-navy-800">
                      <Compass className="h-4 w-4" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        Núcleo / Linha
                      </span>
                    </div>
                    <CardTitle className="text-base">{line.title}</CardTitle>
                    <CardDescription>{line.summary}</CardDescription>
                  </CardHeader>
                </Card>
              ))
            ) : (
              <Card className="md:col-span-3">
                <CardHeader>
                  <CardDescription>
                    Os núcleos e linhas de pesquisa cadastrados pelo painel administrativo serão
                    exibidos aqui automaticamente.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}
          </div>

          {/* Marcos Legais */}
          <div className="grid gap-4 md:grid-cols-3 rounded-lg border border-navy-100 bg-navy-50/70 p-6">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy-900">
                <Scale className="h-4 w-4" aria-hidden="true" />
                Lei 10.639/03
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                Diretrizes curriculares para o ensino obrigatório de História e Cultura
                Afro-Brasileira na Educação Básica.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                Lei 11.645/08
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                Inclusão obrigatória da História e Cultura Indígena nos currículos escolares.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                GPEADA (CNPq / 2005)
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                Grupo fundador certificado pela UESC que originou o CEAD em 2016 pela Resolução
                CONSEPE nº 23.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Planejamento Anual de Atividades (PAA) + Organograma dos Observatórios */}
      <section className="container-academic py-14 space-y-12">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
              Gestão Participativa
            </p>
            <h2 className="font-serif text-2xl font-bold text-navy-950">
              Planejamento Anual de Atividades (PAA)
            </h2>

            <div className="space-y-4">
              <div className="flex gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-navy-100 font-serif font-bold text-navy-900">
                  01
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-navy-950">Diagnóstico</h3>
                  <p className="text-sm text-slate-600">
                    Levantamento de carências e demandas sobre registros históricos das experiências
                    atlânticas e afrodiaspóricas (séc. XVI–XX) junto a acervos, associações,
                    comunidades tradicionais, escolas e sindicatos.
                  </p>
                </div>
              </div>
              <div className="flex gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-navy-100 font-serif font-bold text-navy-900">
                  02
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-navy-950">
                    Definição de ações extensíveis
                  </h3>
                  <p className="text-sm text-slate-600">
                    Seleção de atividades viáveis de divulgação histórica, treinamento e
                    qualificação para consulta e preservação de acervos.
                  </p>
                </div>
              </div>
              <div className="flex gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-navy-100 font-serif font-bold text-navy-900">
                  03
                </div>
                <div>
                  <h3 className="font-serif text-base font-semibold text-navy-950">
                    Elaboração do Plano de Trabalho Anual
                  </h3>
                  <p className="text-sm text-slate-600">
                    Construção democrática de metas, recursos e cronograma envolvendo comunidades
                    parceiras e núcleos do CEAD.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Organograma dos Núcleos e Observatórios */}
          <Card>
            <CardHeader>
              <CardTitle>Organograma do CEAD e Observatórios</CardTitle>
              <CardDescription>
                Rede articulada de centros, observatórios e grupos de pesquisa vinculados.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-md border border-navy-200 bg-navy-900 p-4 text-white">
                <p className="font-serif text-base font-bold">CEAD — Núcleo Central</p>
                <p className="text-xs text-slate-200">
                  Centro de Estudos do Atlântico e das Diásporas Africanas (UESC)
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="font-serif text-sm font-semibold text-navy-950">
                    Observatório Atlantess
                  </p>
                  <p className="text-xs text-slate-600">Estudos Atlânticos e Atlântico Sul</p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="font-serif text-sm font-semibold text-navy-950">MARE</p>
                  <p className="text-xs text-slate-600">
                    História, Cultura e Política nas Américas e Áfricas
                  </p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="font-serif text-sm font-semibold text-navy-950">
                    Observatório de História Digital
                  </p>
                  <p className="text-xs text-slate-600">OBHD • Fontes e acervos digitais</p>
                </div>
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="font-serif text-sm font-semibold text-navy-950">GPEADA / CPEDA</p>
                  <p className="text-xs text-slate-600">Grupo de Pesquisa fundador (CNPq)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Projetos e Produção Científica */}
        <div className="grid gap-10 lg:grid-cols-2 pt-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-navy-800" aria-hidden="true" />
                <h2 className="font-serif text-xl font-bold text-navy-950">
                  Projetos em Destaque
                </h2>
              </div>
              <Link href="/projetos" className="text-sm font-medium text-navy-800 hover:underline">
                Ver todos
              </Link>
            </div>
            {projects.length > 0 ? (
              <div className="space-y-3">
                {projects.map((project) => (
                  <Card key={project.id}>
                    <CardHeader className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="navy">
                          {project.status === "em_andamento"
                            ? "Em andamento"
                            : project.status === "concluido"
                              ? "Concluído"
                              : "Planejado"}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          {project.start_year}
                          {project.end_year ? `–${project.end_year}` : "–Atual"}
                        </span>
                      </div>
                      <CardTitle className="text-base">{project.title}</CardTitle>
                      <CardDescription>{project.summary}</CardDescription>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardHeader>
                  <CardDescription>Nenhum projeto publicado ainda.</CardDescription>
                </CardHeader>
              </Card>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-navy-800" aria-hidden="true" />
                <h2 className="font-serif text-xl font-bold text-navy-950">
                  Produção Científica Recente
                </h2>
              </div>
              <Link
                href="/producao-cientifica"
                className="text-sm font-medium text-navy-800 hover:underline"
              >
                Acervo completo
              </Link>
            </div>
            {publications.length > 0 ? (
              <div className="space-y-3">
                {publications.slice(0, 4).map((pub) => (
                  <Card key={pub.id}>
                    <CardHeader className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="uppercase">
                          {pub.publication_type}
                        </Badge>
                        <span className="font-mono text-xs text-slate-500">{pub.year}</span>
                      </div>
                      <CardTitle className="text-base">{pub.title}</CardTitle>
                      <CardDescription>
                        {pub.authors}
                        {pub.venue ? ` • ${pub.venue}` : ""}
                      </CardDescription>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardHeader>
                  <CardDescription>Nenhuma publicação catalogada ainda.</CardDescription>
                </CardHeader>
              </Card>
            )}
          </div>
        </div>
      </section>

      {/* Integração UESC + Cooperação Internacional */}
      <section className="bg-navy-900 py-14 text-white">
        <div className="container-academic grid gap-8 lg:grid-cols-2 items-center">
          <div className="space-y-4">
            <Badge variant="outline" className="border-blue-300/40 bg-navy-800 text-blue-100">
              Integração Institucional
            </Badge>
            <h2 className="font-serif text-3xl font-bold text-white">
              Universidade Estadual de Santa Cruz (UESC)
            </h2>
            <p className="text-sm leading-relaxed text-slate-200">
              O CEAD integra a estrutura da UESC e mantém parcerias com o Programa de Pós-Graduação
              em História (PPGH), grupos de pesquisa nacionais e internacionais (Cuba, Espanha e
              Angola) e a Secretaria de Educação da Bahia para implementação das Leis 10.639/03 e
              11.645/08.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="https://www2.uesc.br"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-white px-4 text-xs font-semibold text-navy-950 hover:bg-slate-100"
              >
                Acessar Portal UESC
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <Link
                href="/cadastro"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-blue-300/40 px-4 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Solicitar Cadastro de Pesquisador
              </Link>
            </div>
          </div>

          <div className="grid gap-3">
            <div className="rounded-lg border border-slate-700 bg-navy-800/70 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                PPGH UESC
              </p>
              <p className="font-serif text-base font-semibold text-white">Mestrado em História</p>
              <p className="text-xs text-slate-300 mt-1">
                Área de concentração em História do Atlântico e da Diáspora Africana.
              </p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-navy-800/70 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                Cooperação Internacional
              </p>
              <p className="font-serif text-base font-semibold text-white flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-blue-300" aria-hidden="true" />
                Redes Acadêmicas Atlânticas
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Parcerias com Universidad de La Habana (Cuba), Universidad de Las Palmas (Espanha) e
                universidades angolanas.
              </p>
            </div>
            <div className="rounded-lg border border-slate-700 bg-navy-800/70 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                Extensão e Formação
              </p>
              <p className="font-serif text-base font-semibold text-white flex items-center gap-1.5">
                <Users className="h-4 w-4 text-blue-300" aria-hidden="true" />
                Educação Básica e Acervos
              </p>
              <p className="text-xs text-slate-300 mt-1">
                Cursos de aperfeiçoamento e especialização em História e Cultura Afro-Brasileira e
                Indígena.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
