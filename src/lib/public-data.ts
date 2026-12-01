import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "./supabase/env";
import { CEAD_DEFAULTS } from "./utils";
import type {
  GalleryItem,
  NewsItem,
  Publication,
  ResearchLine,
  ResearchProject,
  Researcher,
  SiteSettings,
} from "@/types/database";

function createPublicAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getSiteSettings(): Promise<SiteSettings> {
  const fallback: SiteSettings = { id: 1, ...CEAD_DEFAULTS };
  if (!isSupabaseConfigured()) return fallback;

  try {
    const supabase = createPublicAnonClient();
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) return fallback;
    return data as SiteSettings;
  } catch {
    return fallback;
  }
}

export async function getResearchLines(): Promise<ResearchLine[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("research_lines")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    return (data as ResearchLine[]) ?? [];
  } catch {
    return [];
  }
}

export async function getResearchers(): Promise<Researcher[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("researchers")
      .select("*")
      .eq("is_published", true)
      .order("display_order", { ascending: true });
    return (data as Researcher[]) ?? [];
  } catch {
    return [];
  }
}

export async function getResearchProjects(limit = 50): Promise<ResearchProject[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("research_projects")
      .select("*")
      .eq("is_published", true)
      .order("is_featured", { ascending: false })
      .order("start_year", { ascending: false })
      .limit(limit);
    return (data as ResearchProject[]) ?? [];
  } catch {
    return [];
  }
}

export async function getPublications(limit = 50): Promise<Publication[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("publications")
      .select("*")
      .eq("is_published", true)
      .order("year", { ascending: false })
      .limit(limit);
    return (data as Publication[]) ?? [];
  } catch {
    return [];
  }
}

export async function getNewsItems(limit = 24): Promise<NewsItem[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("news")
      .select("*")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(limit);
    return (data as NewsItem[]) ?? [];
  } catch {
    return [];
  }
}

export async function getNewsBySlug(slug: string): Promise<NewsItem | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("news")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();
    return (data as NewsItem) ?? null;
  } catch {
    return null;
  }
}

export async function getGalleryItems(limit = 40): Promise<GalleryItem[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = createPublicAnonClient();
    const { data } = await supabase
      .from("gallery_items")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(limit);
    return (data as GalleryItem[]) ?? [];
  } catch {
    return [];
  }
}
