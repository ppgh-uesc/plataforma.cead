"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock, Menu, X } from "lucide-react";
import { CeadMark } from "./cead-mark";
import { cn } from "@/lib/utils";

const PUBLIC_NAV = [
  { href: "/", label: "Início" },
  { href: "/sobre", label: "Sobre o CEAD" },
  { href: "/atlas", label: "Atlas" },
  { href: "/linhas-pesquisa", label: "Linhas de Pesquisa" },
  { href: "/projetos", label: "Projetos" },
  { href: "/equipe", label: "Equipe" },
  { href: "/producao-cientifica", label: "Produção Científica" },
  { href: "/noticias", label: "Notícias e Eventos" },
  { href: "/galeria", label: "Galeria" },
  { href: "/contato", label: "Contato" },
];

interface PublicHeaderProps {
  shortName?: string;
  institutionName?: string;
  isAuthenticated?: boolean;
}

export function PublicHeader({
  shortName = "CEAD",
  institutionName = "Centro de Estudos do Atlântico e das Diásporas Africanas",
  isAuthenticated = false,
}: PublicHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="border-b border-navy-950/10 bg-navy-900 text-white">
        <div className="container-academic flex h-8 items-center justify-between text-xs text-slate-200">
          <span className="truncate">{institutionName}</span>
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="hidden sm:inline-flex items-center gap-1.5 font-medium text-white hover:text-blue-200 transition-colors"
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
            {isAuthenticated ? "Acessar Ambiente Privado" : "Área Restrita"}
          </Link>
        </div>
      </div>

      <div className="container-academic flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 min-w-0">
          <CeadMark className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <span className="block font-serif text-lg font-bold tracking-tight text-navy-950">
              {shortName}
            </span>
            <span className="hidden md:block truncate text-[11px] uppercase tracking-wider text-slate-500">
              Estudos Atlânticos e Diásporas Africanas
            </span>
          </div>
        </Link>

        <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-1">
          {PUBLIC_NAV.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-navy-50 text-navy-900"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="inline-flex lg:hidden items-center gap-1.5 rounded-md bg-navy-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-navy-800"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isAuthenticated ? "Painel" : "Área Restrita"}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-100"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-slate-200 bg-white lg:hidden">
          <nav aria-label="Menu móvel" className="container-academic flex flex-col gap-1 py-3">
            {PUBLIC_NAV.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-md px-3 py-2 text-sm font-medium",
                    active
                      ? "bg-navy-50 text-navy-900"
                      : "text-slate-700 hover:bg-slate-100"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
