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
