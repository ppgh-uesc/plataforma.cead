# Guia de Operação, Credenciais e Publicação (Custo Zero)

Este guia descreve exatamente como ativar as contas gratuitas (sem cartão de crédito), configurar o banco de dados Supabase, habilitar e-mail SMTP gratuito e publicar a plataforma do **CEAD** na **Vercel Hobby**.

---

## 1. Configurar Banco de Dados e Autenticação (Supabase Free — Sem Cartão)

1. Acesse [https://supabase.com](https://supabase.com) e crie uma conta gratuita vinculada ao seu GitHub.
2. Crie um novo projeto (região recomendada: `South America (São Paulo)`).
3. No menu **SQL Editor**, execute os arquivos na ordem exata:
   - `supabase/migrations/0001_roles_profiles.sql`
   - `supabase/migrations/0002_public_cms.sql`
   - `supabase/migrations/0003_groups_forum.sql`
   - `supabase/migrations/0004_messages_notifications.sql`
   - `supabase/migrations/0005_documents_storage.sql`
   - `supabase/migrations/0006_rls_policies_indexes.sql`
   - `supabase/seed.sql`
4. Em **Project Settings -> API**, copie para o seu arquivo `.env.local` (ou variáveis da Vercel):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(mantenha apenas no servidor, nunca com prefixo `NEXT_PUBLIC_`)*
5. **Ativar Realtime nas tabelas necessárias:**
   - Em **Database -> Replication** (ou **Realtime**), habilite replicação para `public.messages` e `public.notifications`.
6. **Criar e promover o primeiro Administrador:**
   - Cadastre sua conta normalmente em `/cadastro` na aplicação.
   - No **SQL Editor** do Supabase, execute:
     ```sql
     UPDATE public.profiles
     SET
       status = 'approved',
       role_id = (SELECT id FROM public.roles WHERE slug = 'administrador'),
       approved_at = now()
     WHERE email = 'seu-email@instituicao.edu.br';
     ```

---

## 2. Configurar SMTP Gratuito (Obrigatório para Produção)

O provedor de e-mail padrão do Supabase Free limita envios a **2 e-mails/hora** apenas para membros da organização. Para cadastros e recuperação de senha reais:

1. Crie uma conta gratuita (sem cartão) no **Brevo** (300 e-mails/dia) ou **Resend** (3.000 e-mails/mês) — ou utilize o servidor SMTP institucional da sua universidade.
2. No Supabase Dashboard, acesse **Project Settings -> Authentication -> SMTP Settings**, habilite **Custom SMTP** e informe host, porta, usuário e senha.
3. Em **Authentication -> URL Configuration**:
   - **Site URL:** URL da aplicação (ex.: `https://cead-plataforma.vercel.app`)
   - **Redirect URLs:** `https://cead-plataforma.vercel.app/api/auth/callback`

---

## 3. Configurar Armazenamento Gratuito

A aplicação usa uma camada desacoplada definida por `STORAGE_PROVIDER`:

- **Modo `local` (desenvolvimento / servidor próprio):** grava em `STORAGE_LOCAL_DIR` (`./storage_local`). *Atenção: em hospedagem serverless como Vercel, o disco local é efêmero — em produção use `supabase` ou `s3`.*
- **Modo `supabase` (1 GB grátis sem cartão):** no Supabase Storage, crie um bucket **privado** chamado `cead-documentos` (desmarque *Public bucket*) e defina `STORAGE_PROVIDER="supabase"` e `STORAGE_QUOTA_BYTES="1073741824"`.
- **Modo `s3` com Backblaze B2 (10 GB grátis sem cartão em bucket privado):**
  1. Crie uma conta gratuita no Backblaze B2 e um bucket **Private**.
  2. Gere uma *Application Key* com permissão apenas para esse bucket.
  3. Defina `STORAGE_PROVIDER="s3"`, `STORAGE_QUOTA_BYTES="10737418240"`, `STORAGE_S3_ENDPOINT`, `STORAGE_S3_REGION`, `STORAGE_S3_BUCKET`, `STORAGE_S3_ACCESS_KEY_ID` e `STORAGE_S3_SECRET_ACCESS_KEY`.
- *(Opcional futuro)* **Cloudflare R2:** funciona no mesmo driver `s3`, mas exige cartão de crédito cadastrado na Cloudflare para ativação.

---

## 4. Publicar na Vercel Hobby (Gratuita, Sem Cartão)

1. Envie o projeto para um repositório no **GitHub** (verifique que `.env.local` e `storage_local/` estão no `.gitignore`).
2. Acesse [https://vercel.com](https://vercel.com) com sua conta GitHub (plano **Hobby**).
3. Importe o repositório, cadastre as variáveis de ambiente de `.env.example` e clique em **Deploy**.

---

## 5. Rotina de Manutenção, Backup e Limites

- **Backup semanal:** acesse `/admin/armazenamento` e clique em **Baixar Backup Completo (JSON)**.
- **Pausa por inatividade (Supabase Free):** projetos gratuitos pausam após 7 dias sem tráfego. Caso ocorra após recesso, acesse o painel do Supabase e clique em **Restore / Unpause**, ou configure um monitor gratuito (como UptimeRobot) apontando para `/api/health`.
- **Teste de carga local:** com a aplicação rodando em produção local (`npm run build && npm run start`), execute `node tests/load/node-load-test.mjs` para validar 200 conexões simultâneas.
