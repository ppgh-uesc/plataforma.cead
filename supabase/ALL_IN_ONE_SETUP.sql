-- ============================================================================
-- 0001_roles_profiles.sql
-- Identidade, papéis, permissões, perfis de pesquisadores e auditoria
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- 1. Papéis (roles)
CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug IN ('administrador', 'moderador', 'usuario')),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Permissões granulares (permissions)
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Relação N:N papel <-> permissão
CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 4. Perfis de usuários (profiles)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  avatar_path TEXT,
  institution TEXT NOT NULL DEFAULT '',
  academic_degree TEXT NOT NULL DEFAULT '',
  research_area TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  lattes_url TEXT,
  orcid TEXT,
  role_id UUID NOT NULL REFERENCES public.roles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);
CREATE INDEX IF NOT EXISTS idx_profiles_role_id ON public.profiles(role_id);
CREATE INDEX IF NOT EXISTS idx_profiles_full_name_trgm ON public.profiles USING GIN (full_name gin_trgm_ops);

-- 5. Registro de atividades administrativas e eventos críticos (audit_logs)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- Trigger de updated_at genérica
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Trigger automática ao criar usuário no Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_default_role_id UUID;
  v_full_name TEXT;
BEGIN
  SELECT id INTO v_default_role_id FROM public.roles WHERE slug = 'usuario' LIMIT 1;

  IF v_default_role_id IS NULL THEN
    INSERT INTO public.roles (slug, name, description)
    VALUES ('usuario', 'Usuário', 'Pesquisador ou colaborador aprovado')
    ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO v_default_role_id;
  END IF;

  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(COALESCE(NEW.email, 'Pesquisador'), '@', 1)
  );

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    institution,
    academic_degree,
    research_area,
    role_id,
    status
  ) VALUES (
    NEW.id,
    v_full_name,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'institution', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'academic_degree', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'research_area', ''),
    v_default_role_id,
    'pending'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();


-- ============================================================================
-- 0002_public_cms.sql
-- Tabelas do Portal Institucional Público do CEAD
-- ============================================================================

-- 1. Configurações institucionais editáveis pelo painel
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  institution_name TEXT NOT NULL DEFAULT 'CEAD — Centro de Estudos do Atlântico e das Diásporas Africanas',
  short_name TEXT NOT NULL DEFAULT 'CEAD',
  tagline TEXT NOT NULL DEFAULT 'Pesquisa interdisciplinar, história atlântica, humanidades digitais e acervos compartilhados.',
  about_summary TEXT NOT NULL DEFAULT '',
  history_text TEXT NOT NULL DEFAULT '',
  objectives_text TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT 'contato@cead.academico.br',
  contact_phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Linhas e núcleos de pesquisa
CREATE TABLE IF NOT EXISTS public.research_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  coordinator_name TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Pesquisadores e colaboradores exibidos no portal público (researchers)
CREATE TABLE IF NOT EXISTS public.researchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'pesquisador' CHECK (category IN ('coordenacao', 'pesquisador', 'colaborador', 'discente')),
  institution TEXT NOT NULL DEFAULT '',
  academic_degree TEXT NOT NULL DEFAULT '',
  research_line_id UUID REFERENCES public.research_lines(id) ON DELETE SET NULL,
  research_area TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  lattes_url TEXT,
  orcid TEXT,
  photo_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_researchers_published ON public.researchers(is_published, display_order);

-- 4. Projetos de pesquisa (research_projects)
CREATE TABLE IF NOT EXISTS public.research_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  research_line_id UUID REFERENCES public.research_lines(id) ON DELETE SET NULL,
  coordinator_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('em_andamento', 'concluido', 'planejado')),
  start_year INTEGER NOT NULL,
  end_year INTEGER,
  funding_agency TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_research_projects_published ON public.research_projects(is_published, start_year DESC);

-- 5. Produção científica e publicações
CREATE TABLE IF NOT EXISTS public.publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  authors TEXT NOT NULL,
  publication_type TEXT NOT NULL DEFAULT 'artigo' CHECK (publication_type IN ('artigo', 'livro', 'capitulo', 'tese', 'anais', 'dossie')),
  venue TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL,
  doi TEXT,
  external_url TEXT,
  abstract TEXT NOT NULL DEFAULT '',
  research_line_id UUID REFERENCES public.research_lines(id) ON DELETE SET NULL,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_publications_published_year ON public.publications(is_published, year DESC);

-- 6. Notícias e eventos (news)
CREATE TABLE IF NOT EXISTS public.news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'noticia' CHECK (kind IN ('noticia', 'evento', 'chamada')),
  event_date TIMESTAMPTZ,
  event_location TEXT,
  cover_image_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_news_published ON public.news(is_published, published_at DESC);

-- 7. Galeria de fotografias
CREATE TABLE IF NOT EXISTS public.gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  album TEXT NOT NULL DEFAULT 'Geral',
  image_url TEXT NOT NULL,
  taken_at DATE,
  is_published BOOLEAN NOT NULL DEFAULT true,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Mensagens do formulário de contato institucional
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_research_lines_updated_at ON public.research_lines;
CREATE TRIGGER trg_research_lines_updated_at BEFORE UPDATE ON public.research_lines FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_researchers_updated_at ON public.researchers;
CREATE TRIGGER trg_researchers_updated_at BEFORE UPDATE ON public.researchers FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_research_projects_updated_at ON public.research_projects;
CREATE TRIGGER trg_research_projects_updated_at BEFORE UPDATE ON public.research_projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_publications_updated_at ON public.publications;
CREATE TRIGGER trg_publications_updated_at BEFORE UPDATE ON public.publications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_news_updated_at ON public.news;
CREATE TRIGGER trg_news_updated_at BEFORE UPDATE ON public.news FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


-- ============================================================================
-- 0003_groups_forum.sql
-- Grupos de pesquisa e Fórum de discussão (geral e por grupo)
-- ============================================================================

-- 1. Grupos de pesquisa (groups)
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  research_line_id UUID REFERENCES public.research_lines(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Integrantes e administradores de grupos (group_members)
CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_role TEXT NOT NULL DEFAULT 'member' CHECK (group_role IN ('admin', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON public.group_members(group_id);

-- 3. Categorias do fórum (forum_categories)
-- group_id = NULL -> fórum geral da plataforma
-- group_id != NULL -> fórum específico de um grupo de pesquisa
CREATE TABLE IF NOT EXISTS public.forum_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_forum_categories_slug_scope
  ON public.forum_categories (slug, COALESCE(group_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- 4. Tópicos do fórum (forum_topics)
CREATE TABLE IF NOT EXISTS public.forum_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.forum_categories(id) ON DELETE CASCADE,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  reply_count INTEGER NOT NULL DEFAULT 0,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('portuguese', COALESCE(title, '')), 'A') ||
    setweight(to_tsvector('portuguese', COALESCE(content, '')), 'B')
  ) STORED,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_forum_topics_category_activity
  ON public.forum_topics(category_id, is_pinned DESC, last_activity_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_forum_topics_group_activity
  ON public.forum_topics(group_id, last_activity_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_forum_topics_search ON public.forum_topics USING GIN (search_vector);

-- 5. Respostas e comentários (forum_posts)
CREATE TABLE IF NOT EXISTS public.forum_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.forum_topics(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  parent_post_id UUID REFERENCES public.forum_posts(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  is_edited BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_forum_posts_topic_created
  ON public.forum_posts(topic_id, created_at ASC)
  WHERE deleted_at IS NULL;

-- Triggers de manutenção de contadores e atividade
DROP TRIGGER IF EXISTS trg_groups_updated_at ON public.groups;
CREATE TRIGGER trg_groups_updated_at BEFORE UPDATE ON public.groups FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_forum_topics_updated_at ON public.forum_topics;
CREATE TRIGGER trg_forum_topics_updated_at BEFORE UPDATE ON public.forum_topics FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS trg_forum_posts_updated_at ON public.forum_posts;
CREATE TRIGGER trg_forum_posts_updated_at BEFORE UPDATE ON public.forum_posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.sync_forum_topic_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topic_id UUID;
BEGIN
  v_topic_id := COALESCE(NEW.topic_id, OLD.topic_id);

  UPDATE public.forum_topics
  SET
    reply_count = (
      SELECT COUNT(*) FROM public.forum_posts
      WHERE topic_id = v_topic_id AND deleted_at IS NULL
    ),
    last_activity_at = COALESCE(
      (SELECT MAX(created_at) FROM public.forum_posts WHERE topic_id = v_topic_id AND deleted_at IS NULL),
      created_at
    )
  WHERE id = v_topic_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_forum_posts_stats ON public.forum_posts;
CREATE TRIGGER trg_forum_posts_stats
  AFTER INSERT OR UPDATE OF deleted_at OR DELETE ON public.forum_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_forum_topic_stats();


-- ============================================================================
-- 0004_messages_notifications.sql
-- Mensagens privadas em tempo real e notificações internas
-- ============================================================================

-- 1. Conversas individuais (conversations)
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON public.conversations(last_message_at DESC);

-- 2. Participantes da conversa (conversation_members)
CREATE TABLE IF NOT EXISTS public.conversation_members (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT '1970-01-01T00:00:00Z',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_conversation_members_user ON public.conversation_members(user_id);

-- 3. Mensagens (messages)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  body TEXT NOT NULL CHECK (char_length(TRIM(body)) > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages(conversation_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- 4. Notificações internas (notifications)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('forum_reply', 'direct_message', 'group_invite', 'account_status', 'document_shared', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '/dashboard',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, is_read, created_at DESC);

-- Trigger ao enviar mensagem privada: atualiza timestamp e notifica destinatário
CREATE OR REPLACE FUNCTION public.handle_new_direct_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sender_name TEXT;
  v_member RECORD;
BEGIN
  UPDATE public.conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;

  UPDATE public.conversation_members
  SET last_read_at = NEW.created_at
  WHERE conversation_id = NEW.conversation_id AND user_id = NEW.sender_id;

  SELECT full_name INTO v_sender_name FROM public.profiles WHERE id = NEW.sender_id;

  FOR v_member IN
    SELECT user_id FROM public.conversation_members
    WHERE conversation_id = NEW.conversation_id AND user_id <> NEW.sender_id
  LOOP
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (
      v_member.user_id,
      'direct_message',
      'Nova mensagem de ' || COALESCE(v_sender_name, 'Pesquisador'),
      LEFT(NEW.body, 120),
      '/mensagens?conversa=' || NEW.conversation_id::text
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_on_new_direct_message ON public.messages;
CREATE TRIGGER trg_on_new_direct_message
  AFTER INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_direct_message();

-- Trigger ao responder tópico no fórum: notifica o autor do tópico
CREATE OR REPLACE FUNCTION public.handle_new_forum_reply()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_topic RECORD;
  v_author_name TEXT;
BEGIN
  SELECT id, title, author_id INTO v_topic FROM public.forum_topics WHERE id = NEW.topic_id;
  IF v_topic.author_id IS NOT NULL AND v_topic.author_id <> NEW.author_id THEN
    SELECT full_name INTO v_author_name FROM public.profiles WHERE id = NEW.author_id;
    INSERT INTO public.notifications (user_id, type, title, body, link)
    VALUES (
      v_topic.author_id,
      'forum_reply',
      COALESCE(v_author_name, 'Um pesquisador') || ' respondeu ao seu tópico',
      LEFT(v_topic.title, 120),
      '/forum/topico/' || v_topic.id::text
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_on_new_forum_reply ON public.forum_posts;
CREATE TRIGGER trg_on_new_forum_reply
  AFTER INSERT ON public.forum_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_forum_reply();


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


-- ============================================================================
-- 0006_rls_policies_indexes.sql
-- Funções de autorização, prevenção de auto-escalação e políticas RLS
-- ============================================================================

-- 1. Funções auxiliares SECURITY DEFINER (evitam recursão infinita em RLS)
CREATE OR REPLACE FUNCTION public.is_approved_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.slug
  FROM public.profiles p
  JOIN public.roles r ON r.id = p.role_id
  WHERE p.id = auth.uid() AND p.status = 'approved'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() = 'administrador';
$$;

CREATE OR REPLACE FUNCTION public.is_moderator_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('administrador', 'moderador');
$$;

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = p_group_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin() OR EXISTS (
    SELECT 1 FROM public.group_members
    WHERE group_id = p_group_id AND user_id = auth.uid() AND group_role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conversation_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = p_conversation_id AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_document(p_document_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.documents d
    JOIN public.profiles p ON p.id = auth.uid()
    WHERE d.id = p_document_id
      AND d.deleted_at IS NULL
      AND p.status = 'approved'
      AND (
        public.is_admin()
        OR d.uploaded_by = auth.uid()
        OR d.access_scope = 'all_members'
        OR (d.access_scope = 'group_only' AND d.group_id IS NOT NULL AND public.is_group_member(d.group_id))
        OR EXISTS (
          SELECT 1 FROM public.document_permissions dp
          WHERE dp.document_id = d.id
            AND dp.can_view = true
            AND (
              dp.user_id = auth.uid()
              OR dp.role_id = p.role_id
              OR (dp.group_id IS NOT NULL AND public.is_group_member(dp.group_id))
            )
        )
      )
  );
$$;

-- Impede que usuários comuns alterem seu próprio role_id ou status via UPDATE direto
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role_id IS DISTINCT FROM OLD.role_id OR NEW.status IS DISTINCT FROM OLD.status) THEN
    IF NOT public.is_admin() AND current_setting('role', true) <> 'service_role' THEN
      RAISE EXCEPTION 'Somente administradores podem alterar papel ou status da conta.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- RPC atômica para iniciar ou recuperar conversa 1:1 entre dois usuários aprovados
CREATE OR REPLACE FUNCTION public.get_or_create_direct_conversation(p_other_user_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me UUID := auth.uid();
  v_conv_id UUID;
BEGIN
  IF v_me IS NULL OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Usuário não autorizado.';
  END IF;
  IF p_other_user_id = v_me THEN
    RAISE EXCEPTION 'Não é possível iniciar conversa consigo mesmo.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_other_user_id AND status = 'approved') THEN
    RAISE EXCEPTION 'Destinatário inválido ou não aprovado.';
  END IF;

  SELECT cm1.conversation_id INTO v_conv_id
  FROM public.conversation_members cm1
  JOIN public.conversation_members cm2 ON cm1.conversation_id = cm2.conversation_id
  WHERE cm1.user_id = v_me
    AND cm2.user_id = p_other_user_id
    AND (SELECT COUNT(*) FROM public.conversation_members cm3 WHERE cm3.conversation_id = cm1.conversation_id) = 2
  LIMIT 1;

  IF v_conv_id IS NULL THEN
    INSERT INTO public.conversations (created_by) VALUES (v_me) RETURNING id INTO v_conv_id;
    INSERT INTO public.conversation_members (conversation_id, user_id)
    VALUES (v_conv_id, v_me), (v_conv_id, p_other_user_id);
  END IF;

  RETURN v_conv_id;
END;
$$;

-- ============================================================================
-- 2. Ativar RLS em todas as tabelas
-- ============================================================================
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.researchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_permissions ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. Políticas RLS por domínio
-- ============================================================================

-- Roles & Permissions
DROP POLICY IF EXISTS "roles_select_auth" ON public.roles;
CREATE POLICY "roles_select_auth" ON public.roles FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "permissions_select_auth" ON public.permissions;
CREATE POLICY "permissions_select_auth" ON public.permissions FOR SELECT TO authenticated USING (public.is_approved_user());
DROP POLICY IF EXISTS "role_permissions_select_auth" ON public.role_permissions;
CREATE POLICY "role_permissions_select_auth" ON public.role_permissions FOR SELECT TO authenticated USING (public.is_approved_user());

-- Profiles
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin() OR (public.is_approved_user() AND status = 'approved'));
DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- Audit Logs
DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "audit_logs_insert_approved" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_approved" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (public.is_approved_user());

-- Portal Público (leitura aberta para itens publicados; gestão para administradores)
DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read" ON public.site_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "site_settings_admin_all" ON public.site_settings;
CREATE POLICY "site_settings_admin_all" ON public.site_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "research_lines_public_read" ON public.research_lines;
CREATE POLICY "research_lines_public_read" ON public.research_lines FOR SELECT TO anon, authenticated USING (is_active = true OR public.is_admin());
DROP POLICY IF EXISTS "research_lines_admin_all" ON public.research_lines;
CREATE POLICY "research_lines_admin_all" ON public.research_lines FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "researchers_public_read" ON public.researchers;
CREATE POLICY "researchers_public_read" ON public.researchers FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "researchers_admin_all" ON public.researchers;
CREATE POLICY "researchers_admin_all" ON public.researchers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "research_projects_public_read" ON public.research_projects;
CREATE POLICY "research_projects_public_read" ON public.research_projects FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "research_projects_admin_all" ON public.research_projects;
CREATE POLICY "research_projects_admin_all" ON public.research_projects FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "publications_public_read" ON public.publications;
CREATE POLICY "publications_public_read" ON public.publications FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "publications_admin_all" ON public.publications;
CREATE POLICY "publications_admin_all" ON public.publications FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "news_public_read" ON public.news;
CREATE POLICY "news_public_read" ON public.news FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "news_admin_all" ON public.news;
CREATE POLICY "news_admin_all" ON public.news FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "gallery_public_read" ON public.gallery_items;
CREATE POLICY "gallery_public_read" ON public.gallery_items FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "gallery_admin_all" ON public.gallery_items;
CREATE POLICY "gallery_admin_all" ON public.gallery_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "contact_messages_public_insert" ON public.contact_messages;
CREATE POLICY "contact_messages_public_insert" ON public.contact_messages FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "contact_messages_admin_read_update" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_read_update" ON public.contact_messages FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "contact_messages_admin_update" ON public.contact_messages;
CREATE POLICY "contact_messages_admin_update" ON public.contact_messages FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Grupos de Pesquisa
DROP POLICY IF EXISTS "groups_select_approved" ON public.groups;
CREATE POLICY "groups_select_approved" ON public.groups FOR SELECT TO authenticated
  USING (public.is_approved_user() AND (is_active = true OR public.is_admin()));
DROP POLICY IF EXISTS "groups_insert_moderator_admin" ON public.groups;
CREATE POLICY "groups_insert_moderator_admin" ON public.groups FOR INSERT TO authenticated
  WITH CHECK (public.is_approved_user());
DROP POLICY IF EXISTS "groups_update_group_admin" ON public.groups;
CREATE POLICY "groups_update_group_admin" ON public.groups FOR UPDATE TO authenticated
  USING (public.is_group_admin(id)) WITH CHECK (public.is_group_admin(id));
DROP POLICY IF EXISTS "groups_delete_admin" ON public.groups;
CREATE POLICY "groups_delete_admin" ON public.groups FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "group_members_select_approved" ON public.group_members;
CREATE POLICY "group_members_select_approved" ON public.group_members FOR SELECT TO authenticated
  USING (public.is_approved_user());
DROP POLICY IF EXISTS "group_members_manage_group_admin" ON public.group_members;
CREATE POLICY "group_members_manage_group_admin" ON public.group_members FOR ALL TO authenticated
  USING (public.is_group_admin(group_id)) WITH CHECK (public.is_group_admin(group_id));

-- Fórum
DROP POLICY IF EXISTS "forum_categories_select" ON public.forum_categories;
CREATE POLICY "forum_categories_select" ON public.forum_categories FOR SELECT TO authenticated
  USING (public.is_approved_user() AND (group_id IS NULL OR public.is_group_member(group_id) OR public.is_admin()));
DROP POLICY IF EXISTS "forum_categories_manage" ON public.forum_categories;
CREATE POLICY "forum_categories_manage" ON public.forum_categories FOR ALL TO authenticated
  USING (public.is_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)))
  WITH CHECK (public.is_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)));

DROP POLICY IF EXISTS "forum_topics_select" ON public.forum_topics;
CREATE POLICY "forum_topics_select" ON public.forum_topics FOR SELECT TO authenticated
  USING (
    public.is_approved_user()
    AND deleted_at IS NULL
    AND (group_id IS NULL OR public.is_group_member(group_id) OR public.is_admin())
  );
DROP POLICY IF EXISTS "forum_topics_insert" ON public.forum_topics;
CREATE POLICY "forum_topics_insert" ON public.forum_topics FOR INSERT TO authenticated
  WITH CHECK (
    public.is_approved_user()
    AND author_id = auth.uid()
    AND (group_id IS NULL OR public.is_group_member(group_id) OR public.is_admin())
  );
DROP POLICY IF EXISTS "forum_topics_update" ON public.forum_topics;
CREATE POLICY "forum_topics_update" ON public.forum_topics FOR UPDATE TO authenticated
  USING (
    public.is_approved_user()
    AND (author_id = auth.uid() OR public.is_moderator_or_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)))
  )
  WITH CHECK (
    public.is_approved_user()
    AND (author_id = auth.uid() OR public.is_moderator_or_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)))
  );

DROP POLICY IF EXISTS "forum_posts_select" ON public.forum_posts;
CREATE POLICY "forum_posts_select" ON public.forum_posts FOR SELECT TO authenticated
  USING (
    public.is_approved_user()
    AND deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.forum_topics t
      WHERE t.id = topic_id AND t.deleted_at IS NULL
        AND (t.group_id IS NULL OR public.is_group_member(t.group_id) OR public.is_admin())
    )
  );
DROP POLICY IF EXISTS "forum_posts_insert" ON public.forum_posts;
CREATE POLICY "forum_posts_insert" ON public.forum_posts FOR INSERT TO authenticated
  WITH CHECK (
    public.is_approved_user()
    AND author_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.forum_topics t
      WHERE t.id = topic_id AND t.deleted_at IS NULL AND t.is_locked = false
        AND (t.group_id IS NULL OR public.is_group_member(t.group_id) OR public.is_admin())
    )
  );
DROP POLICY IF EXISTS "forum_posts_update" ON public.forum_posts;
CREATE POLICY "forum_posts_update" ON public.forum_posts FOR UPDATE TO authenticated
  USING (
    public.is_approved_user()
    AND (
      author_id = auth.uid()
      OR public.is_moderator_or_admin()
      OR EXISTS (SELECT 1 FROM public.forum_topics t WHERE t.id = topic_id AND t.group_id IS NOT NULL AND public.is_group_admin(t.group_id))
    )
  );

-- Mensagens Privadas & Notificações
DROP POLICY IF EXISTS "conversations_select_member" ON public.conversations;
CREATE POLICY "conversations_select_member" ON public.conversations FOR SELECT TO authenticated
  USING (public.is_approved_user() AND public.is_conversation_member(id));
DROP POLICY IF EXISTS "conversation_members_select" ON public.conversation_members;
CREATE POLICY "conversation_members_select" ON public.conversation_members FOR SELECT TO authenticated
  USING (public.is_approved_user() AND public.is_conversation_member(conversation_id));
DROP POLICY IF EXISTS "conversation_members_update_own" ON public.conversation_members;
CREATE POLICY "conversation_members_update_own" ON public.conversation_members FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_approved_user())
  WITH CHECK (user_id = auth.uid() AND public.is_approved_user());

DROP POLICY IF EXISTS "messages_select_member" ON public.messages;
CREATE POLICY "messages_select_member" ON public.messages FOR SELECT TO authenticated
  USING (public.is_approved_user() AND deleted_at IS NULL AND public.is_conversation_member(conversation_id));
DROP POLICY IF EXISTS "messages_insert_member" ON public.messages;
CREATE POLICY "messages_insert_member" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (public.is_approved_user() AND sender_id = auth.uid() AND public.is_conversation_member(conversation_id));

DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own" ON public.notifications FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Documentos e Categorias Documentais
DROP POLICY IF EXISTS "doc_categories_select" ON public.document_categories;
CREATE POLICY "doc_categories_select" ON public.document_categories FOR SELECT TO authenticated
  USING (public.is_approved_user() AND (group_id IS NULL OR public.is_group_member(group_id) OR public.is_admin()));
DROP POLICY IF EXISTS "doc_categories_manage" ON public.document_categories;
CREATE POLICY "doc_categories_manage" ON public.document_categories FOR ALL TO authenticated
  USING (public.is_moderator_or_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)))
  WITH CHECK (public.is_moderator_or_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)));

DROP POLICY IF EXISTS "documents_select" ON public.documents;
CREATE POLICY "documents_select" ON public.documents FOR SELECT TO authenticated
  USING (public.can_access_document(id));
DROP POLICY IF EXISTS "documents_insert" ON public.documents;
CREATE POLICY "documents_insert" ON public.documents FOR INSERT TO authenticated
  WITH CHECK (
    public.is_approved_user()
    AND uploaded_by = auth.uid()
    AND (group_id IS NULL OR public.is_group_member(group_id) OR public.is_admin())
  );
DROP POLICY IF EXISTS "documents_update" ON public.documents;
CREATE POLICY "documents_update" ON public.documents FOR UPDATE TO authenticated
  USING (
    public.is_approved_user()
    AND (uploaded_by = auth.uid() OR public.is_moderator_or_admin() OR (group_id IS NOT NULL AND public.is_group_admin(group_id)))
  );

DROP POLICY IF EXISTS "document_permissions_select" ON public.document_permissions;
CREATE POLICY "document_permissions_select" ON public.document_permissions FOR SELECT TO authenticated
  USING (public.can_access_document(document_id));
DROP POLICY IF EXISTS "document_permissions_manage" ON public.document_permissions;
CREATE POLICY "document_permissions_manage" ON public.document_permissions FOR ALL TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND d.uploaded_by = auth.uid())
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND d.uploaded_by = auth.uid())
  );

-- ============================================================================
-- 4. Permissões de schema/tabela para PostgREST (RLS continua aplicando as regras)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT SELECT ON public.site_settings, public.research_lines, public.researchers, public.research_projects, public.publications, public.news, public.gallery_items TO anon;
GRANT INSERT ON public.contact_messages TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;


-- ============================================================================
-- seed.sql — Dados iniciais essenciais do CEAD
-- Seguro para executar múltiplas vezes (idempotente)
-- ============================================================================

-- 1. Papéis base
INSERT INTO public.roles (slug, name, description) VALUES
  ('administrador', 'Administrador', 'Controle total da plataforma, aprovação de usuários, CMS e auditoria'),
  ('moderador', 'Moderador', 'Moderação do fórum, organização documental e gestão dos grupos autorizados'),
  ('usuario', 'Usuário', 'Pesquisador aprovado com acesso ao fórum, mensagens, grupos e repositório')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description;

-- 2. Permissões granulares
INSERT INTO public.permissions (code, module, description) VALUES
  ('users.approve', 'admin', 'Aprovar, rejeitar e suspender cadastros'),
  ('users.manage_roles', 'admin', 'Atribuir papéis a usuários'),
  ('cms.manage', 'cms', 'Publicar e editar conteúdo do portal institucional'),
  ('forum.moderate', 'forum', 'Fixar, trancar, editar e remover tópicos e respostas'),
  ('documents.manage_all', 'documents', 'Gerenciar qualquer documento do repositório'),
  ('groups.manage_all', 'groups', 'Criar, editar e administrar qualquer grupo de pesquisa'),
  ('audit.view', 'admin', 'Visualizar registro de auditoria e exportar dados')
ON CONFLICT (code) DO NOTHING;

-- 2.1 Vínculo de permissões aos papéis
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.slug = 'administrador'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN ('forum.moderate', 'documents.manage_all', 'groups.manage_all')
WHERE r.slug = 'moderador'
ON CONFLICT DO NOTHING;

-- 3. Configurações iniciais do portal público do CEAD
INSERT INTO public.site_settings (
  id,
  institution_name,
  short_name,
  tagline,
  about_summary,
  history_text,
  objectives_text,
  contact_email,
  address
) VALUES (
  1,
  'CEAD — Centro de Estudos do Atlântico e das Diásporas Africanas',
  'CEAD',
  'Investigação interdisciplinar sobre circuitos atlânticos, diásporas africanas, acervos documentais e humanidades digitais.',
  'O Centro de Estudos do Atlântico e das Diásporas Africanas (CEAD) reúne pesquisadoras e pesquisadores dedicados ao estudo histórico, cultural, social e digital das conexões transatlânticas e das experiências diaspóricas.',
  'Fundado a partir da articulação entre núcleos de pesquisa em História Atlântica e Humanidades Digitais, o CEAD consolida um espaço colaborativo voltado à preservação de fontes primárias, formação acadêmica e difusão científica aberta.',
  'Promover pesquisas interdisciplinares de excelência; preservar e catalogar documentação histórica e bibliográfica; fomentar intercâmbios entre grupos de pesquisa; e disponibilizar produção científica qualificada para a comunidade acadêmica e a sociedade.',
  'contato@cead.academico.br',
  'Campus Universitário — Núcleo de Humanidades e Estudos Atlânticos'
) ON CONFLICT (id) DO NOTHING;

-- 4. Categorias iniciais do fórum geral
INSERT INTO public.forum_categories (name, slug, description, group_id, display_order) VALUES
  ('História Digital', 'historia-digital', 'Ferramentas digitais, acervos, mapeamentos, bancos de dados e metodologias computacionais.', NULL, 1),
  ('História do Atlântico', 'historia-do-atlantico', 'Circulação de pessoas, ideias, mercadorias e culturas entre África, Américas e Europa.', NULL, 2),
  ('Metodologia', 'metodologia', 'Debates teórico-metodológicos, crítica documental e abordagens interdisciplinares.', NULL, 3),
  ('Bibliografia', 'bibliografia', 'Indicações de leitura, resenhas, traduções e referências comentadas.', NULL, 4),
  ('Projetos de pesquisa', 'projetos-de-pesquisa', 'Apresentação, acompanhamento e articulação de projetos em andamento.', NULL, 5),
  ('Discussões acadêmicas', 'discussoes-academicas', 'Seminários internos, colóquios, editais e debates temáticos.', NULL, 6),
  ('Comunicados internos', 'comunicados-internos', 'Avisos gerais da coordenação, prazos e reuniões do CEAD.', NULL, 7)
ON CONFLICT DO NOTHING;

-- 5. Categorias iniciais do repositório documental
INSERT INTO public.document_categories (name, slug, description, group_id) VALUES
  ('Fontes Primárias', 'fontes-primarias', 'Transcrições, fac-símiles e documentos históricos catalogados.', NULL),
  ('Artigos e Textos Base', 'artigos-e-textos-base', 'Textos de referência, dossiês e leituras de seminários.', NULL),
  ('Instrumentos Metodológicos', 'instrumentos-metodologicos', 'Manuais de catalogação, roteiros de pesquisa e planilhas.', NULL),
  ('Atas e Documentos Internos', 'atas-e-documentos-internos', 'Regimentos, atas de reunião e relatórios do centro.', NULL)
ON CONFLICT DO NOTHING;
