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
