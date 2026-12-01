import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Profile, RoleSlug } from "@/types/database";

export interface AuthenticatedContext {
  userId: string;
  email: string;
  profile: Profile & { role_slug: RoleSlug };
}

export async function getCurrentSessionProfile(): Promise<AuthenticatedContext | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*, role:roles(*)")
    .eq("id", user.id)
    .maybeSingle();

  if (!profileData) return null;

  const roleObj = Array.isArray(profileData.role)
    ? profileData.role[0]
    : profileData.role;
  const roleSlug = (roleObj?.slug ?? "usuario") as RoleSlug;

  return {
    userId: user.id,
    email: user.email ?? profileData.email,
    profile: {
      ...(profileData as Profile),
      role: roleObj,
      role_slug: roleSlug,
    },
  };
}

export async function requireApprovedUser(): Promise<AuthenticatedContext> {
  if (!isSupabaseConfigured()) {
    redirect("/login?erro=supabase-nao-configurado");
  }

  const ctx = await getCurrentSessionProfile();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.profile.status !== "approved") {
    redirect("/aguardando-aprovacao");
  }
  return ctx;
}

export async function requireModeratorOrAdmin(): Promise<AuthenticatedContext> {
  const ctx = await requireApprovedUser();
  if (ctx.profile.role_slug !== "administrador" && ctx.profile.role_slug !== "moderador") {
    redirect("/dashboard?erro=sem-permissao");
  }
  return ctx;
}

export async function requireAdmin(): Promise<AuthenticatedContext> {
  const ctx = await requireApprovedUser();
  if (ctx.profile.role_slug !== "administrador") {
    redirect("/dashboard?erro=somente-administrador");
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
      redirect("/login?erro=mfa-necessario&next=/admin");
    }
  } catch (err) {
    // Re-throw Next.js redirects; only ignore unexpected client errors
    if (err instanceof Error && err.message === "NEXT_REDIRECT") {
      throw err;
    }
    const maybeDigest = (err as { digest?: string } | null)?.digest;
    if (typeof maybeDigest === "string" && maybeDigest.startsWith("NEXT_REDIRECT")) {
      throw err;
    }
  }

  return ctx;
}

export async function recordAuditLog(params: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}) {
  if (!isSupabaseConfigured()) return;
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.from("audit_logs").insert({
      actor_id: params.actorId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      details: params.details ?? {},
    });
  } catch {
    // Registro de auditoria não deve interromper o fluxo se houver falha transitória
  }
}
