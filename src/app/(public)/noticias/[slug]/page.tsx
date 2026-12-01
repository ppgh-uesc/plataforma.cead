import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { getNewsBySlug } from "@/lib/public-data";
import { Badge } from "@/components/ui/badge";
import { formatDateBR } from "@/lib/utils";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await getNewsBySlug(slug);
  return {
    title: item ? item.title : "Publicação não encontrada",
  };
}

export default async function NoticiaDetalhePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await getNewsBySlug(slug);

  if (!item) notFound();

  return (
    <article className="container-academic py-12 max-w-3xl space-y-6">
      <Link
        href="/noticias"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-navy-800 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar para Notícias e Eventos
      </Link>

      <header className="space-y-3 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="navy" className="capitalize">
            {item.kind}
          </Badge>
          <span className="text-xs text-slate-500">
            Publicado em {formatDateBR(item.published_at)}
          </span>
        </div>
        <h1 className="font-serif text-3xl font-bold leading-tight text-navy-950">
          {item.title}
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">{item.summary}</p>
        {item.event_date || item.event_location ? (
          <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-600">
            {item.event_date ? (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-navy-700" aria-hidden="true" />
                {formatDateBR(item.event_date, true)}
              </span>
            ) : null}
            {item.event_location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-navy-700" aria-hidden="true" />
                {item.event_location}
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      <div className="prose prose-slate max-w-none text-slate-800 leading-relaxed whitespace-pre-line">
        {item.content}
      </div>
    </article>
  );
}
