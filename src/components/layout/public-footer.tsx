import Link from "next/link";
import { Mail, MapPin, Lock } from "lucide-react";
import { CeadMark } from "./cead-mark";

interface PublicFooterProps {
  institutionName?: string;
  shortName?: string;
  contactEmail?: string;
  address?: string;
}

export function PublicFooter({
  institutionName = "CEAD UESC — Centro de Estudos do Atlântico e das Diásporas Africanas",
  shortName = "CEAD UESC",
  contactEmail = "cead@uesc.br",
  address = "Universidade Estadual de Santa Cruz — Rodovia Jorge Amado, Km 16, Salobrinho, Ilhéus - BA, 45662-900",
}: PublicFooterProps) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="container-academic grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center gap-3">
            <CeadMark className="h-9 w-9" />
            <div>
              <p className="font-serif text-base font-semibold text-white">{shortName}</p>
              <p className="text-xs text-slate-400">{institutionName}</p>
            </div>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Plataforma acadêmica dedicada à investigação interdisciplinar, preservação de acervos
            documentais e difusão científica em História Atlântica, Diásporas Africanas e
            Humanidades Digitais.
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
            Portal Institucional
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/sobre" className="hover:text-white transition-colors">
                Apresentação e História
              </Link>
            </li>
            <li>
              <Link href="/atlas" className="hover:text-white transition-colors">
                Atlas da Memória Afro-Brasileira
              </Link>
            </li>
            <li>
              <Link href="/linhas-pesquisa" className="hover:text-white transition-colors">
                Linhas e Núcleos
              </Link>
            </li>
            <li>
              <Link href="/projetos" className="hover:text-white transition-colors">
                Projetos de Pesquisa
              </Link>
            </li>
            <li>
              <Link href="/producao-cientifica" className="hover:text-white transition-colors">
                Produção Científica
              </Link>
            </li>
            <li>
              <Link href="/equipe" className="hover:text-white transition-colors">
                Equipe e Pesquisadores
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
            Contato e Acesso
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
              <span>{contactEmail}</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-300" aria-hidden="true" />
              <span>{address}</span>
            </li>
            <li className="pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-navy-900 px-3 py-2 text-xs font-medium text-white hover:bg-navy-800 transition-colors"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Acesso à Área Restrita
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80 py-5">
        <div className="container-academic flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>
            © {new Date().getFullYear()} {shortName}. Todos os direitos reservados.
          </span>
          <div className="flex items-center gap-4">
            <Link href="/noticias" className="hover:text-white">
              Notícias e Eventos
            </Link>
            <Link href="/galeria" className="hover:text-white">
              Galeria
            </Link>
            <Link href="/contato" className="hover:text-white">
              Contato
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
