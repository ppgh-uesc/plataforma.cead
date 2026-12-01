-- ============================================================================
-- 0007_atlas_memorial_afro.sql
-- Integração do Atlas Memória Afro-Brasileira ao CEAD + Controle de Download
-- ============================================================================

-- 1. Pontos geolocalizados do Atlas (atlas_points)
CREATE TABLE IF NOT EXISTS public.atlas_points (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  categoria_label TEXT NOT NULL,
  cor TEXT NOT NULL DEFAULT '#1E4D8C',
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  cidade TEXT NOT NULL,
  uf TEXT NOT NULL,
  periodo TEXT NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  fontes JSONB NOT NULL DEFAULT '[]'::jsonb,
  imagem_url TEXT,
  imagem_storage_key TEXT,
  imagem_protegida BOOLEAN NOT NULL DEFAULT false,
  video_url TEXT,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  documentos_relacionados JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_atlas_points_categoria_uf
  ON public.atlas_points(categoria, uf)
  WHERE is_published = true;

-- 2. Documentos e fontes do Atlas (atlas_documents)
CREATE TABLE IF NOT EXISTS public.atlas_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  point_id TEXT REFERENCES public.atlas_points(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  autor TEXT NOT NULL DEFAULT '',
  ano TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'dossie',
  descricao TEXT NOT NULL DEFAULT '',
  external_url TEXT,
  storage_provider TEXT CHECK (storage_provider IN ('local', 'supabase', 's3')),
  storage_key TEXT,
  original_filename TEXT,
  mime_type TEXT,
  size_bytes BIGINT,
  requires_authorization BOOLEAN NOT NULL DEFAULT false,
  prevent_capture BOOLEAN NOT NULL DEFAULT true,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Solicitações de autorização de download (atlas_download_requests)
CREATE TABLE IF NOT EXISTS public.atlas_download_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('document', 'point_image')),
  document_id UUID REFERENCES public.atlas_documents(id) ON DELETE CASCADE,
  point_id TEXT REFERENCES public.atlas_points(id) ON DELETE CASCADE,
  requester_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  requester_name TEXT NOT NULL,
  requester_email TEXT NOT NULL,
  requester_institution TEXT NOT NULL DEFAULT '',
  justification TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  authorization_token UUID NOT NULL DEFAULT gen_random_uuid(),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  download_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (document_id IS NOT NULL OR point_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_atlas_download_requests_status
  ON public.atlas_download_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_atlas_download_requests_token
  ON public.atlas_download_requests(authorization_token);

-- Triggers updated_at
DROP TRIGGER IF EXISTS trg_atlas_points_updated_at ON public.atlas_points;
CREATE TRIGGER trg_atlas_points_updated_at
  BEFORE UPDATE ON public.atlas_points
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_atlas_documents_updated_at ON public.atlas_documents;
CREATE TRIGGER trg_atlas_documents_updated_at
  BEFORE UPDATE ON public.atlas_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.atlas_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atlas_download_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "atlas_points_public_read" ON public.atlas_points;
CREATE POLICY "atlas_points_public_read" ON public.atlas_points
  FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "atlas_points_admin_all" ON public.atlas_points;
CREATE POLICY "atlas_points_admin_all" ON public.atlas_points
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "atlas_documents_public_read" ON public.atlas_documents;
CREATE POLICY "atlas_documents_public_read" ON public.atlas_documents
  FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());

DROP POLICY IF EXISTS "atlas_documents_admin_all" ON public.atlas_documents;
CREATE POLICY "atlas_documents_admin_all" ON public.atlas_documents
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "atlas_requests_insert_public" ON public.atlas_download_requests;
CREATE POLICY "atlas_requests_insert_public" ON public.atlas_download_requests
  FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "atlas_requests_read_own_or_admin" ON public.atlas_download_requests;
CREATE POLICY "atlas_requests_read_own_or_admin" ON public.atlas_download_requests
  FOR SELECT TO authenticated
  USING (requester_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "atlas_requests_admin_update" ON public.atlas_download_requests;
CREATE POLICY "atlas_requests_admin_update" ON public.atlas_download_requests
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Permissões PostgREST
GRANT SELECT ON public.atlas_points, public.atlas_documents TO anon, authenticated;
GRANT INSERT ON public.atlas_download_requests TO anon, authenticated;
GRANT ALL ON public.atlas_points, public.atlas_documents, public.atlas_download_requests TO authenticated, service_role;
