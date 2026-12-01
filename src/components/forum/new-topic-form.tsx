"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Plus } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import type { ForumCategory } from "@/types/database";

interface NewTopicFormProps {
  categories: ForumCategory[];
  userId: string;
  groupId?: string | null;
  defaultCategoryId?: string;
}

export function NewTopicForm({
  categories,
  userId,
  groupId = null,
  defaultCategoryId,
}: NewTopicFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(
    defaultCategoryId ?? categories[0]?.id ?? ""
  );
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) {
      setError("Selecione uma categoria.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data: topic, error: topicError } = await supabase
        .from("forum_topics")
        .insert({
          category_id: categoryId,
          group_id: groupId,
          author_id: userId,
          title: title.trim(),
          content: content.trim(),
        })
        .select("id")
        .single();

      if (topicError || !topic) {
        setError(topicError?.message ?? "Não foi possível publicar o tópico.");
        return;
      }

      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", file.name);
        fd.append("description", `Anexo do tópico: ${title.trim()}`);
        fd.append("access_scope", groupId ? "group_only" : "all_members");
        if (groupId) fd.append("group_id", groupId);
        fd.append("forum_topic_id", topic.id);

        const uploadRes = await fetch("/api/documents/upload", {
          method: "POST",
          body: fd,
        });

        if (!uploadRes.ok) {
          const errJson = await uploadRes.json().catch(() => ({}));
          setError(
            `Tópico criado, mas o anexo falhou: ${errJson.error ?? "erro no upload"}.`
          );
          router.push(`/forum/topico/${topic.id}`);
          router.refresh();
          return;
        }
      }

      setTitle("");
      setContent("");
      setFile(null);
      setOpen(false);
      router.push(`/forum/topico/${topic.id}`);
      router.refresh();
    } catch {
      setError("Erro inesperado ao criar tópico.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Novo Tópico de Discussão
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Abrir Novo Tópico</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Título *</label>
              <Input
                required
                minLength={5}
                maxLength={180}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Assunto claro e objetivo da discussão"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Categoria *</label>
              <Select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Texto da discussão *</label>
            <Textarea
              required
              minLength={10}
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Desenvolva sua questão, proposta bibliográfica ou encaminhamento..."
            />
          </div>

          <div className="space-y-1">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
              Anexar documento (opcional — PDF, JPG, PNG, DOCX, XLSX, PPTX)
            </label>
            <Input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx,.pptx"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </div>

          {error ? (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Publicando..." : "Publicar Tópico"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
