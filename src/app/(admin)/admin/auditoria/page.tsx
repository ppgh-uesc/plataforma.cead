import { requireAdmin } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateBR } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage() {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();

  const { data: logs } = await supabase
    .from("audit_logs")
    .select("*, actor:profiles(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <div className="space-y-6">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Rastreabilidade e Segurança
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">Registro de Auditoria</h1>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Últimas Atividades Registradas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(logs ?? []).length > 0 ? (
            logs!.map((log) => {
              const actor = Array.isArray(log.actor) ? log.actor[0] : log.actor;
              return (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 rounded-md border border-slate-200 p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="navy" className="font-mono">
                        {log.action}
                      </Badge>
                      <span className="font-medium text-slate-800">
                        {actor?.full_name ?? "Sistema"} ({actor?.email ?? "—"})
                      </span>
                    </div>
                    <p className="mt-1 text-slate-500">
                      Entidade: {log.entity_type}
                      {log.entity_id ? ` • ID: ${log.entity_id}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-slate-500 shrink-0">
                    {formatDateBR(log.created_at, true)}
                  </span>
                </div>
              );
            })
          ) : (
            <p className="text-xs text-slate-500">Nenhum evento registrado até o momento.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
