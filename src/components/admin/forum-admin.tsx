"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatRelativeBR, slugify } from "@/lib/utils";
import type { ForumCategory, ForumTopic } from "@/types/database";

export function ForumAdminPanel({
  categories: initialCategories,
  topics: initialTopics,
  userId,
  canCreateCategories,
}: {
  categories: ForumCategory[];
  topics: ForumTopic[];
  userId: string;
  canCreateCategories: boolean;
}) {
  const router = useRouter();
  const [categories, setCategories] = useState(initialCategories);
  const [topics, setTopics] = useState(initialTopics);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const supabase = getSupabaseBrowserClient();
    const { data } = await supabase
      .from("forum_categories")
      .insert({
        name: name.trim(),
        slug: slugify(name),
        description: description.trim(),
        group_id: null,
        display_order: categories.length + 1,
        created_by: userId,
      })
      .select("*")
      .single();

    if (data) {
      setCategories((prev) => [...prev, data as ForumCategory]);
      setName("");
      setDescription("");
      router.refresh();
    }
  }

  async function handleDeleteTopic(topicId: string) {
    const supabase = getSupabaseBrowserClient();
    await supabase
      .from("forum_topics")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", topicId);
    setTopics((prev) => prev.filter((t) => t.id !== topicId));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {canCreateCategories ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Categorias do Fórum Geral</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateCategory} className="grid gap-3 sm:grid-cols-3">
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome da nova categoria"
              />
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descrição breve"
              />
              <Button type="submit">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Criar Categoria
              </Button>
            </form>

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Badge key={cat.id} variant="navy">
                  {cat.name}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Moderação de Tópicos Recentes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {topics.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-3 rounded-md border border-slate-200 p-3 text-sm"
            >
              <div className="min-w-0">
                <Link
                  href={`/forum/topico/${t.id}`}
                  className="font-semibold text-navy-950 hover:underline truncate block"
                >
                  {t.title}
                </Link>
                <p className="text-xs text-slate-500">
                  {t.reply_count} respostas • Última atividade {formatRelativeBR(t.last_activity_at)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteTopic(t.id)}
                title="Remover tópico"
              >
                <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
