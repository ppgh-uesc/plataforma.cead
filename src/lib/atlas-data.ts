import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./supabase/env";
import rawSeed from "../data/atlas-seed.json";
import type { AtlasDocument, AtlasPoint } from "@/types/database";

export const ATLAS_CATEGORIES: Record<string, { label: string; cor: string }> =
  rawSeed.categorias;

export const ATLAS_DOC_TYPES: Record<string, string> = {
  dossie: "Dossiê",
  legislacao: "Legislação",
  plano: "Plano de Salvaguarda",
  base_dados: "Base de Dados",
  livro: "Livro / Publicação",
  fonte_primaria: "Fonte Primária",
};

function getAnonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

export function getSeedAtlasPoints(): AtlasPoint[] {
  return rawSeed.pontos.map((p) => ({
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
    imagem_storage_key: null,
    imagem_protegida: false,
    video_url: p.video ?? null,
    links: p.links ?? [],
    documentos_relacionados: p.documentos ?? [],
    is_published: true,
  }));
}

export function getSeedAtlasDocuments(): AtlasDocument[] {
  return rawSeed.documentos_gerais.map((d, index) => ({
    id: `seed-doc-${index + 1}`,
    point_id: null,
    titulo: d.titulo,
    autor: d.autor,
    ano: d.ano,
    tipo: d.tipo,
    descricao: d.descricao,
    external_url: d.url,
    storage_provider: null,
    storage_key: null,
    original_filename: null,
    mime_type: null,
    size_bytes: null,
    requires_authorization: false,
    prevent_capture: true,
    is_published: true,
  }));
}

export async function getAtlasPoints(): Promise<AtlasPoint[]> {
  if (!isSupabaseConfigured()) return getSeedAtlasPoints();
  try {
    const supabase = getAnonClient();
    const { data, error } = await supabase
      .from("atlas_points")
      .select("*")
      .eq("is_published", true)
      .order("nome", { ascending: true });
    if (error || !data || data.length === 0) return getSeedAtlasPoints();
    return data as AtlasPoint[];
  } catch {
    return getSeedAtlasPoints();
  }
}

export async function getAtlasDocuments(): Promise<AtlasDocument[]> {
  if (!isSupabaseConfigured()) return getSeedAtlasDocuments();
  try {
    const supabase = getAnonClient();
    const { data, error } = await supabase
      .from("atlas_documents")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false });
    if (error || !data || data.length === 0) return getSeedAtlasDocuments();
    return data as AtlasDocument[];
  } catch {
    return getSeedAtlasDocuments();
  }
}
