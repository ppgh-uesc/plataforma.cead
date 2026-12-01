"use client";

import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send, UserPlus } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateBR, formatRelativeBR } from "@/lib/utils";

export interface ConversationPreview {
  id: string;
  last_message_at: string;
  last_read_at: string;
  otherUser: {
    id: string;
    full_name: string;
    institution: string;
  };
  hasUnread: boolean;
}

export interface DirectMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface DirectoryUser {
  id: string;
  full_name: string;
  institution: string;
}

const MESSAGE_PAGE_SIZE = 40;

export function MessagesWorkspace({
  currentUserId,
  initialConversations,
  directoryUsers,
  initialActiveId,
}: {
  currentUserId: string;
  initialConversations: ConversationPreview[];
  directoryUsers: DirectoryUser[];
  initialActiveId?: string;
}) {
  const [conversations, setConversations] = useState(initialConversations);
  const [activeId, setActiveId] = useState<string>(
    initialActiveId ?? initialConversations[0]?.id ?? ""
  );
  const [messages, setMessages] = useState<DirectMessageRow[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConversation = conversations.find((c) => c.id === activeId);

  // Carrega mensagens paginadas + assina Realtime apenas para a conversa ativa
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    const supabase = getSupabaseBrowserClient();

    async function loadInitial() {
      setLoadingMessages(true);
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", activeId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(MESSAGE_PAGE_SIZE);

      if (cancelled) return;
      const rows = ((data as DirectMessageRow[]) ?? []).reverse();
      setMessages(rows);
      setHasMore((data?.length ?? 0) === MESSAGE_PAGE_SIZE);
      setLoadingMessages(false);

      // Atualiza leitura
      const nowIso = new Date().toISOString();
      await supabase
        .from("conversation_members")
        .update({ last_read_at: nowIso })
        .eq("conversation_id", activeId)
        .eq("user_id", currentUserId);

      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, hasUnread: false, last_read_at: nowIso } : c))
      );

      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }

    void loadInitial();

    const channel = supabase
      .channel(`conv-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeId}`,
        },
        (payload) => {
          if (cancelled) return;
          const newMsg = payload.new as DirectMessageRow;
          setMessages((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]
          );
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [activeId, currentUserId]);

  async function loadOlderMessages() {
    if (!activeId || messages.length === 0) return;
    const oldest = messages[0].created_at;
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", activeId)
      .is("deleted_at", null)
      .lt("created_at", oldest)
      .order("created_at", { ascending: false })
      .limit(MESSAGE_PAGE_SIZE);

    const older = ((data as DirectMessageRow[]) ?? []).reverse();
    setMessages((prev) => [...older, ...prev]);
    setHasMore((data?.length ?? 0) === MESSAGE_PAGE_SIZE);
  }

  async function handleStartConversation() {
    if (!selectedRecipient) return;
    const supabase = getSupabaseBrowserClient();
    const { data: convId, error } = await supabase.rpc("get_or_create_direct_conversation", {
      p_other_user_id: selectedRecipient,
    });
    if (error || !convId) return;

    const existing = conversations.find((c) => c.id === convId);
    if (!existing) {
      const targetUser = directoryUsers.find((u) => u.id === selectedRecipient);
      if (targetUser) {
        setConversations((prev) => [
          {
            id: convId as string,
            last_message_at: new Date().toISOString(),
            last_read_at: new Date().toISOString(),
            otherUser: targetUser,
            hasUnread: false,
          },
          ...prev,
        ]);
      }
    }
    setActiveId(convId as string);
    setSelectedRecipient("");
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setSending(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const text = draft.trim();
      setDraft("");
      const { data: inserted } = await supabase
        .from("messages")
        .insert({
          conversation_id: activeId,
          sender_id: currentUserId,
          body: text,
        })
        .select("*")
        .single();

      if (inserted) {
        setMessages((prev) =>
          prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted as DirectMessageRow]
        );
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3 h-[calc(100vh-11rem)] min-h-[520px]">
      {/* Lista de conversas */}
      <Card className="flex flex-col overflow-hidden">
        <div className="border-b border-slate-200 p-3 space-y-2.5 bg-slate-50">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Iniciar Conversa
          </p>
          <div className="flex gap-2">
            <Select
              value={selectedRecipient}
              onChange={(e) => setSelectedRecipient(e.target.value)}
            >
              <option value="">Selecionar pesquisador...</option>
              {directoryUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} {u.institution ? `(${u.institution})` : ""}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              onClick={handleStartConversation}
              disabled={!selectedRecipient}
              aria-label="Abrir conversa"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {conversations.length > 0 ? (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveId(conv.id)}
                className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                  conv.id === activeId ? "bg-navy-50" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {conv.otherUser.full_name}
                  </span>
                  {conv.hasUnread ? <Badge variant="navy">Nova</Badge> : null}
                </div>
                <p className="truncate text-xs text-slate-500">
                  {conv.otherUser.institution || "Pesquisador CEAD"} •{" "}
                  {formatRelativeBR(conv.last_message_at)}
                </p>
              </button>
            ))
          ) : (
            <div className="p-6 text-center text-xs text-slate-500">
              Nenhuma conversa iniciada ainda.
            </div>
          )}
        </div>
      </Card>

      {/* Janela de conversa ativa */}
      <Card className="lg:col-span-2 flex flex-col overflow-hidden">
        {activeConversation ? (
          <>
            <div className="border-b border-slate-200 bg-white px-4 py-3">
              <p className="font-serif text-base font-semibold text-navy-950">
                {activeConversation.otherUser.full_name}
              </p>
              <p className="text-xs text-slate-500">
                {activeConversation.otherUser.institution || "Integrante do CEAD"}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-50 p-4 space-y-3">
              {hasMore ? (
                <div className="text-center">
                  <Button variant="outline" size="sm" onClick={loadOlderMessages}>
                    Carregar mensagens anteriores
                  </Button>
                </div>
              ) : null}

              {loadingMessages ? (
                <p className="text-center text-xs text-slate-500">Carregando histórico...</p>
              ) : messages.length === 0 ? (
                <p className="text-center text-xs text-slate-500 pt-8">
                  Envie a primeira mensagem para iniciar o diálogo.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-lg px-3.5 py-2.5 text-sm shadow-2xs ${
                          isMine
                            ? "bg-navy-900 text-white"
                            : "bg-white text-slate-800 border border-slate-200"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        <p
                          className={`mt-1 text-[10px] ${
                            isMine ? "text-blue-200" : "text-slate-400"
                          }`}
                        >
                          {formatDateBR(msg.created_at, true)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Escreva uma mensagem privada..."
                maxLength={2000}
              />
              <Button type="submit" disabled={sending || !draft.trim()}>
                <Send className="h-4 w-4" aria-hidden="true" />
                Enviar
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500">
            <MessageSquare className="mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">
              Selecione uma conversa ou inicie um diálogo ao lado
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
