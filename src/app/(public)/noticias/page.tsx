import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin } from "lucide-react";
import { getNewsItems } from "@/lib/public-data";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateBR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notícias e Eventos",
};

export const revalidate = 60;

export default async function NoticiasPage() {
  const news = await getNewsItems(50);

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Agenda e Divulgação
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">Notícias e Eventos</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Colóquios, seminários, editais, lançamentos de obras e comunicados públicos do CEAD.
        </p>
      </header>

      {news.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {news.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="navy" className="capitalize">
                    {item.kind}
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {formatDateBR(item.published_at)}
                  </span>
                </div>
                <CardTitle>
                  <Link href={`/noticias/${item.slug}`} className="hover:text-navy-700">
                    {item.title}
                  </Link>
                </CardTitle>
                <CardDescription>{item.summary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {item.event_date ? (
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Calendar className="h-3.5 w-3.5 text-navy-700" aria-hidden="true" />
                    Evento em {formatDateBR(item.event_date, true)}
                  </p>
                ) : null}
                {item.event_location ? (
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-navy-700" aria-hidden="true" />
                    {item.event_location}
                  </p>
                ) : null}
                <Link
                  href={`/noticias/${item.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:underline"
                >
                  Ler na íntegra
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Calendar}
          title="Nenhuma notícia ou evento publicado"
          description="As notícias, seminários e chamadas publicados pela equipe administrativa aparecerão nesta página."
        />
      )}
    </div>
  );
}
