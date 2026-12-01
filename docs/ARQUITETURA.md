# Arquitetura Técnica — Plataforma Acadêmica Integrada

**Versão:** 1.0 (Etapa 1 — Planejamento)  
**Idioma:** Português Brasileiro (`pt-BR`)  
**Capacidade Alvo Inicial:** Até 200 usuários simultâneos  
**Premissa Financeira:** Custo zero obrigatório (sem cadastro de cartão de crédito, sem contratação de domínio, sem serviços pagos ativados automaticamente).

---

## 1. Estrutura Técnica Recomendada

| Camada | Tecnologia Recomendada | Justificativa |
| :--- | :--- | :--- |
| **Framework Full Stack** | **Next.js (App Router) + React + TypeScript** | SSR/SSG/ISR para o portal público (SEO e cache CDN), Server Components e Route Handlers para a área privada e BFF seguro. |
| **Estilização e UI** | **Tailwind CSS + shadcn/ui (Radix UI) + Lucide Icons** | Design institucional minimalista, acessível (WAI-ARIA), responsivo e livre de dependência de bibliotecas pesadas ou pagas. |
| **Validação e Contratos** | **Zod** | Validação estrita de formulários no cliente e de payloads/uploads no servidor. |
| **Banco de Dados & Auth** | **Supabase (PostgreSQL + Supabase Auth + Realtime)** | Banco relacional robusto com Row Level Security (RLS), autenticação JWT/cookies HttpOnly via `@supabase/ssr` e WebSockets gerenciados. |
| **Armazenamento de Arquivos** | **Camada de Abstração (`StorageProvider`)** | Permite alternar sem alterar regras de negócio entre: **Armazenamento Local/Servidor Próprio**, **Backblaze B2** (S3 privado 10 GB grátis sem cartão), **Supabase Storage** (1 GB grátis sem cartão), **MinIO** (self-hosted) ou **Cloudflare R2** (caso autorizado futuramente com cartão). |
| **E-mail Transacional (SMTP)** | **Brevo / Resend (Free) ou SMTP Institucional** | Necessário porque o SMTP embutido do Supabase Free limita a **2 e-mails/hora** apenas para membros da equipe do projeto. |
| **Anti-Spam / Proteção** | **Cloudflare Turnstile (gratuito, sem cartão) + Rate Limit em Postgres/API** | Protege formulários públicos (contato, cadastro e recuperação de senha) contra bots. |
| **Hospedagem** | **Vercel Hobby (recomendado sem cartão) ou Servidor Próprio** | Cloudflare Workers/Pages Free impõe limite de **3 MiB gzipped** no bundle do servidor e **10 ms de CPU**, o que restringe aplicações Next.js completas. |

---

## 2. Estrutura de Pastas

```text
plataforma-academica/
├── docs/
│   ├── ARQUITETURA.md              # Documentação técnica e limites de planos gratuitos
│   └── OPERACAO_E_BACKUP.md        # Guia de contas, variáveis de ambiente, backup e deploy
├── public/
│   └── brand/                      # Apenas ativos públicos estáticos (brasão, favicon, placeholders)
├── storage_local/                  # Diretório padrão para driver 'local' (fora de public/, ignorado no git)
├── supabase/
│   ├── migrations/
│   │   ├── 0001_roles_profiles.sql
│   │   ├── 0002_public_cms.sql
│   │   ├── 0003_groups_forum.sql
│   │   ├── 0004_messages_notifications.sql
│   │   ├── 0005_documents_storage.sql
│   │   └── 0006_rls_policies_indexes.sql
│   └── seed.sql                    # Categorias iniciais do fórum, papéis e permissões base
├── src/
│   ├── app/
│   │   ├── (public)/               # Portal institucional aberto (SSR/ISR)
│   │   │   ├── page.tsx            # Página inicial institucional
│   │   │   ├── sobre/page.tsx      # Apresentação, história e objetivos
│   │   │   ├── linhas-pesquisa/page.tsx
│   │   │   ├── projetos/page.tsx
│   │   │   ├── equipe/page.tsx
│   │   │   ├── producao-cientifica/page.tsx
│   │   │   ├── noticias/page.tsx
│   │   │   ├── galeria/page.tsx
│   │   │   └── contato/page.tsx
│   │   ├── (auth)/                 # Fluxo de autenticação controlada
│   │   │   ├── login/page.tsx
│   │   │   ├── cadastro/page.tsx
│   │   │   ├── aguardando-aprovacao/page.tsx
│   │   │   ├── recuperar-senha/page.tsx
│   │   │   └── redefinir-senha/page.tsx
│   │   ├── (private)/              # Ambiente colaborativo autenticado (sidebar)
│   │   │   ├── layout.tsx
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── forum/
│   │   │   ├── mensagens/page.tsx
│   │   │   ├── documentos/page.tsx
│   │   │   ├── grupos/
│   │   │   └── perfil/
│   │   ├── (admin)/                # Painel administrativo separado
│   │   │   ├── layout.tsx
│   │   │   └── admin/
│   │   │       ├── page.tsx        # Estatísticas gerais
│   │   │       ├── usuarios/page.tsx
│   │   │       ├── grupos/page.tsx
│   │   │       ├── forum/page.tsx
│   │   │       ├── documentos/page.tsx
│   │   │       ├── conteudo/page.tsx
│   │   │       ├── armazenamento/page.tsx
│   │   │       └── auditoria/page.tsx
│   │   └── api/
│   │       ├── auth/callback/route.ts
│   │       ├── documents/upload/route.ts
│   │       ├── documents/[id]/download/route.ts
│   │       ├── admin/export/route.ts
│   │       └── health/route.ts
│   ├── components/
│   │   ├── ui/                     # Primitivos acessíveis (botões, cartões, modais, tabelas)
│   │   ├── layout/                 # Header público, Footer, Sidebar privada, Mobile drawer
│   │   ├── public/                 # Seções institucionais e formulários públicos
│   │   ├── forum/                  # Listagem paginada, editor, moderação, anexos
│   │   ├── messages/               # Chat em tempo real com controle de conexão
│   │   ├── documents/              # Upload com validação, visualizador PDF/imagem, cota
│   │   ├── groups/                 # Gestão de integrantes, fórum e acervo do grupo
│   │   └── admin/                  # CMS, aprovação de contas, logs e gráficos de uso
│   ├── lib/
│   │   ├── supabase/               # client.ts (singleton), server.ts, middleware.ts, admin.ts
│   │   ├── storage/                # interface.ts, local.ts, supabase.ts, s3.ts, quota.ts
│   │   ├── auth/                   # guards.ts, permissions.ts
│   │   ├── validations/            # Schemas Zod por domínio
│   │   └── utils/                  # Formatação pt-BR, sanitização, paginação
│   ├── types/
│   │   └── database.ts
│   └── middleware.ts
├── tests/
│   ├── unit/
│   ├── security/
│   └── load/                       # Scripts k6 para simulação de 200 usuários simultâneos
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## 3. Modelo de Banco de Dados (PostgreSQL + RLS)

### 3.1 Identidade, Acesso e Auditoria
- `roles` (`id`, `slug` [`administrador`, `moderador`, `usuario`], `name`, `description`)
- `permissions` (`id`, `code`, `description`)
- `role_permissions` (`role_id`, `permission_id`)
- `profiles` (`id` FK `auth.users`, `full_name`, `email`, `avatar_path`, `institution`, `academic_degree`, `research_area`, `bio`, `role_id`, `status` [`pending`, `approved`, `rejected`, `suspended`], `approved_by`, `approved_at`, `created_at`, `updated_at`)
- `audit_logs` (`id`, `actor_id`, `action`, `entity_type`, `entity_id`, `metadata` JSONB, `ip_address`, `created_at`)

### 3.2 Portal Público (CMS Institucional)
- `site_settings` (`id`, `institution_name`, `tagline`, `about_summary`, `history_text`, `objectives_text`, `contact_email`, `contact_phone`, `address`, `updated_at`, `updated_by`)
- `research_lines` (`id`, `title`, `slug`, `summary`, `description`, `coordinator_id`, `display_order`, `is_active`)
- `researchers` (`id`, `profile_id` nullable, `full_name`, `role_title`, `institution`, `lattes_url`, `orcid`, `research_line_id`, `photo_path`, `bio`, `category` [`pesquisador`, `colaborador`, `discente`], `is_public`, `display_order`)
- `research_projects` (`id`, `title`, `slug`, `summary`, `description`, `research_line_id`, `coordinator_name`, `status` [`em_andamento`, `concluido`, `planejado`], `start_year`, `end_year`, `funding_agency`, `is_featured`, `is_published`, `created_by`, `updated_at`)
- `publications` (`id`, `title`, `authors`, `publication_type` [`artigo`, `livro`, `capitulo`, `tese`, `anais`], `venue`, `year`, `doi`, `external_url`, `abstract`, `research_line_id`, `is_published`)
- `news` (`id`, `title`, `slug`, `summary`, `content`, `kind` [`noticia`, `evento`], `event_date`, `cover_image_path`, `is_published`, `published_at`, `author_id`)
- `gallery_items` (`id`, `title`, `caption`, `image_path`, `album`, `taken_at`, `is_published`, `uploaded_by`)
- `contact_messages` (`id`, `sender_name`, `sender_email`, `subject`, `message`, `is_resolved`, `created_at`)

### 3.3 Grupos e Fórum de Discussão
- `groups` (`id`, `name`, `slug`, `description`, `research_line_id` nullable, `is_active`, `created_by`, `created_at`)
- `group_members` (`id`, `group_id`, `user_id`, `group_role` [`admin`, `member`], `joined_at`) — único `(group_id, user_id)`
- `forum_categories` (`id`, `name`, `slug`, `description`, `group_id` nullable [NULL = fórum geral; preenchido = fórum exclusivo do grupo], `display_order`, `created_by`)
- `forum_topics` (`id`, `category_id`, `group_id` nullable, `author_id`, `title`, `content`, `is_pinned`, `is_locked`, `reply_count`, `last_activity_at`, `search_vector` `tsvector`, `created_at`, `updated_at`, `deleted_at`)
- `forum_posts` (`id`, `topic_id`, `author_id`, `parent_post_id` nullable, `content`, `is_edited`, `created_at`, `updated_at`, `deleted_at`)

### 3.4 Mensagens Privadas e Notificações
- `conversations` (`id`, `created_by`, `last_message_at`, `created_at`)
- `conversation_members` (`conversation_id`, `user_id`, `last_read_at`) — PK composta `(conversation_id, user_id)`
- `messages` (`id`, `conversation_id`, `sender_id`, `body`, `created_at`, `deleted_at`)
- `notifications` (`id`, `user_id`, `type`, `title`, `message`, `target_url`, `is_read`, `created_at`)

### 3.5 Repositório Documental e Controle de Acesso
- `document_categories` (`id`, `name`, `slug`, `parent_id` nullable, `group_id` nullable)
- `documents` (`id`, `title`, `description`, `category_id`, `group_id` nullable, `access_scope` [`all_members`, `group_only`, `restricted`], `storage_provider` [`local`, `supabase`, `s3`], `storage_key`, `original_filename`, `mime_type`, `extension`, `size_bytes`, `checksum_sha256`, `version`, `uploaded_by`, `forum_topic_id` nullable, `forum_post_id` nullable, `search_vector` `tsvector`, `created_at`, `updated_at`, `deleted_at`)
- `document_permissions` (`id`, `document_id`, `group_id` nullable, `user_id` nullable, `role_id` nullable, `can_view`, `can_edit`, `can_delete`)

---

## 4. Autenticação e Controle de Sessão

1. **Provedor:** Supabase Auth com PKCE flow e cookies `HttpOnly`, `Secure`, `SameSite=Lax` via `@supabase/ssr`.
2. **Cadastro Controlado:**
   - Novo usuário preenche `/cadastro` (com verificação Turnstile).
   - Trigger SQL cria o perfil em `profiles` com `status = 'pending'` e papel `usuario`.
   - O acesso à área privada e administrativa permanece bloqueado no Middleware **e** nas políticas RLS (`is_approved_user()`) até que um `ADMINISTRADOR` aprove o cadastro em `/admin/usuarios`.
3. **Recuperação de Senha:**
   - Link temporário enviado via SMTP customizado gratuito (sem revelar se o e-mail existe na base).
   - Redirecionamento para `/api/auth/callback` com troca de código PKCE por sessão temporária e definição da nova senha em `/redefinir-senha`.
4. **Defesa em Profundidade (RBAC + RLS):**
   - Toda consulta passa por políticas RLS no PostgreSQL usando funções `SECURITY DEFINER` com `SET search_path = public`.
   - A chave `service_role` **nunca** é exposta no frontend (`NEXT_PUBLIC_*`) e só é usada no servidor para rotinas administrativas estritamente autorizadas após validação do usuário logado.

---

## 5. Armazenamento Gratuito e Controle de Cota

1. **Descoberta Crítica:** O **Cloudflare R2** oferece 10 GB/mês grátis e egress zero, **porém exige cadastro de cartão de crédito** para ativação na conta Cloudflare. Para cumprir a regra obrigatória de não cadastrar cartões de crédito, o sistema implementa uma **camada desacoplada (`StorageProvider`)**:
   - **Driver `local` (Padrão de desenvolvimento e servidor próprio):** Armazena arquivos em diretório fora da pasta pública (`storage_local/`), com download/visualização exclusivamente via API autenticada (`/api/documents/[id]/download`) após checagem de permissão no banco.
   - **Driver `supabase` (1 GB grátis sem cartão):** Bucket privado no Supabase Storage com Signed URLs de curta duração (60–120 segundos).
   - **Driver `s3` (Compatível com S3):** Funciona com **Backblaze B2** (10 GB grátis em buckets privados sem cartão inicial), **MinIO** (open source em servidor próprio) ou **Cloudflare R2** (se você optar por ativar no futuro).
2. **Segurança de Upload:**
   - Formatos aceitos: `PDF`, `JPG`, `JPEG`, `PNG`, `DOCX`, `XLSX`, `PPTX`.
   - Validação por extensão, MIME type e assinatura binária (magic bytes) no servidor.
   - Limite máximo configurável por arquivo (ex.: 20 MB) e sanitização de nome.
3. **Monitoramento e Bloqueio de Cota:**
   - Função SQL `get_storage_usage_bytes()` soma `size_bytes` dos documentos ativos.
   - Painel administrativo exibe uso em tempo real, emite alerta a partir de **80%** da cota configurada (`STORAGE_QUOTA_BYTES`) e **bloqueia uploads** quando atingir 100% ou quando `uso_atual + arquivo > cota`.
4. **Exportação / Portabilidade:**
   - Endpoint administrativo `/api/admin/export` gera pacote JSON/CSV com todos os metadados, fórum, mensagens e manifesto dos arquivos para migração sem lock-in.

---

## 6. Limites Reais Verificados para 200 Usuários Simultâneos

| Recurso | Limite Gratuito Verificado (2026) | Impacto para 200 Usuários Simultâneos | Mitigação Arquitetural |
| :--- | :--- | :--- | :--- |
| **Supabase Realtime** | **200 conexões WebSocket simultâneas**, 100 msgs/s, 2M msgs/mês | **Ponto crítico:** 200 usuários com 2 abas abertas = 400 conexões (bloqueia a partir da 201ª). | Conexão WebSocket única (singleton) **somente** na área privada; `BroadcastChannel` para compartilhar estado entre abas do mesmo usuário; pausa de canal quando a aba fica oculta (`visibilitychange`). |
| **Supabase Postgres (Nano)** | 500 MB disco, 500 MB RAM, pool limitado de conexões | Consultas pesadas ou `N+1` podem saturar CPU/RAM rapidamente. | Uso exclusivo do Supavisor Transaction Pooler / PostgREST, paginação obrigatória (`20` itens), índices `tsvector` e ausência de binários no banco. |
| **Supabase Egress** | 5 GB/mês (+ 5 GB cached) | Downloads frequentes de PDFs pelo Supabase Storage esgotariam a cota rápido. | Armazenar documentos no driver `local`/Backblaze B2/R2 e aplicar ISR/cache nas páginas do portal público. |
| **Supabase Auth SMTP** | **2 e-mails/hora** no provedor padrão (apenas equipe da org) | Impede cadastros e recuperação de senha reais. | Configurar SMTP customizado gratuito (Brevo, Resend ou SMTP universitário). |
| **Supabase Inatividade** | Pausa após **7 dias** sem requisições | Plataforma fica indisponível após férias/recesso sem acessos. | Monitoramento simples (`/api/health`) ou alerta operacional documentado. |
| **Cloudflare Workers/Pages** | **3 MiB gzipped** (bundle) e **10 ms CPU/req** | Apps Next.js App Router completos frequentemente excedem 3 MiB no adaptador OpenNext. | Usar **Vercel Hobby** (sem cartão, 100 GB CDN, 2 GB RAM/função) ou servidor Node.js institucional como alvo principal. |

> **Importante:** Não assumimos que 200 usuários simultâneos estão garantidos apenas pelos números nominais dos planos. Na **Etapa 7**, executaremos testes de carga reais com `k6` simulando 200 usuários virtuais concorrentes para medir latência p95, erros HTTP e gargalos.

---

## 7. Riscos e Limitações da Arquitetura

1. **Teto rígido de 200 WebSockets simultâneos:** Se mais de 200 abas autenticadas permanecerem ativas no exato mesmo segundo, novas conexões Realtime cairão em fallback por polling HTTP (que implementaremos para garantir continuidade).
2. **Restrição não-comercial (Vercel Hobby) e pausa por inatividade (Supabase Free):** Adequadas a laboratório/observatório acadêmico, mas sem SLA contratual; exigem rotina de backup semanal exportável.
3. **Cloudflare R2 exige cartão de crédito:** Não será ativado sem sua autorização explícita; iniciaremos com driver local seguro + opção Backblaze B2 privado / Supabase Storage.
4. **Espaço de banco (500 MB):** Exige política de não armazenar anexos no banco e limitar retenção infinita de logs se houver tráfego massivo.

---

## 8. Contas Externas Necessárias (Todas Gratuitas e Sem Cartão)

1. **GitHub** — Versionamento do código-fonte e CI/CD.
2. **Supabase** — Banco PostgreSQL, Auth e Realtime (plano Free, sem cartão).
3. **Hospedagem:** **Vercel** (plano Hobby gratuito, sem cartão) *ou* acesso SSH/Docker a um servidor da universidade.
4. **Provedor SMTP gratuito:** **Brevo** (300 e-mails/dia sem cartão) ou **Resend** (3.000 e-mails/mês sem cartão) ou SMTP institucional da universidade.
5. **Storage em Nuvem (opcional inicialmente):** **Backblaze B2** (10 GB grátis privados sem cartão) — ou iniciar em modo `local` / `supabase` (1 GB grátis) e migrar depois via camada de abstração.
6. **Cloudflare (opcional, sem cartão):** Apenas para **Cloudflare Turnstile** (proteção anti-spam nos formulários).
