"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { slugify } from "@/lib/utils";

export function CreateGroupForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const slug = `${slugify(name)}-${Date.now().toString(36).slice(-4)}`;

      const { data: group, error: gErr } = await supabase
        .from("groups")
        .insert({
          name: name.trim(),
          slug,
          description: description.trim(),
          created_by: userId,
        })
        .select("*")
        .single();

      if (gErr || !group) {
        setError(gErr?.message ?? "Não foi possível criar o grupo.");
        return;
      }

      // Inscreve criador como administrador do grupo e cria categoria de fórum do grupo
      await supabase.from("group_members").insert({
        group_id: group.id,
        user_id: userId,
        group_role: "admin",
      });

      await supabase.from("forum_categories").insert({
        name: "Discussões do Grupo",
        slug: "discussoes-do-grupo",
        description: `Fórum interno de ${group.name}`,
        group_id: group.id,
        created_by: userId,
      });

      setName("");
      setDescription("");
      setOpen(false);
      router.push(`/grupos/${group.slug}`);
      router.refresh();
    } catch {
      setError("Erro ao criar grupo de pesquisa.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        Criar Grupo de Pesquisa
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Novo Grupo de Pesquisa</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Nome do grupo *</label>
            <Input
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Núcleo de Cartografia e Humanidades Digitais"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Descrição e objetivos</label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Escopo de investigação do grupo..."
            />
          </div>
          {error ? <p className="text-xs text-red-700">{error}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Criando..." : "Criar Grupo"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
