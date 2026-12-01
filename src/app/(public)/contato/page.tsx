import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { getSiteSettings } from "@/lib/public-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ContactForm } from "@/components/public/contact-form";

export const metadata: Metadata = {
  title: "Contato Institucional",
};

export const revalidate = 60;

export default async function ContatoPage() {
  const settings = await getSiteSettings();

  return (
    <div className="container-academic py-12 space-y-8">
      <header className="max-w-3xl space-y-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Comunicação Institucional
        </p>
        <h1 className="font-serif text-3xl font-bold text-navy-950">Contato</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Entre em contato com a coordenação do CEAD para parcerias científicas, consultas sobre
          pesquisas ou informações institucionais.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Enviar Mensagem</CardTitle>
            <CardDescription>
              As mensagens enviadas são registradas diretamente para triagem pela coordenação.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ContactForm />
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Informações Diretas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-700">
            <div className="flex items-start gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">E-mail</p>
                <p>{settings.contact_email}</p>
              </div>
            </div>
            {settings.contact_phone ? (
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Telefone</p>
                  <p>{settings.contact_phone}</p>
                </div>
              </div>
            ) : null}
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-navy-800" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">Endereço</p>
                <p>{settings.address}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
