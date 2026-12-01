import type { Metadata } from "next";
import { getPublications } from "@/lib/public-data";
import { PublicationsCatalog } from "@/components/public/publications-catalog";

export const metadata: Metadata = {
  title: "Produção Científica — Publicações CEAD",
};

export const revalidate = 60;

export default async function ProducaoCientificaPage() {
  const publications = await getPublications(200);

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Acervo Bibliográfico
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">
          Publicações e Produção Científica do CEAD
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Livros, coletâneas, anais, traduções e artigos acadêmicos produzidos por pesquisadoras e
          pesquisadores vinculados ao CEAD UESC.
        </p>
      </header>

      <PublicationsCatalog publications={publications} />
    </div>
  );
}
