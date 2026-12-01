"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Edit2,
  Lock,
  Paperclip,
  Pin,
  Send,
  Trash2,
  Unlock,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea, Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateBR, formatBytes } from "@/lib/utils";
import type { DocumentRecord, ForumPost, ForumTopic, RoleSlug } from "@/types/database";

interface TopicThreadProps {
  topic: ForumTopic;
  initialPosts: ForumPost[];
  attachments: DocumentRecord[];
  currentUserId: string;
  currentRole: RoleSlug;
  isGroupAdmin?: boolean;
}

export function TopicThread({
  topic,
  initialPosts,
  attachments,
  currentUserId,
  currentRole,
  isGroupAdmin = false,
}: TopicThreadProps) {
  const router = useRouter();
  const [posts, setPosts] = useState(initialPosts);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canModerate =
    currentRole === "administrador" || currentRole === "moderador" || isGroupAdmin;
  const canEditTopic = canModerate || topic.author_id === currentUserId;

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!replyText.trim() || topic.is_locked) return;
    setBusy(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data: created, error: postError } = await supabase
        .from("forum_posts")
        .insert({
          topic_id: topic.id,
          author_id: currentUserId,
          content: replyText.trim(),
        })
        .select(
          "*, author:profiles(id, full_name, institution, academic_degree, avatar_path)"
        )
        .single();

      if (postError || !created) {
        setError(postError?.message ?? "Erro ao publicar resposta.");
        return;
      }

      if (replyFile) {
        const fd = new FormData();
        fd.append("file", replyFile);
        fd.append("title", replyFile.name);
        fd.append("description", `Anexo em resposta do tópico: ${topic.title}`);
        fd.append("access_scope", topic.group_id ? "group_only" : "all_members");
        if (topic.group_id) fd.append("group_id", topic.group_id);
        fd.append("forum_topic_id", topic.id);
        fd.append("forum_post_id", created.id);
        await fetch("/api/documents/upload", { method: "POST", body: fd });
      }

      setPosts((prev) => [...prev, created as ForumPost]);
      setReplyText("");
      setReplyFile(null);
      router.refresh();
    } catch {
      setError("Erro ao enviar resposta.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSavePostEdit(postId: string) {
    if (!editingText.trim()) return;
    setBusy(true);
    const supabase = getSupabaseBrowserClient();
    const { error: updErr } = await supabase
      .from("forum_posts")
      .update({ content: editingText.trim(), is_edited: true })
      .eq("id", postId);

    if (!updErr) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, content: editingText.trim(), is_edited: true } : p
        )
      );
      setEditingPostId(null);
    }
    setBusy(false);
  }

  async function handleDeletePost(postId: string) {
    setBusy(true);
    const supabase = getSupabaseBrowserClient();
    const { error: delErr } = await supabase
      .from("forum_posts")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", postId);

    if (!delErr) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      router.refresh();
    }
    setBusy(false);
  }

  async function handleTogglePin() {
    const supabase = getSupabaseBrowserClient();
    await supabase
      .from("forum_topics")
      .update({ is_pinned: !topic.is_pinned })
      .eq("id", topic.id);
    router.refresh();
  }

  async function handleToggleLock() {
    const supabase = getSupabaseBrowserClient();
    await supabase
      .from("forum_topics")
      .update({ is_locked: !topic.is_locked })
      .eq("id", topic.id);
    router.refresh();
  }

  async function handleDeleteTopic() {
    const supabase = getSupabaseBrowserClient();
    await supabase
      .from("forum_topics")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", topic.id);
    router.push(topic.group_id ? "/grupos" : "/forum");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Tópico principal */}
      <Card>
        <CardHeader className="border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {topic.category ? <Badge variant="navy">{topic.category.name}</Badge> : null}
              {topic.is_pinned ? <Badge variant="outline">Fixado</Badge> : null}
              {topic.is_locked ? <Badge variant="warning">Discussão encerrada</Badge> : null}
            </div>

            {canModerate || canEditTopic ? (
              <div className="flex flex-wrap gap-1.5">
                {canModerate ? (
                  <>
                    <Button variant="outline" size="sm" onClick={handleTogglePin}>
                      <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      {topic.is_pinned ? "Desafixar" : "Fixar"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleToggleLock}>
                      {topic.is_locked ? (
                        <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {topic.is_locked ? "Reabrir" : "Trancar"}
                    </Button>
                  </>
                ) : null}
                {canEditTopic ? (
                  <Button variant="danger" size="sm" onClick={handleDeleteTopic}>
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Excluir
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          <CardTitle className="text-2xl pt-2">{topic.title}</CardTitle>
          <p className="text-xs text-slate-500">
            Iniciado por{" "}
            {topic.author ? (
              <Link
                href={`/perfil/${topic.author.id}`}
                className="font-semibold text-slate-700 hover:underline"
              >
                {topic.author.full_name}
              </Link>
            ) : (
              "Pesquisador"
            )}
            {topic.author?.institution ? ` (${topic.author.institution})` : ""} em{" "}
            {formatDateBR(topic.created_at, true)}
          </p>
        </CardHeader>

        <CardContent className="pt-5 space-y-4">
          <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
            {topic.content}
          </div>

          {attachments.length > 0 ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-600 flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                Materiais anexados
              </p>
              <div className="space-y-1.5">
                {attachments.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between text-xs bg-white rounded border border-slate-200 px-3 py-2"
                  >
                    <span className="font-medium text-slate-800 truncate">
                      {doc.original_filename} ({formatBytes(doc.size_bytes)})
                    </span>
                    <a
                      href={`/api/documents/${doc.id}/download`}
                      className="font-semibold text-navy-800 hover:underline shrink-0 ml-3"
                    >
                      Baixar
                    </a>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Respostas */}
      <div className="space-y-3">
        <h2 className="font-serif text-lg font-semibold text-navy-950">
          Respostas ({posts.length})
        </h2>

        {posts.map((post) => {
          const author = Array.isArray(post.author) ? post.author[0] : post.author;
          const canEditPost = canModerate || post.author_id === currentUserId;

          return (
            <Card key={post.id}>
              <CardHeader className="pb-2 pt-4 px-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-600">
                    {author ? (
                      <Link
                        href={`/perfil/${author.id}`}
                        className="font-semibold text-navy-900 hover:underline"
                      >
                        {author.full_name}
                      </Link>
                    ) : (
                      "Pesquisador"
                    )}
                    {author?.institution ? ` • ${author.institution}` : ""} •{" "}
                    {formatDateBR(post.created_at, true)}
                    {post.is_edited ? " (editado)" : ""}
                  </div>

                  {canEditPost ? (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingPostId(post.id);
                          setEditingText(post.content);
                        }}
                      >
                        <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeletePost(post.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              </CardHeader>

              <CardContent className="px-5 pb-4">
                {editingPostId === post.id ? (
                  <div className="space-y-2">
                    <Textarea
                      rows={3}
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleSavePostEdit(post.id)} disabled={busy}>
                        Salvar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingPostId(null)}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                    {post.content}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Formulário de resposta */}
      {!topic.is_locked ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Adicionar Resposta</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReply} className="space-y-3">
              <Textarea
                required
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Escreva sua contribuição acadêmica..."
              />
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx"
                onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
              />
              {error ? (
                <p className="text-xs text-red-700">{error}</p>
              ) : null}
              <Button type="submit" disabled={busy}>
                <Send className="h-4 w-4" aria-hidden="true" />
                {busy ? "Enviando..." : "Publicar Resposta"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Este tópico foi encerrado pela moderação e não aceita novas respostas.
        </p>
      )}
    </div>
  );
}
