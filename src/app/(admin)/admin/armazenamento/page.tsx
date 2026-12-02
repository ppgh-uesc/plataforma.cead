import { Download, HardDrive, AlertTriangle } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import { getStorageQuotaStatus } from "@/lib/storage/quota";
import { resolveStorageProviderKind } from "@/lib/storage/provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatBytes } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminStoragePage() {
  await requireAdmin();
  const quota = await getStorageQuotaStatus();
  const provider = resolveStorageProviderKind();

  return (
    <div className="space-y-6 max-w-4xl">
      <header className="border-b border-slate-200 pb-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-navy-700">
          Infraestrutura Gratuita
        </p>
        <h1 className="font-serif text-2xl font-bold text-navy-950">
          Armazenamento e Portabilidade
        </h1>
      </header>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-navy-800" aria-hidden="true" />
              <CardTitle>Monitoramento de Capacidade</CardTitle>
            </div>
            <Badge variant="navy">Driver ativo: {provider}</Badge>
          </div>
          <CardDescription>
            Quando o consumo atinge {quota.warningPercent}%, o sistema exibe alertas. Ao atingir
            100%, novos uploads são bloqueados automaticamente para evitar cobranças ou falhas.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm font-medium text-slate-800">
              <span>{formatBytes(quota.usedBytes)} utilizados</span>
              <span>Cota configurada: {formatBytes(quota.quotaBytes)}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full ${
                  quota.isFull
                    ? "bg-red-600"
                    : quota.isNearLimit
                      ? "bg-amber-500"
                      : "bg-navy-800"
                }`}
                style={{ width: `${Math.min(100, quota.usagePercent)}%` }}
              />
            </div>
            <p className="text-xs text-slate-500">
              Percentual utilizado: {quota.usagePercent}% • Espaço restante:{" "}
              {formatBytes(quota.remainingBytes)}
            </p>
          </div>

          {quota.isNearLimit ? (
            <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Atenção: o repositório está próximo ou no limite configurado. Avalie remover
                arquivos obsoletos ou migrar o provedor via variável <code>STORAGE_PROVIDER</code>.
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Exportação de Dados e Backup (Migração Futura)</CardTitle>
          <CardDescription>
            Exporte em JSON todas as tabelas institucionais, cadastros, discussões do fórum e o
            manifesto completo de documentos para backup periódico ou migração de servidor.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <a
            href="/api/admin/export"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-navy-900 px-4 text-sm font-medium text-white hover:bg-navy-800"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Baixar Backup Completo (JSON)
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
