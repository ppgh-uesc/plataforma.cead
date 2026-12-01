"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Publication } from "@/types/database";

const BOOK_TYPES = new Set(["livro", "capitulo", "anais", "dossie", "tese"]);

export function PublicationsCatalog({
  publications,
}: {
  publications: Publication[];
}) {
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [selectedYear, setSelectedYear] = useState("");

  const years = useMemo(
    () =>
      Array.from(new Set(publications.map((p) => p.year))).sort((a, b) => b - a),
    [publications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publications.filter((pub) => {
      if (selectedType && pub.publication_type !== selectedType) return false;
      if (selectedYear && String(pub.year) !== selectedYear) return false;
      if (q) {
        const hay = `${pub.title} ${pub.authors} ${pub.venue}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publications, search, selectedType, selectedYear]);

  const books = filtered.filter((p) => BOOK_TYPES.has(p.publication_type));
  const articles = filtered.filter((p) => p.publication_type === "artigo");

  const articlesByYear = useMemo(() => {
    const grouped = new Map<number, Publication[]>();
    for (const art of articles) {
      const list = grouped.get(art.year) ?? [];
      list.push(art);
      grouped.set(art.year, list);
    }
    return Array.from(grouped.entries()).sort((a, b) => b[0] - a[0]);
  }, [articles]);

  if (publications.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Nenhuma publicação catalogada"
        description="Artigos, livros e demais produções científicas publicadas no painel administrativo serão listados aqui."
      />
    );
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardContent className="p-4 grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2 relative">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, autor ou periódico..."
              className="pl-9"
            />
          </div>

          <Select value={selectedType} onChange={(e) => setSelectedType(e.target.value)}>
            <option value="">Todos os formatos</option>
            <option value="livro">Livros e Coletâneas</option>
            <option value="anais">Anais</option>
            <option value="artigo">Artigos Acadêmicos</option>
            <option value="capitulo">Capítulos</option>
            <option value="dossie">Dossiês</option>
            <option value="tese">Teses e Dissertações</option>
          </Select>

          <Select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
            <option value="">Todos os anos</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Livros, Coletâneas e Anais */}
      {books.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-navy-950">
              Livros, Coletâneas e Anais
            </h2>
            <Badge variant="navy">{books.length} obras</Badge>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {books.map((book) => (
              <Card key={book.id} className="flex flex-col justify-between">
                <CardHeader className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="navy" className="uppercase">
                      {book.publication_type}
                    </Badge>
                    <span className="font-mono text-xs text-slate-500">{book.year}</span>
                  </div>
                  <CardTitle className="text-base pt-1">{book.title}</CardTitle>
                  <CardDescription className="text-xs">{book.authors}</CardDescription>
                </CardHeader>
                <CardContent className="px-5 pb-5 pt-0 space-y-2 text-xs text-slate-600">
                  {book.venue ? <p className="font-medium text-navy-800">{book.venue}</p> : null}
                  {book.external_url ? (
                    <a
                      href={book.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-navy-800 hover:underline"
                    >
                      Acessar obra
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {/* Artigos Acadêmicos agrupados por ano */}
      {articlesByYear.length > 0 ? (
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-navy-950">
              Artigos Acadêmicos
            </h2>
            <Badge variant="navy">{articles.length} publicações</Badge>
          </div>

          {articlesByYear.map(([year, list]) => (
            <div key={year} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-navy-50 border border-navy-100 px-3.5 py-0.5 font-serif text-base font-bold text-navy-900">
                  {year}
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <div className="space-y-2">
                {list.map((art) => (
                  <div
                    key={art.id}
                    className="rounded-md border border-slate-200 border-l-4 border-l-navy-800 bg-white p-4 space-y-1"
                  >
                    <p className="font-medium text-sm text-slate-900">{art.title}</p>
                    <p className="text-xs text-slate-600">{art.authors}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {art.venue ? <Badge variant="outline">{art.venue}</Badge> : null}
                      {art.external_url ? (
                        <a
                          href={art.external_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:underline"
                        >
                          Acessar artigo
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
