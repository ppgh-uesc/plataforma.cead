"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Save, Trash2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateBR, slugify } from "@/lib/utils";
import type {
  GalleryItem,
  NewsItem,
  Publication,
  ResearchLine,
  ResearchProject,
  Researcher,
  SiteSettings,
} from "@/types/database";

interface ContactMsg {
  id: string;
  sender_name: string;
  sender_email: string;
  subject: string;
  message: string;
  is_resolved: boolean;
  created_at: string;
}

export function CmsManager({
  initialSettings,
  initialLines,
  initialProjects,
  initialResearchers,
  initialPublications,
  initialNews,
  initialGallery,
  initialContacts,
  userId,
}: {
  initialSettings: SiteSettings;
  initialLines: ResearchLine[];
  initialProjects: ResearchProject[];
  initialResearchers: Researcher[];
  initialPublications: Publication[];
  initialNews: NewsItem[];
  initialGallery: GalleryItem[];
  initialContacts: ContactMsg[];
  userId: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<
    "institucional" | "noticias" | "projetos" | "equipe" | "linhas" | "producao" | "galeria" | "contatos"
  >("institucional");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // 1. Configurações institucionais
  const [settings, setSettings] = useState(initialSettings);

  // 2. Notícias
  const [news, setNews] = useState(initialNews);
  const [newsTitle, setNewsTitle] = useState("");
  const [newsKind, setNewsKind] = useState<"noticia" | "evento" | "chamada">("noticia");
  const [newsSummary, setNewsSummary] = useState("");
  const [newsContent, setNewsContent] = useState("");
  const [newsLocation, setNewsLocation] = useState("");
  const [newsEventDate, setNewsEventDate] = useState("");
  const [editingDates, setEditingDates] = useState<Record<string, string>>({});

  // 3. Projetos
  const [projects, setProjects] = useState(initialProjects);
  const [projTitle, setProjTitle] = useState("");
  const [projSummary, setProjSummary] = useState("");
  const [projCoord, setProjCoord] = useState("");
  const [projYear, setProjYear] = useState(String(new Date().getFullYear()));
  const [projStatus, setProjStatus] = useState<"em_andamento" | "concluido" | "planejado">("em_andamento");

  // 4. Equipe pública
  const [researchers, setResearchers] = useState(initialResearchers);
  const [resName, setResName] = useState("");
  const [resRole, setResRole] = useState("");
  const [resCat, setResCat] = useState<"coordenacao" | "pesquisador" | "colaborador" | "discente">("pesquisador");
  const [resInst, setResInst] = useState("");
  const [resArea, setResArea] = useState("");

  // 5. Linhas de pesquisa
  const [lines, setLines] = useState(initialLines);
  const [lineTitle, setLineTitle] = useState("");
  const [lineSummary, setLineSummary] = useState("");
  const [lineCoord, setLineCoord] = useState("");

  // 6. Produção científica
  const [publications, setPublications] = useState(initialPublications);
  const [pubTitle, setPubTitle] = useState("");
  const [pubAuthors, setPubAuthors] = useState("");
  const [pubType, setPubType] = useState<"artigo" | "livro" | "capitulo" | "tese" | "anais" | "dossie">("artigo");
  const [pubVenue, setPubVenue] = useState("");
  const [pubYear, setPubYear] = useState(String(new Date().getFullYear()));
  const [pubUrl, setPubUrl] = useState("");

  // 7. Galeria
  const [gallery, setGallery] = useState(initialGallery);
  const [galTitle, setGalTitle] = useState("");
  const [galAlbum, setGalAlbum] = useState("Eventos");
  const [galUrl, setGalUrl] = useState("");
  const [galCaption, setGalCaption] = useState("");

  // 8. Contatos
  const [contacts, setContacts] = useState(initialContacts);

  function notify(msg: string) {
    setStatusMsg(msg);
    router.refresh();
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from("site_settings").upsert({
      ...settings,
      id: 1,
      updated_by: userId,
    });
    notify(error ? `Erro: ${error.message}` : "Informações institucionais atualizadas.");
  }

  async function addNews(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("news")
      .insert({
        title: newsTitle.trim(),
        slug: `${slugify(newsTitle)}-${Date.now().toString(36).slice(-4)}`,
        summary: newsSummary.trim(),
        content: newsContent.trim(),
        kind: newsKind,
        event_date: newsEventDate ? `${newsEventDate}T09:00:00-03:00` : null,
        event_location: newsLocation.trim() || null,
        author_id: userId,
        is_published: true,
      })
      .select("*")
      .single();

    if (data && !error) {
      setNews((p) => [data as NewsItem, ...p]);
      setNewsTitle("");
      setNewsSummary("");
      setNewsContent("");
      setNewsLocation("");
      setNewsEventDate("");
      notify("Notícia/evento publicado no portal.");
    }
  }

  async function updateNewsEventDate(itemId: string, dateValue: string) {
    const supabase = getSupabaseBrowserClient();
    const isoDate = dateValue ? `${dateValue}T09:00:00-03:00` : null;
    const { data, error } = await supabase
      .from("news")
      .update({ event_date: isoDate })
      .eq("id", itemId)
      .select("*")
      .single();

    if (data && !error) {
      setNews((prev) => prev.map((item) => (item.id === itemId ? (data as NewsItem) : item)));
      notify("Data do evento atualizada no portal.");
    } else if (error) {
      notify(`Erro ao atualizar data: ${error.message}`);
    }
  }

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("research_projects")
      .insert({
        title: projTitle.trim(),
        slug: `${slugify(projTitle)}-${Date.now().toString(36).slice(-4)}`,
        summary: projSummary.trim(),
        coordinator_name: projCoord.trim(),
        start_year: Number(projYear) || new Date().getFullYear(),
        status: projStatus,
        created_by: userId,
        is_published: true,
      })
      .select("*")
      .single();

    if (data && !error) {
      setProjects((p) => [data as ResearchProject, ...p]);
      setProjTitle("");
      setProjSummary("");
      setProjCoord("");
      notify("Projeto adicionado ao portal público.");
    }
  }

  async function addResearcher(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("researchers")
      .insert({
        full_name: resName.trim(),
        role_title: resRole.trim(),
        category: resCat,
        institution: resInst.trim(),
        research_area: resArea.trim(),
        display_order: researchers.length + 1,
        is_published: true,
      })
      .select("*")
      .single();

    if (data && !error) {
      setResearchers((p) => [...p, data as Researcher]);
      setResName("");
      setResRole("");
      setResInst("");
      setResArea("");
      notify("Integrante adicionado à página de equipe.");
    }
  }

  async function addLine(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("research_lines")
      .insert({
        title: lineTitle.trim(),
        slug: `${slugify(lineTitle)}-${Date.now().toString(36).slice(-4)}`,
        summary: lineSummary.trim(),
        coordinator_name: lineCoord.trim(),
        display_order: lines.length + 1,
        is_active: true,
      })
      .select("*")
      .single();

    if (data && !error) {
      setLines((p) => [...p, data as ResearchLine]);
      setLineTitle("");
      setLineSummary("");
      setLineCoord("");
      notify("Linha de pesquisa publicada.");
    }
  }

  async function addPublication(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("publications")
      .insert({
        title: pubTitle.trim(),
        authors: pubAuthors.trim(),
        publication_type: pubType,
        venue: pubVenue.trim(),
        year: Number(pubYear) || new Date().getFullYear(),
        external_url: pubUrl.trim() || null,
        created_by: userId,
        is_published: true,
      })
      .select("*")
      .single();

    if (data && !error) {
      setPublications((p) => [data as Publication, ...p]);
      setPubTitle("");
      setPubAuthors("");
      setPubVenue("");
      setPubUrl("");
      notify("Publicação catalogada no portal.");
    }
  }

  async function addGallery(e: React.FormEvent) {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("gallery_items")
      .insert({
        title: galTitle.trim(),
        album: galAlbum.trim() || "Geral",
        image_url: galUrl.trim(),
        caption: galCaption.trim(),
        uploaded_by: userId,
        is_published: true,
      })
      .select("*")
      .single();

    if (data && !error) {
      setGallery((p) => [data as GalleryItem, ...p]);
      setGalTitle("");
      setGalUrl("");
      setGalCaption("");
      notify("Fotografia adicionada à galeria.");
    }
  }

  async function deleteRecord(table: string, id: string, setter: () => void) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (!error) {
      setter();
      router.refresh();
    }
  }

  async function resolveContact(id: string) {
    const supabase = getSupabaseBrowserClient();
    await supabase
      .from("contact_messages")
      .update({ is_resolved: true, resolved_by: userId })
      .eq("id", id);
    setContacts((p) => p.map((c) => (c.id === id ? { ...c, is_resolved: true } : c)));
    router.refresh();
  }

  const tabs = [
    { id: "institucional", label: "Institucional" },
    { id: "noticias", label: `Notícias (${news.length})` },
    { id: "projetos", label: `Projetos (${projects.length})` },
    { id: "equipe", label: `Equipe (${researchers.length})` },
    { id: "linhas", label: `Linhas (${lines.length})` },
    { id: "producao", label: `Produção (${publications.length})` },
    { id: "galeria", label: `Galeria (${gallery.length})` },
    { id: "contatos", label: `Contatos (${contacts.filter((c) => !c.is_resolved).length})` },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? "primary" : "outline"}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {statusMsg ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
          {statusMsg}
        </div>
      ) : null}

      {tab === "institucional" ? (
        <Card>
          <CardHeader>
            <CardTitle>Dados Institucionais do Portal Público</CardTitle>
            <CardDescription>
              Alterações aqui atualizam diretamente a página inicial, Sobre e Rodapé sem editar código.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Nome completo</label>
                  <Input
                    value={settings.institution_name}
                    onChange={(e) =>
                      setSettings({ ...settings, institution_name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Sigla</label>
                  <Input
                    value={settings.short_name}
                    onChange={(e) => setSettings({ ...settings, short_name: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Subtítulo / Chamada</label>
                <Input
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Apresentação resumida</label>
                <Textarea
                  rows={3}
                  value={settings.about_summary}
                  onChange={(e) => setSettings({ ...settings, about_summary: e.target.value })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">História</label>
                  <Textarea
                    rows={4}
                    value={settings.history_text}
                    onChange={(e) => setSettings({ ...settings, history_text: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Objetivos</label>
                  <Textarea
                    rows={4}
                    value={settings.objectives_text}
                    onChange={(e) => setSettings({ ...settings, objectives_text: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">E-mail institucional</label>
                  <Input
                    value={settings.contact_email}
                    onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Endereço</label>
                  <Input
                    value={settings.address}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit">
                <Save className="h-4 w-4" aria-hidden="true" />
                Salvar Configurações
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {tab === "noticias" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Publicar Notícia ou Evento</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addNews} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input className="sm:col-span-2" required placeholder="Título" value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} />
                  <Select value={newsKind} onChange={(e) => setNewsKind(e.target.value as "noticia" | "evento" | "chamada")}>
                    <option value="noticia">Notícia</option>
                    <option value="evento">Evento</option>
                    <option value="chamada">Chamada / Edital</option>
                  </Select>
                </div>
                <Input required placeholder="Resumo breve" value={newsSummary} onChange={(e) => setNewsSummary(e.target.value)} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    type="date"
                    aria-label="Data do evento"
                    value={newsEventDate}
                    onChange={(e) => setNewsEventDate(e.target.value)}
                  />
                  <Input placeholder="Local do evento (opcional)" value={newsLocation} onChange={(e) => setNewsLocation(e.target.value)} />
                </div>
                <Textarea required rows={4} placeholder="Conteúdo completo" value={newsContent} onChange={(e) => setNewsContent(e.target.value)} />
                <Button type="submit"><Plus className="h-4 w-4" aria-hidden="true" />Publicar</Button>
              </form>
            </CardContent>
          </Card>

          {news.map((item) => {
            const currentDateInput =
              editingDates[item.id] ?? (item.event_date ? item.event_date.slice(0, 10) : "");
            return (
              <Card key={item.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Badge variant="navy" className="capitalize mr-2">{item.kind}</Badge>
                    <span className="font-semibold text-sm">{item.title}</span>
                    <p className="text-xs text-slate-500 mt-1">{item.summary}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Input
                        type="date"
                        className="w-40 h-8 text-xs"
                        value={currentDateInput}
                        onChange={(e) =>
                          setEditingDates((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => updateNewsEventDate(item.id, currentDateInput)}
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        Salvar data
                      </Button>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => deleteRecord("news", item.id, () => setNews((p) => p.filter((x) => x.id !== item.id)))}>
                    <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === "projetos" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Novo Projeto de Pesquisa</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addProject} className="space-y-3">
                <Input required placeholder="Título do projeto" value={projTitle} onChange={(e) => setProjTitle(e.target.value)} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input placeholder="Coordenação" value={projCoord} onChange={(e) => setProjCoord(e.target.value)} />
                  <Input type="number" placeholder="Ano inicial" value={projYear} onChange={(e) => setProjYear(e.target.value)} />
                  <Select value={projStatus} onChange={(e) => setProjStatus(e.target.value as "em_andamento" | "concluido" | "planejado")}>
                    <option value="em_andamento">Em andamento</option>
                    <option value="concluido">Concluído</option>
                    <option value="planejado">Planejado</option>
                  </Select>
                </div>
                <Textarea required rows={3} placeholder="Resumo do projeto" value={projSummary} onChange={(e) => setProjSummary(e.target.value)} />
                <Button type="submit"><Plus className="h-4 w-4" aria-hidden="true" />Adicionar Projeto</Button>
              </form>
            </CardContent>
          </Card>

          {projects.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-sm">{p.title}</span>
                  <p className="text-xs text-slate-500">{p.coordinator_name} • {p.start_year}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => deleteRecord("research_projects", p.id, () => setProjects((prev) => prev.filter((x) => x.id !== p.id)))}>
                  <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "equipe" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Adicionar Integrante à Vitrine Pública</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addResearcher} className="grid gap-3 sm:grid-cols-2">
                <Input required placeholder="Nome completo" value={resName} onChange={(e) => setResName(e.target.value)} />
                <Input required placeholder="Função / Titulação (ex.: Pesquisadora Sênior)" value={resRole} onChange={(e) => setResRole(e.target.value)} />
                <Select value={resCat} onChange={(e) => setResCat(e.target.value as "coordenacao" | "pesquisador" | "colaborador" | "discente")}>
                  <option value="coordenacao">Coordenação</option>
                  <option value="pesquisador">Pesquisador(a)</option>
                  <option value="colaborador">Colaborador(a)</option>
                  <option value="discente">Discente</option>
                </Select>
                <Input placeholder="Instituição" value={resInst} onChange={(e) => setResInst(e.target.value)} />
                <Input className="sm:col-span-2" placeholder="Área de pesquisa" value={resArea} onChange={(e) => setResArea(e.target.value)} />
                <div><Button type="submit"><Plus className="h-4 w-4" aria-hidden="true" />Publicar Integrante</Button></div>
              </form>
            </CardContent>
          </Card>

          {researchers.map((r) => (
            <Card key={r.id}>
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-sm">{r.full_name}</span>
                  <p className="text-xs text-slate-500">{r.role_title} • {r.institution}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => deleteRecord("researchers", r.id, () => setResearchers((prev) => prev.filter((x) => x.id !== r.id)))}>
                  <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "linhas" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Nova Linha ou Núcleo de Pesquisa</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addLine} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input required placeholder="Título da linha" value={lineTitle} onChange={(e) => setLineTitle(e.target.value)} />
                  <Input placeholder="Coordenação" value={lineCoord} onChange={(e) => setLineCoord(e.target.value)} />
                </div>
                <Textarea required rows={2} placeholder="Resumo" value={lineSummary} onChange={(e) => setLineSummary(e.target.value)} />
                <Button type="submit"><Plus className="h-4 w-4" aria-hidden="true" />Adicionar Linha</Button>
              </form>
            </CardContent>
          </Card>

          {lines.map((l) => (
            <Card key={l.id}>
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-sm">{l.title}</span>
                  <p className="text-xs text-slate-500">{l.summary}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => deleteRecord("research_lines", l.id, () => setLines((prev) => prev.filter((x) => x.id !== l.id)))}>
                  <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "producao" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Catalogar Produção Científica</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addPublication} className="space-y-3">
                <Input required placeholder="Título da publicação" value={pubTitle} onChange={(e) => setPubTitle(e.target.value)} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input required placeholder="Autores" value={pubAuthors} onChange={(e) => setPubAuthors(e.target.value)} />
                  <Select value={pubType} onChange={(e) => setPubType(e.target.value as "artigo" | "livro" | "capitulo" | "tese" | "anais" | "dossie")}>
                    <option value="artigo">Artigo</option>
                    <option value="livro">Livro</option>
                    <option value="capitulo">Capítulo</option>
                    <option value="dossie">Dossiê</option>
                    <option value="tese">Tese / Dissertação</option>
                    <option value="anais">Anais</option>
                  </Select>
                  <Input type="number" required placeholder="Ano" value={pubYear} onChange={(e) => setPubYear(e.target.value)} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input placeholder="Revista / Editora / Evento" value={pubVenue} onChange={(e) => setPubVenue(e.target.value)} />
                  <Input type="url" placeholder="Link externo / DOI URL" value={pubUrl} onChange={(e) => setPubUrl(e.target.value)} />
                </div>
                <Button type="submit"><Plus className="h-4 w-4" aria-hidden="true" />Catalogar</Button>
              </form>
            </CardContent>
          </Card>

          {publications.map((pub) => (
            <Card key={pub.id}>
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-sm">{pub.title}</span>
                  <p className="text-xs text-slate-500">{pub.authors} ({pub.year})</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => deleteRecord("publications", pub.id, () => setPublications((prev) => prev.filter((x) => x.id !== pub.id)))}>
                  <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "galeria" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Adicionar Fotografia à Galeria</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={addGallery} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input required placeholder="Título da foto" value={galTitle} onChange={(e) => setGalTitle(e.target.value)} />
                  <Input placeholder="Álbum" value={galAlbum} onChange={(e) => setGalAlbum(e.target.value)} />
                </div>
                <Input required type="url" placeholder="URL pública da imagem" value={galUrl} onChange={(e) => setGalUrl(e.target.value)} />
                <Input placeholder="Legenda" value={galCaption} onChange={(e) => setGalCaption(e.target.value)} />
                <Button type="submit"><Plus className="h-4 w-4" aria-hidden="true" />Publicar Fotografia</Button>
              </form>
            </CardContent>
          </Card>

          {gallery.map((g) => (
            <Card key={g.id}>
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-semibold text-sm">{g.title}</span>
                  <p className="text-xs text-slate-500">{g.album}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => deleteRecord("gallery_items", g.id, () => setGallery((prev) => prev.filter((x) => x.id !== g.id)))}>
                  <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === "contatos" ? (
        <div className="space-y-3">
          {contacts.length > 0 ? (
            contacts.map((c) => (
              <Card key={c.id}>
                <CardContent className="p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{c.subject}</span>
                      <Badge variant={c.is_resolved ? "success" : "warning"}>
                        {c.is_resolved ? "Resolvida" : "Pendente"}
                      </Badge>
                    </div>
                    <span className="text-xs text-slate-500">{formatDateBR(c.created_at, true)}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    De: {c.sender_name} ({c.sender_email})
                  </p>
                  <p className="text-sm text-slate-800 whitespace-pre-line">{c.message}</p>
                  {!c.is_resolved ? (
                    <Button size="sm" variant="secondary" onClick={() => resolveContact(c.id)}>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Marcar como atendida
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            ))
          ) : (
            <p className="text-xs text-slate-500">Nenhuma mensagem recebida pelo formulário.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
