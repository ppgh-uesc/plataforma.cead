"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  FileArchive,
  Globe,
  LayoutDashboard,
  Menu,
  MessageSquare,
  MessagesSquare,
  Shield,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { CeadMark } from "./cead-mark";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { RoleSlug } from "@/types/database";

interface PrivateShellProps {
  userId: string;
  fullName: string;
  institution: string;
  roleSlug: RoleSlug;
  initialUnreadNotifications: number;
  initialUnreadMessages: number;
  children: React.ReactNode;
}

export function PrivateShell({
  userId,
  fullName,
  institution,
  roleSlug,
  initialUnreadNotifications,
  initialUnreadMessages,
  children,
}: PrivateShellProps) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(initialUnreadNotifications);
  const [unreadMessages, setUnreadMessages] = useState(initialUnreadMessages);

  // Conexão única multiplexada + controle de visibilidade para respeitar o limite de 200 conexões simultâneas
  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    const broadcast =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("cead-realtime-sync")
        : null;

    if (broadcast) {
      broadcast.onmessage = (event) => {
        if (event.data?.type === "notif-inc") {
          setUnreadNotifications((n) => n + 1);
        } else if (event.data?.type === "msg-inc") {
          setUnreadMessages((n) => n + 1);
        }
      };
    }

    const channel = supabase
      .channel(`user-events-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (!active) return;
          setUnreadNotifications((n) => n + 1);
          broadcast?.postMessage({ type: "notif-inc" });
          const newNotif = payload.new as { type?: string };
          if (newNotif.type === "direct_message") {
            setUnreadMessages((n) => n + 1);
            broadcast?.postMessage({ type: "msg-inc" });
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
      broadcast?.close();
    };
  }, [userId]);

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/forum", label: "Fórum de Discussão", icon: MessagesSquare },
    {
      href: "/mensagens",
      label: "Mensagens Privadas",
      icon: MessageSquare,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
    },
    { href: "/documentos", label: "Repositório Documental", icon: FileArchive },
    { href: "/grupos", label: "Grupos de Pesquisa", icon: Users },
    { href: "/perfil", label: "Meu Perfil", icon: UserCircle },
  ];

  const canAccessAdmin = roleSlug === "administrador" || roleSlug === "moderador";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200">
      <div className="space-y-5 p-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-2 pt-1">
          <CeadMark className="h-8 w-8 shrink-0" />
          <div className="min-w-0">
            <p className="font-serif text-base font-bold text-navy-950">CEAD</p>
            <p className="truncate text-[11px] text-slate-500">Ambiente Colaborativo</p>
          </div>
        </Link>

        <nav aria-label="Navegação privada" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-navy-900 text-white"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}

          {canAccessAdmin ? (
            <div className="pt-3 mt-3 border-t border-slate-200">
              <Link
                href="/admin"
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  pathname.startsWith("/admin")
                    ? "bg-navy-900 text-white"
                    : "text-navy-800 hover:bg-navy-50"
                )}
              >
                <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Painel Administrativo</span>
              </Link>
            </div>
          ) : null}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4 space-y-3">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-navy-900"
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          Ir para o Portal Público
        </Link>

        <div className="rounded-md bg-slate-50 p-2.5 border border-slate-200">
          <p className="truncate text-xs font-semibold text-slate-900">{fullName}</p>
          <p className="truncate text-[11px] text-slate-500">
            {institution || "Pesquisador CEAD"}
          </p>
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
      {/* Sidebar Desktop */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">{sidebarContent}</aside>

      {/* Drawer Mobile */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      ) : null}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700"
              aria-label="Abrir navegação"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="text-sm font-semibold text-navy-950">
              Ambiente Privado de Pesquisa
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard#notificacoes"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50"
              aria-label="Notificações"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotifications > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-navy-800 px-1 text-[10px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              ) : null}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
