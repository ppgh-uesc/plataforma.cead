-- ============================================================================
-- 0005_documents_storage.sql
-- Repositório documental, pastas/categorias, permissões e monitoramento de cota
-- ============================================================================

-- 1. Pastas / Categorias documentais (document_categories)
CREATE TABLE IF NOT EXISTS public.document_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  parent_id UUID REFERENCES public.document_categories(id) ON DELETE SET NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_document_categories_slug_scope
  ON public.document_categories (slug, COALESCE(group_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- 2. Metadados dos documentos (documents — nunca armazenar binários no Postgres)
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id UUID REFERENCES public.document_categories(id) ON DELETE SET NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  access_scope TEXT NOT NULL DEFAULT 'all_members' CHECK (access_scope IN ('all_members', 'group_only', 'restricted')),
  storage_provider TEXT NOT NULL CHECK (storage_provider IN ('local', 'supabase', 's3')),
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  extension TEXT NOT NULL CHECK (extension IN ('pdf', 'jpg', 'jpeg', 'png', 'docx', 'xlsx', 'pptx')),
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  checksum_sha256 TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  forum_topic_id UUID REFERENCES public.forum_topics(id) ON DELETE SET NULL,
  forum_post_id UUID REFERENCES public.forum_posts(id) ON DELETE SET NULL,
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('portuguese', COALESCE(title, '')), 'A') ||
    setweight(to_tsvector('portuguese', COALESCE(description, '')), 'B') ||
    setweight(to_tsvector('portuguese', COALESCE(original_filename, '')), 'C')
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_documents_active_created
  ON public.documents(created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_group_scope
  ON public.documents(group_id, access_scope)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_search ON public.documents USING GIN (search_vector);

-- 3. Permissões granulares por documento (document_permissions)
CREATE TABLE IF NOT EXISTS public.document_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  role_id UUID REFERENCES public.roles(id) ON DELETE CASCADE,
  can_view BOOLEAN NOT NULL DEFAULT true,
  can_edit BOOLEAN NOT NULL DEFAULT false,
  can_delete BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (user_id IS NOT NULL OR group_id IS NOT NULL OR role_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_document_permissions_doc ON public.document_permissions(document_id);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Função RPC para monitorar consumo atual de armazenamento
CREATE OR REPLACE FUNCTION public.get_storage_usage_bytes()
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(size_bytes), 0)::BIGINT
  FROM public.documents
  WHERE deleted_at IS NULL;
$$;
