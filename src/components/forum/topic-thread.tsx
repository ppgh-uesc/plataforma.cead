"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  Edit2,
  Eye,
  Lock,
  Paperclip,
  Pin,
  Send,
  Trash2,
  Unlock,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { uploadDocumentFile } from "@/lib/storage/client-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea, Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDateBR, formatBytes } from "@/lib/utils";
import type { DocumentRecord, ForumPost, ForumTopic, RoleSlug } from "@/types/database";

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png"]);

function AttachmentList({ items }: { items: DocumentRecord[] }) {
  if (items.length === 0) return null;

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2.5 mt-3">
      <p className="text-xs font-semibold uppercase text-slate-600 flex items-center gap-1.5">
        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
        Materiais anexados ({items.length})
      </p>
      <div className="space-y-2">
        {items.map((doc) => {
          const isImage = IMAGE_EXTENSIONS.has(doc.extension);
          const isPdf = doc.extension === "pdf";
          return (
            <div
              key={doc.id}
              className="rounded border border-slate-200 bg-white p-2.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-800 truncate">
                  {doc.original_filename} ({formatBytes(doc.size_bytes)})
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  {isImage || isPdf ? (
                    <a
                      href={`/api/documents/${doc.id}/download?inline=1`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-navy-900 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Visualizar
                    </a>
                  ) : null}
                  <a
                    href={`/api/documents/${doc.id}/download`}
                    className="inline-flex items-center gap-1 font-semibold text-navy-800 hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Baixar
                  </a>
                </div>
              </div>
              {isImage ? (
                <a
                  href={`/api/documents/${doc.id}/download?inline=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/documents/${doc.id}/download?inline=1`}
                    alt={doc.title || doc.original_filename}
                    className="max-h-72 rounded border border-slate-100 object-contain bg-slate-50"
                  />
                </a>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
  attachments: initialAttachments,
  currentUserId,
  currentRole,
  isGroupAdmin = false,
}: TopicThreadProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [posts, setPosts] = useState(initialPosts);
  const [attachments, setAttachments] = useState(initialAttachments);
  const [replyText, setReplyText] = useState("");
  const [replyFile, setReplyFile] = useState<File | null>(null);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPosts(initialPosts);
  }, [initialPosts]);

  useEffect(() => {
    setAttachments(initialAttachments);
  }, [initialAttachments]);

  const canModerate =
    currentRole === "administrador" || currentRole === "moderador" || isGroupAdmin;
  const canEditTopic = canModerate || topic.author_id === currentUserId;

  const topicAttachments = attachments.filter((doc) => !doc.forum_post_id);

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (topic.is_locked) return;
    if (!replyText.trim() && !replyFile) {
      setError("Escreva uma mensagem ou selecione um arquivo PDF/imagem para enviar.");
      return;
    }
    setBusy(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const postContent = replyText.trim() || "Material anexado à discussão.";
      const { data: created, error: postError } = await supabase
        .from("forum_posts")
        .insert({
          topic_id: topic.id,
          author_id: currentUserId,
          content: postContent,
        })
        .select(
          "*, author:profiles(id, full_name, institution, academic_degree, avatar_path)"
        )
        .single();

      if (postError || !created) {
        setError(postError?.message ?? "Erro ao publicar resposta.");
        return;
      }

      setPosts((prev) => [...prev, created as ForumPost]);

      if (replyFile) {
        const uploadRes = await uploadDocumentFile({
          file: replyFile,
          title: replyFile.name,
          description: `Anexo em resposta do tópico: ${topic.title}`,
          accessScope: topic.group_id ? "group_only" : "all_members",
          groupId: topic.group_id,
          forumTopicId: topic.id,
          forumPostId: created.id,
        });

        if (!uploadRes.ok) {
          if (!replyText.trim()) {
            await supabase
              .from("forum_posts")
              .update({ deleted_at: new Date().toISOString() })
              .eq("id", created.id);
            setPosts((prev) => prev.filter((p) => p.id !== created.id));
            setError(`Não foi possível anexar o arquivo: ${uploadRes.error}`);
          } else {
            setReplyText("");
            setError(
              `A resposta foi publicada, mas o anexo falhou: ${uploadRes.error}`
            );
          }
          router.refresh();
          return;
        }

        setAttachments((prev) => [...prev, uploadRes.document]);
      }

      setReplyText("");
      setReplyFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      router.refresh();
    } catch {
      setError("Erro inesperado ao enviar resposta.");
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

          <AttachmentList items={topicAttachments} />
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
          const postAttachments = attachments.filter((doc) => doc.forum_post_id === post.id);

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
                  <>
                    <p className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                      {post.content}
                    </p>
                    <AttachmentList items={postAttachments} />
                  </>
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
                rows={4}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Escreva sua contribuição acadêmica (ou anexe um PDF/imagem abaixo)..."
              />
              <div className="space-y-1">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                  Anexar PDF, imagem ou documento (até 20 MB)
                </label>
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx"
                  onChange={(e) => setReplyFile(e.target.files?.[0] ?? null)}
                />
              </div>
              {error ? (
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {error}
                </div>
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
