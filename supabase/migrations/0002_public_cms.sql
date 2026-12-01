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
