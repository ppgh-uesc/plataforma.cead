"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRelativeBR } from "@/lib/utils";
import type { NotificationItem } from "@/types/database";

export function NotificationsPanel({
  initialNotifications,
  userId,
}: {
  initialNotifications: NotificationItem[];
  userId: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialNotifications);
  const [busy, setBusy] = useState(false);

  async function markAllRead() {
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", userId)
        .eq("is_read", false);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function markOneRead(id: string) {
    const supabase = getSupabaseBrowserClient();
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <Card id="notificacoes">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-navy-800" aria-hidden="true" />
          <CardTitle className="text-base">Notificações</CardTitle>
        </div>
        {unreadCount > 0 ? (
          <Button variant="ghost" size="sm" onClick={markAllRead} disabled={busy}>
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Marcar todas como lidas
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length > 0 ? (
          items.map((item) => (
            <Link
              key={item.id}
              href={item.link || "/dashboard"}
              onClick={() => {
                if (!item.is_read) void markOneRead(item.id);
              }}
              className={`block rounded-md border p-3 transition-colors ${
                item.is_read
                  ? "border-slate-200 bg-white text-slate-600"
                  : "border-navy-100 bg-navy-50/70 text-slate-900"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold">{item.title}</p>
                <span className="text-[11px] text-slate-500">
                  {formatRelativeBR(item.created_at)}
                </span>
              </div>
              {item.body ? <p className="mt-1 text-xs text-slate-600 line-clamp-2">{item.body}</p> : null}
            </Link>
          ))
        ) : (
          <p className="text-xs text-slate-500">Nenhuma notificação recente.</p>
        )}
      </CardContent>
    </Card>
  );
}
