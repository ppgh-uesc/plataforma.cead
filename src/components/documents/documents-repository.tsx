"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Download,
  Eye,
  FileArchive,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatBytes, formatDateBR } from "@/lib/utils";
import type { StorageQuotaStatus } from "@/lib/storage/quota";
import type {
  DocumentCategory,
  DocumentRecord,
  ResearchGroup,
  RoleSlug,
} from "@/types/database";

interface DocumentsRepositoryProps {
  documents: DocumentRecord[];
  categories: DocumentCategory[];
  myGroups: ResearchGroup[];
  quota: StorageQuotaStatus;
  currentUserId: string;
  currentRole: RoleSlug;
  lockedGroupId?: string | null;
}

export function DocumentsRepository({
  documents: initialDocs,
  categories,
  myGroups,
  quota,
  currentUserId,
  currentRole,
  lockedGroupId = null,
}: DocumentsRepositoryProps) {
  const router = useRouter();
  const [docs, setDocs] = useState(initialDocs);
  const [showUpload, setShowUpload] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [accessScope, setAccessScope] = useState<"all_members" | "group_only">(
    lockedGroupId ? "group_only" : "all_members"
  );
  const [groupId, setGroupId] = useState(lockedGroupId ?? myGroups[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManageAll = currentRole === "administrador" || currentRole === "moderador";

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Selecione um arquivo permitido.");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", title.trim() || file.name);
      fd.append("description", description.trim());
      if (categoryId) fd.append("category_id", categoryId);
      fd.append("access_scope", lockedGroupId ? "group_only" : accessScope);
      if (lockedGroupId) {
        fd.append("group_id", lockedGroupId);
      } else if (accessScope === "group_only" && groupId) {
        fd.append("group_id", groupId);
      }

      const res = await fetch("/api/documents/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();

      if (!res.ok) {
        setError(json.error ?? "Não foi possível enviar o arquivo.");
        return;
      }

      setDocs((prev) => [json.document as DocumentRecord, ...prev]);
      setTitle("");
      setDescription("");
      setFile(null);
      setShowUpload(false);
      router.refresh();
    } catch {
      setError("Erro de rede ao enviar documento.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(doc: DocumentRecord) {
    const supabase = getSupabaseBrowserClient();
    const { error: delErr } = await supabase
      .from("documents")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", doc.id);

    if (!delErr) {
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      {/* Barra de capacidade de armazenamento */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">
                Consumo do Repositório: {formatBytes(quota.usedBytes)} de{" "}
                {formatBytes(quota.quotaBytes)} ({quota.usagePercent}%)
              </span>
              {quota.isNearLimit ? (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {quota.isFull ? "Capacidade esgotada" : "Próximo do limite"}
                </span>
              ) : null}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all ${
                  quota.isFull
                    ? "bg-red-600"
                    : quota.isNearLimit
                      ? "bg-amber-500"
                      : "bg-navy-800"
                }`}
                style={{ width: `${Math.min(100, quota.usagePercent)}%` }}
              />
            </div>
          </div>

          <Button
            onClick={() => setShowUpload((prev) => !prev)}
            disabled={quota.isFull}
            className="shrink-0"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {quota.isFull ? "Cota Atingida" : "Enviar Documento"}
          </Button>
        </CardContent>
      </Card>

      {/* Formulário de upload */}
      {showUpload && !quota.isFull ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Novo Documento</CardTitle>
            <CardDescription>
              Formatos aceitos: PDF, JPG, JPEG, PNG, DOCX, XLSX e PPTX.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Título *</label>
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Título descritivo do documento"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Categoria / Pasta</label>
                  <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                    <option value="">Geral</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {!lockedGroupId ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Modalidade de acesso *
                    </label>
                    <Select
                      value={accessScope}
                      onChange={(e) =>
                        setAccessScope(e.target.value as "all_members" | "group_only")
                      }
                    >
                      <option value="all_members">
                        Compartilhado com todos os usuários autorizados
                      </option>
                      <option value="group_only" disabled={myGroups.length === 0}>
                        Exclusivo de um grupo de pesquisa
                      </option>
                    </Select>
                  </div>

                  {accessScope === "group_only" ? (
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Grupo autorizado *
                      </label>
                      <Select
                        required
                        value={groupId}
                        onChange={(e) => setGroupId(e.target.value)}
                      >
                        {myGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Descrição</label>
                <Textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contexto, referência documental ou notas de catalogação..."
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Arquivo *</label>
                <Input
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>

              {error ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {error}
                </div>
              ) : null}

              <div className="flex gap-2">
                <Button type="submit" disabled={uploading}>
                  {uploading ? "Enviando..." : "Confirmar Upload"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowUpload(false)}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Lista de documentos */}
      {docs.length > 0 ? (
        <div className="grid gap-3">
          {docs.map((doc) => {
            const uploader = Array.isArray(doc.uploader) ? doc.uploader[0] : doc.uploader;
            const category = Array.isArray(doc.category) ? doc.category[0] : doc.category;
            const group = Array.isArray(doc.group) ? doc.group[0] : doc.group;
            const isPreviewable = ["pdf", "jpg", "jpeg", "png"].includes(doc.extension);
            const canDelete = canManageAll || doc.uploaded_by === currentUserId;

            return (
              <Card key={doc.id}>
                <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy" className="uppercase">
                        {doc.extension}
                      </Badge>
                      <Badge variant="outline">
                        {doc.access_scope === "group_only"
                          ? `Grupo: ${group?.name ?? "Restrito"}`
                          : "Todos os membros"}
                      </Badge>
                      {category ? <Badge variant="default">{category.name}</Badge> : null}
                    </div>
                    <p className="font-semibold text-slate-900 truncate">{doc.title}</p>
                    {doc.description ? (
                      <p className="text-xs text-slate-600 line-clamp-2">{doc.description}</p>
                    ) : null}
                    <p className="text-[11px] text-slate-500">
                      {doc.original_filename} • {formatBytes(doc.size_bytes)} • Enviado por{" "}
                      {uploader?.full_name ?? "Pesquisador"} em {formatDateBR(doc.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isPreviewable ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setPreviewDoc(doc)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Visualizar
                      </Button>
                    ) : null}

                    <a
                      href={`/api/documents/${doc.id}/download`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Baixar
                    </a>

                    {canDelete ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(doc)}
                        aria-label={`Excluir ${doc.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          <FileArchive className="mx-auto mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
          Nenhum documento disponível para os filtros atuais.
        </div>
      )}

      {/* Modal de visualização segura de PDFs e Imagens */}
      {previewDoc ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-serif text-base font-semibold text-navy-950">
                  {previewDoc.title}
                </p>
                <p className="text-xs text-slate-500">{previewDoc.original_filename}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                aria-label="Fechar visualização"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-2">
              {previewDoc.extension === "pdf" ? (
                <iframe
                  src={`/api/documents/${previewDoc.id}/download?inline=1`}
                  title={previewDoc.title}
                  className="h-full w-full rounded border border-slate-200 bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/documents/${previewDoc.id}/download?inline=1`}
                  alt={previewDoc.title}
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
