"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Compass,
  FileArchive,
  FolderKanban,
  HardDrive,
  Menu,
  MessagesSquare,
  Newspaper,
  Shield,
  Users,
  X,
} from "lucide-react";
import { CeadMark } from "./cead-mark";
import { Badge } from "@/components/ui/badge";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { cn } from "@/lib/utils";
import type { RoleSlug } from "@/types/database";

export function AdminShell({
  fullName,
  roleSlug,
  children,
}: {
  fullName: string;
  roleSlug: RoleSlug;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isAdmin = roleSlug === "administrador";

  const navItems = [
    { href: "/admin", label: "Visão Geral", icon: BarChart3, visible: true },
    { href: "/admin/usuarios", label: "Usuários e Aprovações", icon: Users, visible: isAdmin },
    { href: "/admin/conteudo", label: "Portal Público (CMS)", icon: Newspaper, visible: isAdmin },
    { href: "/admin/atlas", label: "Atlas e Autorizações", icon: Compass, visible: isAdmin },
    { href: "/admin/forum", label: "Categorias e Moderação", icon: MessagesSquare, visible: true },
    { href: "/admin/documentos", label: "Controle Documental", icon: FileArchive, visible: true },
    { href: "/admin/grupos", label: "Grupos de Pesquisa", icon: FolderKanban, visible: true },
    { href: "/admin/armazenamento", label: "Armazenamento e Backup", icon: HardDrive, visible: isAdmin },
    { href: "/admin/auditoria", label: "Registro de Auditoria", icon: Activity, visible: isAdmin },
  ].filter((item) => item.visible);

  const sidebar = (
    <div className="flex h-full flex-col justify-between bg-navy-950 text-slate-200">
      <div className="space-y-5 p-4">
        <div className="flex items-center gap-2.5 px-2 pt-1">
          <CeadMark className="h-8 w-8 shrink-0" />
          <div className="min-w-0">
            <p className="font-serif text-base font-bold text-white">CEAD Admin</p>
            <p className="truncate text-[11px] text-slate-400">Gestão e Moderação</p>
          </div>
        </div>

        <nav aria-label="Navegação administrativa" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-navy-700 text-white"
                    : "text-slate-300 hover:bg-navy-900 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 p-4 space-y-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-navy-900 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Voltar ao Ambiente Privado
        </Link>
        <div className="rounded-md bg-navy-900 p-2.5 border border-slate-800">
          <p className="truncate text-xs font-semibold text-white">{fullName}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Badge variant="navy" className="capitalize">
              {roleSlug}
            </Badge>
            <SignOutButton variant="ghost" />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen((p) => !p)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700"
              aria-label="Abrir menu administrativo"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2 text-sm font-semibold text-navy-950">
              <Shield className="h-4 w-4 text-navy-800" aria-hidden="true" />
              <span>Administração CEAD</span>
            </div>
          </div>
          <Link href="/" className="text-xs font-medium text-navy-800 hover:underline">
            Ver Portal Público
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
