"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Database, Lock, MapPin, Pencil, Plus, Save, Shield, Trash2, Unlock, X } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ATLAS_CATEGORIES, ATLAS_DOC_TYPES } from "@/lib/atlas-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateBR, slugify } from "@/lib/utils";
import rawSeed from "@/data/atlas-seed.json";
import type { AtlasDocument, AtlasDownloadRequest, AtlasPoint } from "@/types/database";

function parseCoordinate(raw: string, min: number, max: number): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function splitGoogleMapsCoords(raw: string): [string, string] | null {
  const match = raw.trim().match(/^(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)$/);
  if (!match) return null;
  return [match[1].replace(",", "."), match[2].replace(",", ".")];
}

export function AtlasAdminManager({
  initialPoints,
  initialDocuments,
  initialRequests,
  adminId,
}: {
  initialPoints: AtlasPoint[];
  initialDocuments: AtlasDocument[];
  initialRequests: AtlasDownloadRequest[];
  adminId: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"solicitacoes" | "documentos" | "pontos">("solicitacoes");
  const [points, setPoints] = useState(initialPoints);
  const [documents, setDocuments] = useState(initialDocuments);
  const [requests, setRequests] = useState(initialRequests);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Form novo documento do Atlas
  const [docTitle, setDocTitle] = useState("");
  const [docAuthor, setDocAuthor] = useState("");
  const [docYear, setDocYear] = useState(String(new Date().getFullYear()));
  const [docType, setDocType] = useState("dossie");
  const [docDesc, setDocDesc] = useState("");
  const [docExternalUrl, setDocExternalUrl] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docRequiresAuth, setDocRequiresAuth] = useState(true);
  const [docPreventCapture, setDocPreventCapture] = useState(true);

  // Form novo ponto do Atlas
  const [ptName, setPtName] = useState("");
  const [ptCat, setPtCat] = useState("quilombo");
  const [ptCidade, setPtCidade] = useState("");
  const [ptUf, setPtUf] = useState("BA");
  const [ptLat, setPtLat] = useState("-14.796");
  const [ptLon, setPtLon] = useState("-39.046");
  const [ptPeriodo, setPtPeriodo] = useState("");
  const [ptDesc, setPtDesc] = useState("");
  const [ptFile, setPtFile] = useState<File | null>(null);
  const [ptProtected, setPtProtected] = useState(true);
  const [editingPointId, setEditingPointId] = useState<string | null>(null);
  const [editPtName, setEditPtName] = useState("");
  const [editPtCidade, setEditPtCidade] = useState("");
  const [editPtUf, setEditPtUf] = useState("");
  const [editPtLat, setEditPtLat] = useState("");
  const [editPtLon, setEditPtLon] = useState("");
  const [editPtPeriodo, setEditPtPeriodo] = useState("");
  const [editPtDesc, setEditPtDesc] = useState("");

  async function handleImportSeed() {
    setBusy(true);
    setStatusMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const seedPoints = rawSeed.pontos.map((p) => ({
        id: p.id,
        nome: p.nome,
        categoria: p.categoria,
        categoria_label: p.categoria_label,
        cor: p.cor,
        lat: p.lat,
        lon: p.lon,
        cidade: p.cidade,
        uf: p.uf,
        periodo: p.periodo,
        descricao: p.descricao,
        fontes: p.fontes ?? [],
        imagem_url: p.imagem ?? null,
        video_url: p.video ?? null,
        links: p.links ?? [],
        documentos_relacionados: p.documentos ?? [],
        is_published: true,
        created_by: adminId,
      }));

      const { error: pErr } = await supabase
        .from("atlas_points")
        .upsert(seedPoints, { onConflict: "id" });

      if (pErr) {
        setStatusMsg(`Erro ao importar pontos: ${pErr.message}`);
        return;
      }

      if (documents.length === 0) {
        const seedDocs = rawSeed.documentos_gerais.map((d) => ({
          titulo: d.titulo,
          autor: d.autor,
          ano: d.ano,
          tipo: d.tipo,
          descricao: d.descricao,
          external_url: d.url,
          requires_authorization: false,
          prevent_capture: true,
          is_published: true,
          created_by: adminId,
        }));
        await supabase.from("atlas_documents").insert(seedDocs);
      }

      setStatusMsg("Acervo inicial do Memorial Afro importado para o banco com sucesso!");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewRequest(
    req: AtlasDownloadRequest,
    decision: "approved" | "rejected"
  ) {
    setBusy(true);
    const supabase = getSupabaseBrowserClient();
    const expiresAt =
      decision === "approved"
        ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const { error } = await supabase
      .from("atlas_download_requests")
      .update({
        status: decision,
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString(),
        expires_at: expiresAt,
      })
      .eq("id", req.id);

    if (!error) {
      if (decision === "approved" && req.requester_user_id) {
        await supabase.from("notifications").insert({
          user_id: req.requester_user_id,
          type: "document_shared",
          title: "Autorização de download concedida no Atlas",
          body: "Sua solicitação foi aprovada pela coordenação do CEAD (válida por 7 dias).",
          link: "/atlas",
        });
      }
      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? { ...r, status: decision, expires_at: expiresAt } : r))
      );
      setStatusMsg(
        decision === "approved"
          ? "Autorização aprovada! Copie o link autorizado caso deseje enviar por e-mail."
          : "Solicitação recusada."
      );
      router.refresh();
    }
    setBusy(false);
  }

  async function handleCreateDocument(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);

    try {
      let uploadMeta: {
        storage_provider?: string;
        storage_key?: string;
        original_filename?: string;
        mime_type?: string;
        size_bytes?: number;
      } = {};

      if (docFile) {
        const fd = new FormData();
        fd.append("file", docFile);
        const upRes = await fetch("/api/atlas/upload", { method: "POST", body: fd });
        const upJson = await upRes.json();
        if (!upRes.ok) {
          setStatusMsg(upJson.error ?? "Erro ao enviar arquivo do documento.");
          return;
        }
        uploadMeta = upJson;
      }

      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("atlas_documents")
        .insert({
          titulo: docTitle.trim(),
          autor: docAuthor.trim(),
          ano: docYear.trim(),
          tipo: docType,
          descricao: docDesc.trim(),
          external_url: docExternalUrl.trim() || null,
          ...uploadMeta,
          requires_authorization: docRequiresAuth,
          prevent_capture: docPreventCapture,
          is_published: true,
          created_by: adminId,
        })
        .select("*")
        .single();

      if (error || !data) {
        setStatusMsg(error?.message ?? "Erro ao salvar documento.");
        return;
      }

      setDocuments((prev) => [data as AtlasDocument, ...prev]);
      setDocTitle("");
      setDocAuthor("");
      setDocDesc("");
      setDocExternalUrl("");
      setDocFile(null);
      setStatusMsg("Documento adicionado ao Atlas.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePoint(e: React.FormEvent) {
    e.preventDefault();
    const parsedLat = parseCoordinate(ptLat, -90, 90);
    const parsedLon = parseCoordinate(ptLon, -180, 180);
    if (parsedLat === null || parsedLon === null) {
      setStatusMsg(
        "Coordenadas inválidas. Use formato decimal (ex.: Latitude -14.7985 e Longitude -39.0335)."
      );
      return;
    }

    setBusy(true);
    setStatusMsg(null);

    try {
      let storageKey: string | null = null;
      if (ptFile) {
        const fd = new FormData();
        fd.append("file", ptFile);
        const upRes = await fetch("/api/atlas/upload", { method: "POST", body: fd });
        const upJson = await upRes.json();
        if (!upRes.ok) {
          setStatusMsg(upJson.error ?? "Erro no upload da imagem do ponto.");
          return;
        }
        storageKey = upJson.storage_key;
      }

      const catMeta = ATLAS_CATEGORIES[ptCat] ?? { label: ptCat, cor: "#1E4D8C" };
      const id = `${slugify(ptName)}-${Date.now().toString(36).slice(-4)}`;

      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("atlas_points")
        .insert({
          id,
          nome: ptName.trim(),
          categoria: ptCat,
          categoria_label: catMeta.label,
          cor: catMeta.cor,
          lat: parsedLat,
          lon: parsedLon,
          cidade: ptCidade.trim(),
          uf: ptUf.trim().toUpperCase(),
          periodo: ptPeriodo.trim(),
          descricao: ptDesc.trim(),
          imagem_storage_key: storageKey,
          imagem_protegida: ptProtected,
          is_published: true,
          created_by: adminId,
        })
        .select("*")
        .single();

      if (error || !data) {
        setStatusMsg(error?.message ?? "Erro ao criar ponto.");
        return;
      }

      setPoints((prev) => [data as AtlasPoint, ...prev]);
      setPtName("");
      setPtCidade("");
      setPtPeriodo("");
      setPtDesc("");
      setPtFile(null);
      setStatusMsg("Ponto adicionado ao Atlas.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  function startEditPoint(point: AtlasPoint) {
    setEditingPointId(point.id);
    setEditPtName(point.nome);
    setEditPtCidade(point.cidade);
    setEditPtUf(point.uf);
    setEditPtLat(String(point.lat));
    setEditPtLon(String(point.lon));
    setEditPtPeriodo(point.periodo ?? "");
    setEditPtDesc(point.descricao ?? "");
    setStatusMsg(null);
  }

  async function handleSavePointEdit(pointId: string) {
    const parsedLat = parseCoordinate(editPtLat, -90, 90);
    const parsedLon = parseCoordinate(editPtLon, -180, 180);
    if (parsedLat === null || parsedLon === null) {
      setStatusMsg(
        "Coordenadas inválidas. Use formato decimal (ex.: Latitude -14.7985 e Longitude -39.0335)."
      );
      return;
    }

    setBusy(true);
    setStatusMsg(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase
        .from("atlas_points")
        .update({
          nome: editPtName.trim(),
          cidade: editPtCidade.trim(),
          uf: editPtUf.trim().toUpperCase(),
          lat: parsedLat,
          lon: parsedLon,
          periodo: editPtPeriodo.trim(),
          descricao: editPtDesc.trim(),
        })
        .eq("id", pointId)
        .select("*")
        .single();

      if (error || !data) {
        setStatusMsg(error?.message ?? "Erro ao atualizar ponto.");
        return;
      }

      setPoints((prev) => prev.map((p) => (p.id === pointId ? (data as AtlasPoint) : p)));
      setEditingPointId(null);
      setStatusMsg("Localização e dados do ponto atualizados no Atlas.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function togglePointProtection(point: AtlasPoint) {
    const next = !point.imagem_protegida;
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from("atlas_points")
      .update({ imagem_protegida: next })
      .eq("id", point.id);
    if (!error) {
      setPoints((prev) =>
        prev.map((p) => (p.id === point.id ? { ...p, imagem_protegida: next } : p))
      );
      router.refresh();
    }
  }

  async function toggleDocAuthorization(doc: AtlasDocument) {
    const next = !doc.requires_authorization;
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from("atlas_documents")
      .update({ requires_authorization: next })
      .eq("id", doc.id);
    if (!error) {
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, requires_authorization: next } : d))
      );
      router.refresh();
    }
  }

  async function deleteDoc(id: string) {
    const supabase = getSupabaseBrowserClient();
    await supabase.from("atlas_documents").delete().eq("id", id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    router.refresh();
  }

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={tab === "solicitacoes" ? "primary" : "outline"}
            onClick={() => setTab("solicitacoes")}
          >
            Solicitações de Download ({pendingCount} pendentes)
          </Button>
          <Button
            size="sm"
            variant={tab === "documentos" ? "primary" : "outline"}
            onClick={() => setTab("documentos")}
          >
            Documentos do Atlas ({documents.length})
          </Button>
          <Button
            size="sm"
            variant={tab === "pontos" ? "primary" : "outline"}
            onClick={() => setTab("pontos")}
          >
            Pontos e Imagens ({points.length})
          </Button>
        </div>

        <Button variant="secondary" size="sm" onClick={handleImportSeed} disabled={busy}>
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          Importar acervo inicial (Memorial Afro)
        </Button>
      </div>

      {statusMsg ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
          {statusMsg}
        </div>
      ) : null}

      {/* ABA 1: SOLICITAÇÕES DE AUTORIZAÇÃO */}
      {tab === "solicitacoes" ? (
        <div className="space-y-3">
          {requests.length > 0 ? (
            requests.map((req) => {
              const targetId = req.target_type === "document" ? req.document_id : req.point_id;
              const downloadLink =
                typeof window !== "undefined" && targetId
                  ? `${window.location.origin}/api/atlas/download/${targetId}?type=${req.target_type}&token=${req.authorization_token}`
                  : "";

              return (
                <Card key={req.id}>
                  <CardContent className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            req.status === "approved"
                              ? "success"
                              : req.status === "rejected"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {req.status === "approved"
                            ? "Autorizado"
                            : req.status === "rejected"
                              ? "Recusado"
                              : "Pendente"}
                        </Badge>
                        <span className="text-sm font-semibold text-slate-900">
                          {req.requester_name} ({req.requester_email})
                        </span>
                      </div>
                      <span className="text-xs text-slate-500">
                        {formatDateBR(req.created_at, true)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      Instituição: {req.requester_institution || "Não informada"} • Tipo:{" "}
                      {req.target_type === "document" ? "Documento" : "Imagem de ponto"} • ID:{" "}
                      <span className="font-mono">{targetId}</span>
                    </p>
                    <p className="rounded bg-slate-50 p-2.5 text-xs text-slate-800">
                      <strong>Justificativa:</strong> {req.justification}
                    </p>

                    <div className="flex flex-wrap items-center gap-2">
                      {req.status === "pending" ? (
                        <>
                          <Button
                            size="sm"
                            onClick={() => handleReviewRequest(req, "approved")}
                            disabled={busy}
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Autorizar (7 dias)
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleReviewRequest(req, "rejected")}
                            disabled={busy}
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            Recusar
                          </Button>
                        </>
                      ) : null}

                      {req.status === "approved" && downloadLink ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            navigator.clipboard?.writeText?.(downloadLink);
                            setStatusMsg("Link autorizado copiado para a área de transferência!");
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copiar link autorizado para envio
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardHeader>
                <CardDescription>Nenhuma solicitação de download recebida ainda.</CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      ) : null}

      {/* ABA 2: DOCUMENTOS DO ATLAS */}
      {tab === "documentos" ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Adicionar Documento ao Atlas</CardTitle>
              <CardDescription>
                Suba PDFs ou imagens para o bucket privado e marque se o download exige autorização.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateDocument} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    className="sm:col-span-2"
                    required
                    placeholder="Título do documento"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                  />
                  <Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                    {Object.entries(ATLAS_DOC_TYPES).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    placeholder="Autor / Órgão"
                    value={docAuthor}
                    onChange={(e) => setDocAuthor(e.target.value)}
                  />
                  <Input
                    placeholder="Ano"
                    value={docYear}
                    onChange={(e) => setDocYear(e.target.value)}
                  />
                  <Input
                    type="url"
                    placeholder="Link externo (opcional se enviar arquivo)"
                    value={docExternalUrl}
                    onChange={(e) => setDocExternalUrl(e.target.value)}
                  />
                </div>

                <Textarea
                  rows={2}
                  placeholder="Descrição / ementa"
                  value={docDesc}
                  onChange={(e) => setDocDesc(e.target.value)}
                />

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Arquivo privado (PDF, JPG, PNG — recomendado para controle rigoroso)
                  </label>
                  <Input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                <div className="flex flex-wrap gap-5 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={docRequiresAuth}
                      onChange={(e) => setDocRequiresAuth(e.target.checked)}
                    />
                    Exigir autorização administrativa para download
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={docPreventCapture}
                      onChange={(e) => setDocPreventCapture(e.target.checked)}
                    />
                    Ativar modo anti-captura e marca d&apos;água na visualização
                  </label>
                </div>

                <Button type="submit" disabled={busy}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Adicionar Documento
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {documents.map((doc) => (
              <Card key={doc.id}>
                <CardContent className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={doc.requires_authorization ? "warning" : "success"}>
                        {doc.requires_authorization ? "Download Restrito" : "Download Livre"}
                      </Badge>
                      <span className="font-semibold text-sm">{doc.titulo}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {doc.autor} {doc.ano ? `(${doc.ano})` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleDocAuthorization(doc)}
                    >
                      {doc.requires_authorization ? (
                        <>
                          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          Liberar download
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          Exigir autorização
                        </>
                      )}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteDoc(doc.id)}>
                      <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      {/* ABA 3: PONTOS E IMAGENS PROTEGIDAS */}
      {tab === "pontos" ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Adicionar Ponto ao Mapa do Atlas</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePoint} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    required
                    placeholder="Nome do ponto de memória"
                    value={ptName}
                    onChange={(e) => setPtName(e.target.value)}
                  />
                  <Select value={ptCat} onChange={(e) => setPtCat(e.target.value)}>
                    {Object.entries(ATLAS_CATEGORIES).map(([k, cat]) => (
                      <option key={k} value={k}>
                        {cat.label}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <Input
                    required
                    placeholder="Cidade"
                    value={ptCidade}
                    onChange={(e) => setPtCidade(e.target.value)}
                  />
                  <Input
                    required
                    maxLength={2}
                    placeholder="UF (ex: BA)"
                    value={ptUf}
                    onChange={(e) => setPtUf(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Latitude (ou cole lat, lon)"
                    value={ptLat}
                    onChange={(e) => {
                      const pair = splitGoogleMapsCoords(e.target.value);
                      if (pair) {
                        setPtLat(pair[0]);
                        setPtLon(pair[1]);
                      } else {
                        setPtLat(e.target.value);
                      }
                    }}
                  />
                  <Input
                    required
                    placeholder="Longitude"
                    value={ptLon}
                    onChange={(e) => setPtLon(e.target.value)}
                  />
                </div>

                <Input
                  placeholder="Período histórico"
                  value={ptPeriodo}
                  onChange={(e) => setPtPeriodo(e.target.value)}
                />
                <Textarea
                  required
                  rows={3}
                  placeholder="Descrição histórica"
                  value={ptDesc}
                  onChange={(e) => setPtDesc(e.target.value)}
                />

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Fotografia do ponto (opcional — armazenada em bucket privado)
                  </label>
                  <Input
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    onChange={(e) => setPtFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ptProtected}
                    onChange={(e) => setPtProtected(e.target.checked)}
                  />
                  Proteger imagem contra captura e exigir autorização para download
                </label>

                <div>
                  <Button type="submit" disabled={busy}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Publicar Ponto no Atlas
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-2.5">
            {points.map((pt) => (
              <Card key={pt.id}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="navy">{pt.categoria_label}</Badge>
                        {pt.imagem_protegida ? (
                          <Badge variant="warning" className="gap-1">
                            <Shield className="h-3 w-3" aria-hidden="true" />
                            Imagem Protegida
                          </Badge>
                        ) : null}
                        <span className="font-semibold text-sm">{pt.nome}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {pt.cidade}, {pt.uf} • {pt.periodo} • ({pt.lat.toFixed(4)}, {pt.lon.toFixed(4)})
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          editingPointId === pt.id ? setEditingPointId(null) : startEditPoint(pt)
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        {editingPointId === pt.id ? "Cancelar" : "Editar"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => togglePointProtection(pt)}
                      >
                        {pt.imagem_protegida ? "Desproteger imagem" : "Proteger imagem"}
                      </Button>
                    </div>
                  </div>

                  {editingPointId === pt.id ? (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                      <p className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar coordenadas e dados (pode colar &ldquo;lat, lon&rdquo; do Google Maps na Latitude)
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input
                          placeholder="Nome do ponto"
                          value={editPtName}
                          onChange={(e) => setEditPtName(e.target.value)}
                        />
                        <Input
                          placeholder="Período histórico"
                          value={editPtPeriodo}
                          onChange={(e) => setEditPtPeriodo(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-4">
                        <Input
                          placeholder="Cidade"
                          value={editPtCidade}
                          onChange={(e) => setEditPtCidade(e.target.value)}
                        />
                        <Input
                          maxLength={2}
                          placeholder="UF"
                          value={editPtUf}
                          onChange={(e) => setEditPtUf(e.target.value)}
                        />
                        <Input
                          placeholder="Latitude"
                          value={editPtLat}
                          onChange={(e) => {
                            const pair = splitGoogleMapsCoords(e.target.value);
                            if (pair) {
                              setEditPtLat(pair[0]);
                              setEditPtLon(pair[1]);
                            } else {
                              setEditPtLat(e.target.value);
                            }
                          }}
                        />
                        <Input
                          placeholder="Longitude"
                          value={editPtLon}
                          onChange={(e) => setEditPtLon(e.target.value)}
                        />
                      </div>
                      <Textarea
                        rows={2}
                        placeholder="Descrição histórica"
                        value={editPtDesc}
                        onChange={(e) => setEditPtDesc(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() => handleSavePointEdit(pt.id)}
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          Salvar alterações
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingPointId(null)}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
