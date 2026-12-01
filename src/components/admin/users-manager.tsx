"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Ban, X } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatDateBR } from "@/lib/utils";
import type { AccountStatus, Profile, Role } from "@/types/database";

export function UsersManager({
  initialUsers,
  roles,
  adminId,
}: {
  initialUsers: Profile[];
  roles: Role[];
  adminId: string;
}) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function updateUserStatus(userId: string, nextStatus: AccountStatus) {
    setBusyId(userId);
    const supabase = getSupabaseBrowserClient();
    const payload =
      nextStatus === "approved"
        ? {
            status: nextStatus,
            approved_by: adminId,
            approved_at: new Date().toISOString(),
          }
        : { status: nextStatus };

    const { error } = await supabase.from("profiles").update(payload).eq("id", userId);
    if (!error) {
      await supabase.from("audit_logs").insert({
        actor_id: adminId,
        action: `user.status_${nextStatus}`,
        entity_type: "profiles",
        entity_id: userId,
        details: { status: nextStatus },
      });

      if (nextStatus === "approved") {
        await supabase.from("notifications").insert({
          user_id: userId,
          type: "account_status",
          title: "Cadastro aprovado no CEAD",
          body: "Sua conta foi aprovada pela administração. Você já pode acessar o ambiente colaborativo.",
          link: "/dashboard",
        });
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
      );
      router.refresh();
    }
    setBusyId(null);
  }

  async function updateUserRole(userId: string, roleId: string) {
    setBusyId(userId);
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from("profiles")
      .update({ role_id: roleId })
      .eq("id", userId);

    if (!error) {
      const roleObj = roles.find((r) => r.id === roleId);
      await supabase.from("audit_logs").insert({
        actor_id: adminId,
        action: "user.role_updated",
        entity_type: "profiles",
        entity_id: userId,
        details: { role_slug: roleObj?.slug ?? roleId },
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role_id: roleId, role: roleObj } : u))
      );
      router.refresh();
    }
    setBusyId(null);
  }

  const statusBadge = (status: AccountStatus) => {
    switch (status) {
      case "approved":
        return <Badge variant="success">Aprovado</Badge>;
      case "pending":
        return <Badge variant="warning">Pendente</Badge>;
      case "rejected":
        return <Badge variant="danger">Rejeitado</Badge>;
      case "suspended":
        return <Badge variant="danger">Suspenso</Badge>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gerenciamento de Usuários e Aprovações</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {users.map((u) => (
          <div
            key={u.id}
            className="flex flex-col gap-3 rounded-md border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-sm text-slate-900">{u.full_name}</p>
                {statusBadge(u.status)}
              </div>
              <p className="text-xs text-slate-600">
                {u.email} • {[u.academic_degree, u.institution].filter(Boolean).join(" — ")}
              </p>
              <p className="text-[11px] text-slate-500">
                Área: {u.research_area || "Não informada"} • Solicitado em{" "}
                {formatDateBR(u.created_at)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Select
                aria-label={`Papel de ${u.full_name}`}
                value={u.role_id}
                disabled={busyId === u.id || u.id === adminId}
                onChange={(e) => updateUserRole(u.id, e.target.value)}
                className="w-40 h-9 text-xs"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>

              {u.status !== "approved" ? (
                <Button
                  size="sm"
                  onClick={() => updateUserStatus(u.id, "approved")}
                  disabled={busyId === u.id}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Aprovar
                </Button>
              ) : null}

              {u.status === "pending" ? (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => updateUserStatus(u.id, "rejected")}
                  disabled={busyId === u.id}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Recusar
                </Button>
              ) : null}

              {u.status === "approved" && u.id !== adminId ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => updateUserStatus(u.id, "suspended")}
                  disabled={busyId === u.id}
                >
                  <Ban className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                  Suspender
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
