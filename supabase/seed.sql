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
