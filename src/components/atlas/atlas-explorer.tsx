"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  Download,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Lock,
  MapPin,
  Search,
  Shield,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ProtectedMediaViewer } from "@/components/atlas/protected-media-viewer";
import { DownloadRequestModal } from "@/components/atlas/download-request-modal";
import { ATLAS_CATEGORIES, ATLAS_DOC_TYPES } from "@/lib/atlas-data";
import type { AtlasDocument, AtlasPoint } from "@/types/database";

const AtlasLeafletMap = dynamic(
  () => import("@/components/atlas/atlas-leaflet-map").then((m) => m.AtlasLeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-sm text-slate-500">
        Carregando mapa interativo...
      </div>
    ),
  }
);

interface AtlasExplorerProps {
  points: AtlasPoint[];
  documents: AtlasDocument[];
  approvedDocumentIds?: string[];
  approvedPointIds?: string[];
  viewerLabel?: string;
}

export function AtlasExplorer({
  points,
  documents,
  approvedDocumentIds = [],
  approvedPointIds = [],
  viewerLabel = "CEAD • Visitante",
}: AtlasExplorerProps) {
  const [tab, setTab] = useState<"mapa" | "galeria" | "documentos">("mapa");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedUf, setSelectedUf] = useState("");
  const [selectedDocType, setSelectedDocType] = useState("");
  const [selectedPoint, setSelectedPoint] = useState<AtlasPoint | null>(points[0] ?? null);

  const [viewerState, setViewerState] = useState<{
    title: string;
    mediaKind: "image" | "pdf";
    previewUrl: string;
    preventCapture: boolean;
  } | null>(null);

  const [requestTarget, setRequestTarget] = useState<{
    targetType: "document" | "point_image";
    targetId: string;
    targetTitle: string;
  } | null>(null);

  const approvedDocSet = useMemo(() => new Set(approvedDocumentIds), [approvedDocumentIds]);
  const approvedPointSet = useMemo(() => new Set(approvedPointIds), [approvedPointIds]);

  const ufs = useMemo(
    () => Array.from(new Set(points.map((p) => p.uf))).sort(),
    [points]
  );

  const filteredPoints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return points.filter((p) => {
      if (selectedCategory && p.categoria !== selectedCategory) return false;
      if (selectedUf && p.uf !== selectedUf) return false;
      if (q) {
        const hay = `${p.nome} ${p.cidade} ${p.uf} ${p.descricao}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [points, selectedCategory, selectedUf, search]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (selectedDocType && d.tipo !== selectedDocType) return false;
      if (q) {
        const hay = `${d.titulo} ${d.autor} ${d.descricao}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [documents, selectedDocType, search]);

  const uniqueCategoriesCount = new Set(filteredPoints.map((p) => p.categoria)).size;
  const uniqueStatesCount = new Set(filteredPoints.map((p) => p.uf)).size;

  function openProtectedPointImage(point: AtlasPoint) {
    const previewUrl = point.imagem_storage_key
      ? `/api/atlas/preview/${point.id}?type=point_image`
      : point.imagem_protegida
        ? `/api/atlas/preview/${point.id}?type=point_image`
        : point.imagem_url ?? "";

    if (!previewUrl) return;
    setViewerState({
      title: point.nome,
      mediaKind: "image",
      previewUrl,
      preventCapture: point.imagem_protegida,
    });
  }

  return (
    <div className="space-y-6">
      {/* Navegação por abas do Atlas */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === "mapa" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("mapa")}
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Mapa Interativo ({filteredPoints.length})
          </Button>
          <Button
            variant={tab === "galeria" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("galeria")}
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            Galeria de Mídia
          </Button>
          <Button
            variant={tab === "documentos" ? "primary" : "outline"}
            size="sm"
            onClick={() => setTab("documentos")}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Documentos e Fontes ({filteredDocs.length})
          </Button>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-navy-100 bg-navy-50 px-3 py-1 text-xs font-medium text-navy-900">
          <Shield className="h-3.5 w-3.5 text-navy-700" aria-hidden="true" />
          Acervos protegidos com marca d&apos;água e controle de autorização
        </div>
      </div>

      {/* Filtros comuns */}
      <Card>
        <CardContent className="p-4 grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2 relative">
            <Search
              className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, cidade, estado ou documento..."
              className="pl-9"
            />
          </div>

          {tab === "documentos" ? (
            <Select
              value={selectedDocType}
              onChange={(e) => setSelectedDocType(e.target.value)}
            >
              <option value="">Todos os tipos</option>
              {Object.entries(ATLAS_DOC_TYPES).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          ) : (
            <Select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">Todas as categorias</option>
              {Object.entries(ATLAS_CATEGORIES).map(([k, cat]) => (
                <option key={k} value={k}>
                  {cat.label}
                </option>
              ))}
            </Select>
          )}

          {tab !== "documentos" ? (
            <Select value={selectedUf} onChange={(e) => setSelectedUf(e.target.value)}>
              <option value="">Todos os estados (UF)</option>
              {ufs.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </Select>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setSelectedDocType("");
              }}
            >
              Limpar filtros
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ABA 1: MAPA INTERATIVO */}
      {tab === "mapa" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="p-4">
                <CardDescription className="text-xs uppercase font-semibold">
                  Pontos Mapeados
                </CardDescription>
                <CardTitle className="text-2xl">{filteredPoints.length}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription className="text-xs uppercase font-semibold">
                  Categorias Representadas
                </CardDescription>
                <CardTitle className="text-2xl">{uniqueCategoriesCount}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="p-4">
                <CardDescription className="text-xs uppercase font-semibold">
                  Estados (UF)
                </CardDescription>
                <CardTitle className="text-2xl">{uniqueStatesCount}</CardTitle>
              </CardHeader>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <AtlasLeafletMap
                points={filteredPoints}
                selectedId={selectedPoint?.id ?? null}
                onSelectPoint={setSelectedPoint}
              />

              {/* Legenda */}
              <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
                {Object.entries(ATLAS_CATEGORIES).map(([key, cat]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setSelectedCategory((prev) => (prev === key ? "" : key))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 cursor-pointer transition-colors ${
                      selectedCategory === key
                        ? "border-navy-800 bg-navy-50 font-semibold text-navy-950"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.cor }}
                    />
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Painel de detalhes do ponto selecionado */}
            <Card className="h-fit">
              {selectedPoint ? (
                <>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="navy">{selectedPoint.categoria_label}</Badge>
                      <span className="font-mono text-xs text-slate-500">
                        {selectedPoint.cidade}, {selectedPoint.uf}
                      </span>
                    </div>
                    <CardTitle>{selectedPoint.nome}</CardTitle>
                    {selectedPoint.periodo ? (
                      <CardDescription>Período: {selectedPoint.periodo}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm text-slate-700">
                    <p className="leading-relaxed">{selectedPoint.descricao}</p>

                    {selectedPoint.imagem_url || selectedPoint.imagem_storage_key ? (
                      <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span>Registro Fotográfico</span>
                          {selectedPoint.imagem_protegida ? (
                            <Badge variant="warning">Download mediante autorização</Badge>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openProtectedPointImage(selectedPoint)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            {selectedPoint.imagem_protegida
                              ? "Visualizar (Modo Protegido)"
                              : "Ampliar Imagem"}
                          </Button>

                          {selectedPoint.imagem_protegida &&
                          !approvedPointSet.has(selectedPoint.id) ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setRequestTarget({
                                  targetType: "point_image",
                                  targetId: selectedPoint.id,
                                  targetTitle: `Imagem — ${selectedPoint.nome}`,
                                })
                              }
                            >
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                              Solicitar Download
                            </Button>
                          ) : (
                            <a
                              href={`/api/atlas/download/${selectedPoint.id}?type=point_image`}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Baixar
                            </a>
                          )}
                        </div>
                      </div>
                    ) : null}

                    {selectedPoint.fontes.length > 0 ? (
                      <div className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-800">Fontes: </span>
                        {selectedPoint.fontes.join(", ")}
                      </div>
                    ) : null}

                    {selectedPoint.documentos_relacionados.length > 0 ? (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-800">
                          Documentos de referência:
                        </p>
                        <ul className="list-disc pl-4 text-xs text-slate-600 space-y-0.5">
                          {selectedPoint.documentos_relacionados.map((d) => (
                            <li key={d}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {selectedPoint.links.length > 0 ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {selectedPoint.links.map((lnk) => (
                          <a
                            key={lnk.url}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-navy-800 hover:bg-slate-50"
                          >
                            {lnk.titulo}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </CardContent>
                </>
              ) : (
                <CardHeader>
                  <CardDescription>
                    Selecione um ponto no mapa para consultar informações detalhadas.
                  </CardDescription>
                </CardHeader>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      {/* ABA 2: GALERIA DE MÍDIA PROTEGIDA */}
      {tab === "galeria" ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPoints
            .filter((p) => p.imagem_url || p.imagem_storage_key || p.video_url)
            .map((p) => {
              const hasImage = Boolean(p.imagem_url || p.imagem_storage_key);
              const isAuthorized = !p.imagem_protegida || approvedPointSet.has(p.id);

              return (
                <Card key={p.id} className="overflow-hidden flex flex-col justify-between">
                  <div>
                    {hasImage ? (
                      p.imagem_protegida ? (
                        <div className="flex h-48 flex-col items-center justify-center bg-navy-950 text-center p-4 text-white">
                          <Lock className="mb-2 h-7 w-7 text-amber-300" aria-hidden="true" />
                          <p className="text-xs font-semibold">
                            Imagem Protegida Contra Captura
                          </p>
                          <p className="mt-1 text-[11px] text-slate-300">
                            Visualização em tela segura com marca d&apos;água
                          </p>
                        </div>
                      ) : (
                        <div className="h-48 w-full bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.imagem_url ?? ""}
                            alt={p.nome}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )
                    ) : p.video_url ? (
                      <iframe
                        src={p.video_url}
                        title={p.nome}
                        className="h-48 w-full border-0"
                        allowFullScreen
                      />
                    ) : null}

                    <CardHeader className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="navy">{p.categoria_label}</Badge>
                        {p.imagem_protegida ? (
                          <Badge variant="warning">Autorização exigida</Badge>
                        ) : null}
                      </div>
                      <CardTitle className="text-base">{p.nome}</CardTitle>
                      <CardDescription>
                        {p.cidade}, {p.uf}
                      </CardDescription>
                    </CardHeader>
                  </div>

                  {hasImage ? (
                    <CardContent className="px-4 pb-4 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openProtectedPointImage(p)}
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Visualizar
                      </Button>

                      {isAuthorized ? (
                        <a
                          href={`/api/atlas/download/${p.id}?type=point_image`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Baixar
                        </a>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setRequestTarget({
                              targetType: "point_image",
                              targetId: p.id,
                              targetTitle: `Imagem — ${p.nome}`,
                            })
                          }
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          Solicitar Autorização
                        </Button>
                      )}
                    </CardContent>
                  ) : null}
                </Card>
              );
            })}
        </div>
      ) : null}

      {/* ABA 3: DOCUMENTOS E FONTES COM CONTROLE DE AUTORIZAÇÃO */}
      {tab === "documentos" ? (
        <div className="space-y-3">
          {filteredDocs.map((doc) => {
            const hasInternalFile = Boolean(doc.storage_key);
            const isPdf = doc.mime_type === "application/pdf" || doc.original_filename?.endsWith(".pdf");
            const isImage = doc.mime_type?.startsWith("image/");
            const canDownloadDirectly =
              !doc.requires_authorization || approvedDocSet.has(doc.id);

            return (
              <Card key={doc.id}>
                <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="navy">
                        {ATLAS_DOC_TYPES[doc.tipo] ?? doc.tipo}
                      </Badge>
                      {doc.ano ? (
                        <span className="font-mono text-xs text-slate-500">{doc.ano}</span>
                      ) : null}
                      {doc.requires_authorization ? (
                        <Badge variant="warning" className="gap-1">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Download mediante autorização
                        </Badge>
                      ) : (
                        <Badge variant="success">Acesso aberto</Badge>
                      )}
                    </div>
                    <p className="font-serif text-base font-semibold text-navy-950">
                      {doc.titulo}
                    </p>
                    <p className="text-xs text-slate-600">{doc.descricao}</p>
                    {doc.autor ? (
                      <p className="text-[11px] text-slate-500">Autor / Fonte: {doc.autor}</p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasInternalFile && (isPdf || isImage) ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setViewerState({
                            title: doc.titulo,
                            mediaKind: isImage ? "image" : "pdf",
                            previewUrl: `/api/atlas/preview/${doc.id}?type=document`,
                            preventCapture: doc.prevent_capture,
                          })
                        }
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Visualizar (Protegido)
                      </Button>
                    ) : null}

                    {canDownloadDirectly ? (
                      hasInternalFile ? (
                        <a
                          href={`/api/atlas/download/${doc.id}?type=document`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Baixar
                        </a>
                      ) : doc.external_url ? (
                        <a
                          href={doc.external_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Acessar Fonte
                        </a>
                      ) : null
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setRequestTarget({
                            targetType: "document",
                            targetId: doc.id,
                            targetTitle: doc.titulo,
                          })
                        }
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        Solicitar Autorização
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* Visualizador Protegido Anti-Captura */}
      {viewerState ? (
        <ProtectedMediaViewer
          title={viewerState.title}
          mediaKind={viewerState.mediaKind}
          previewUrl={viewerState.previewUrl}
          watermarkLabel={viewerLabel}
          preventCapture={viewerState.preventCapture}
          onClose={() => setViewerState(null)}
        />
      ) : null}

      {/* Modal de Solicitação de Autorização */}
      {requestTarget ? (
        <DownloadRequestModal
          targetType={requestTarget.targetType}
          targetId={requestTarget.targetId}
          targetTitle={requestTarget.targetTitle}
          onClose={() => setRequestTarget(null)}
        />
      ) : null}
    </div>
  );
}
