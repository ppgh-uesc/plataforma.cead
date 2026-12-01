"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import type { Profile } from "@/types/database";

export function ProfileEditorForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(profile.full_name);
  const [institution, setInstitution] = useState(profile.institution);
  const [academicDegree, setAcademicDegree] = useState(profile.academic_degree);
  const [researchArea, setResearchArea] = useState(profile.research_area);
  const [bio, setBio] = useState(profile.bio);
  const [lattesUrl, setLattesUrl] = useState(profile.lattes_url ?? "");
  const [orcid, setOrcid] = useState(profile.orcid ?? "");
  const [avatarPath, setAvatarPath] = useState(profile.avatar_path ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          institution: institution.trim(),
          academic_degree: academicDegree.trim(),
          research_area: researchArea.trim(),
          bio: bio.trim(),
          lattes_url: lattesUrl.trim() || null,
          orcid: orcid.trim() || null,
          avatar_path: avatarPath.trim() || null,
        })
        .eq("id", profile.id);

      if (error) {
        setFeedback({ type: "err", text: error.message });
      } else {
        setFeedback({ type: "ok", text: "Perfil atualizado com sucesso." });
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", text: "Erro ao atualizar perfil." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Nome completo *</label>
          <Input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">E-mail</label>
          <Input value={profile.email} disabled />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Instituição</label>
          <Input
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="Universidade / Centro"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Formação acadêmica</label>
          <Input
            value={academicDegree}
            onChange={(e) => setAcademicDegree(e.target.value)}
            placeholder="Ex.: Doutorado em História"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">Área de pesquisa</label>
        <Input
          value={researchArea}
          onChange={(e) => setResearchArea(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">URL da fotografia (opcional)</label>
          <Input
            type="url"
            value={avatarPath}
            onChange={(e) => setAvatarPath(e.target.value)}
            placeholder="https://..."
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Currículo Lattes (URL)</label>
          <Input
            type="url"
            value={lattesUrl}
            onChange={(e) => setLattesUrl(e.target.value)}
            placeholder="http://lattes.cnpq.br/..."
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">ORCID</label>
          <Input
            value={orcid}
            onChange={(e) => setOrcid(e.target.value)}
            placeholder="0000-0000-0000-0000"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">Biografia acadêmica</label>
        <Textarea
          rows={4}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Trajetória acadêmica, temas de pesquisa e interesses..."
        />
      </div>

      {feedback ? (
        <div
          role="status"
          className={
            feedback.type === "ok"
              ? "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
              : "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          }
        >
          {feedback.text}
        </div>
      ) : null}

      <Button type="submit" disabled={saving}>
        <Save className="h-4 w-4" aria-hidden="true" />
        {saving ? "Salvando..." : "Salvar Alterações"}
      </Button>
    </form>
  );
}
