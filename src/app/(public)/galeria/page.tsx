import type { Metadata } from "next";
import { Image as ImageIcon } from "lucide-react";
import { getGalleryItems } from "@/lib/public-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateBR } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Galeria de Fotografias",
};

export const revalidate = 60;

export default async function GaleriaPage() {
  const items = await getGalleryItems(60);

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Registro Visual e Memória
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">Galeria de Fotografias</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Registros de seminários, encontros acadêmicos, visitas técnicas e atividades de campo do
          CEAD.
        </p>
      </header>

      {items.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="aspect-[16/10] w-full bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image_url}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <CardHeader className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">{item.album}</Badge>
                  {item.taken_at ? (
                    <span className="text-xs text-slate-500">{formatDateBR(item.taken_at)}</span>
                  ) : null}
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
                {item.caption ? <CardDescription>{item.caption}</CardDescription> : null}
              </CardHeader>
              <CardContent className="hidden" />
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={ImageIcon}
          title="Galeria ainda sem fotografias"
          description="As fotografias publicadas pela equipe administrativa na seção de gestão de conteúdo serão exibidas aqui."
        />
      )}
    </div>
  );
}
