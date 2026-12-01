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
