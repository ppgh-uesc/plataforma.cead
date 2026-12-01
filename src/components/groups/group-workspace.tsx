"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { NewTopicForm } from "@/components/forum/new-topic-form";
import { DocumentsRepository } from "@/components/documents/documents-repository";
import { formatRelativeBR } from "@/lib/utils";
import type { StorageQuotaStatus } from "@/lib/storage/quota";
import type {
  DocumentCategory,
  DocumentRecord,
  ForumCategory,
  ForumTopic,
  ResearchGroup,
  RoleSlug,
} from "@/types/database";

export interface GroupMemberEntry {
  id: string;
  user_id: string;
  group_role: "admin" | "member";
  profile: {
    id: string;
    full_name: string;
    institution: string;
    academic_degree: string;
  };
}

export function GroupWorkspace({
  group,
  members: initialMembers,
  candidateUsers,
  topics,
  forumCategories,
  documents,
  docCategories,
  quota,
  currentUserId,
  currentRole,
  isGroupAdmin,
}: {
  group: ResearchGroup;
  members: GroupMemberEntry[];
  candidateUsers: { id: string; full_name: string; institution: string }[];
  topics: ForumTopic[];
  forumCategories: ForumCategory[];
  documents: DocumentRecord[];
  docCategories: DocumentCategory[];
  quota: StorageQuotaStatus;
  currentUserId: string;
  currentRole: RoleSlug;
  isGroupAdmin: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"forum" | "documentos" | "integrantes">("forum");
  const [members, setMembers] = useState(initialMembers);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState<"member" | "admin">("member");
  const [busy, setBusy] = useState(false);

  const canManageGroup = isGroupAdmin || currentRole === "administrador";
  const memberIds = new Set(members.map((m) => m.user_id));
  const availableUsers = candidateUsers.filter((u) => !memberIds.has(u.id));

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUserId) return;
    setBusy(true);
    const supabase = getSupabaseBrowserClient();
    const { data: inserted } = await supabase
      .from("group_members")
      .insert({
        group_id: group.id,
        user_id: selectedUserId,
        group_role: selectedRole,
      })
      .select("id, user_id, group_role, profile:profiles(id, full_name, institution, academic_degree)")
      .single();

    if (inserted) {
      const profileObj = Array.isArray(inserted.profile)
        ? inserted.profile[0]
        : inserted.profile;
      if (profileObj) {
        setMembers((prev) => [
          ...prev,
          {
            id: inserted.id,
            user_id: inserted.user_id,
            group_role: inserted.group_role as "admin" | "member",
            profile: profileObj,
          },
        ]);
      }
      setSelectedUserId("");
      router.refresh();
    }
    setBusy(false);
  }

  async function handleToggleRole(member: GroupMemberEntry) {
    const nextRole = member.group_role === "admin" ? "member" : "admin";
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase
      .from("group_members")
      .update({ group_role: nextRole })
      .eq("id", member.id);
    if (!error) {
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, group_role: nextRole } : m))
      );
    }
  }

  async function handleRemoveMember(memberId: string) {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.from("group_members").delete().eq("id", memberId);
    if (!error) {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Abas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <Button
          variant={tab === "forum" ? "primary" : "outline"}
          size="sm"
          onClick={() => setTab("forum")}
        >
          Fórum do Grupo ({topics.length})
        </Button>
        <Button
          variant={tab === "documentos" ? "primary" : "outline"}
          size="sm"
          onClick={() => setTab("documentos")}
        >
          Acervo do Grupo ({documents.length})
        </Button>
        <Button
          variant={tab === "integrantes" ? "primary" : "outline"}
          size="sm"
          onClick={() => setTab("integrantes")}
        >
          Integrantes ({members.length})
        </Button>
      </div>

      {tab === "forum" ? (
        <div className="space-y-4">
          <NewTopicForm
            categories={forumCategories}
            userId={currentUserId}
            groupId={group.id}
          />

          {topics.length > 0 ? (
            <div className="space-y-3">
              {topics.map((topic) => (
                <Card key={topic.id}>
                  <CardHeader className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-base">
                        <Link
                          href={`/forum/topico/${topic.id}`}
                          className="hover:text-navy-700"
                        >
                          {topic.title}
                        </Link>
                      </CardTitle>
                      <span className="text-xs text-slate-500">
                        {topic.reply_count} resp. • {formatRelativeBR(topic.last_activity_at)}
                      </span>
                    </div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardHeader>
                <CardDescription>
                  Nenhuma discussão aberta neste grupo ainda.
                </CardDescription>
              </CardHeader>
            </Card>
          )}
        </div>
      ) : null}

      {tab === "documentos" ? (
        <DocumentsRepository
          documents={documents}
          categories={docCategories}
          myGroups={[group]}
          quota={quota}
          currentUserId={currentUserId}
          currentRole={currentRole}
          lockedGroupId={group.id}
        />
      ) : null}

      {tab === "integrantes" ? (
        <div className="space-y-4">
          {canManageGroup ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Adicionar Integrante ao Grupo</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddMember} className="grid gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <Select
                      value={selectedUserId}
                      onChange={(e) => setSelectedUserId(e.target.value)}
                    >
                      <option value="">Selecionar pesquisador aprovado...</option>
                      {availableUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} {u.institution ? `(${u.institution})` : ""}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <Select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value as "member" | "admin")}
                  >
                    <option value="member">Integrante</option>
                    <option value="admin">Administrador do grupo</option>
                  </Select>
                  <Button type="submit" disabled={busy || !selectedUserId}>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    Incluir
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            {members.map((m) => (
              <Card key={m.id}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/perfil/${m.profile.id}`}
                      className="font-semibold text-sm text-navy-950 hover:underline"
                    >
                      {m.profile.full_name}
                    </Link>
                    <p className="text-xs text-slate-500 truncate">
                      {[m.profile.academic_degree, m.profile.institution]
                        .filter(Boolean)
                        .join(" • ") || "Pesquisador CEAD"}
                    </p>
                    <Badge
                      variant={m.group_role === "admin" ? "navy" : "outline"}
                      className="mt-1.5"
                    >
                      {m.group_role === "admin" ? "Administrador do grupo" : "Integrante"}
                    </Badge>
                  </div>

                  {canManageGroup && m.user_id !== currentUserId ? (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggleRole(m)}
                        title="Alternar papel no grupo"
                      >
                        <ShieldCheck className="h-4 w-4 text-navy-800" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveMember(m.id)}
                        title="Remover do grupo"
                      >
                        <Trash2 className="h-4 w-4 text-red-700" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
