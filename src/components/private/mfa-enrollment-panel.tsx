"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Copy, KeyRound, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface VerifiedFactor {
  id: string;
  friendly_name?: string;
  created_at?: string;
}

interface PendingEnrollment {
  factorId: string;
  qrCodeSrc: string;
  secret: string;
}

export function MfaEnrollmentPanel() {
  const [factors, setFactors] = useState<VerifiedFactor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingEnrollment | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadFactors = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) {
        setFeedback({ type: "err", text: "Não foi possível verificar os fatores 2FA." });
        return;
      }
      const verified = (data?.totp ?? []).filter((f) => f.status === "verified");
      setFactors(verified);
    } catch {
      setFeedback({ type: "err", text: "Serviço de autenticação indisponível." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  async function handleStartEnrollment() {
    setBusy(true);
    setFeedback(null);
    setCode("");
    try {
      const supabase = getSupabaseBrowserClient();
      // Remove fatores pendentes não verificados para evitar conflito de friendlyName
      const existing = await supabase.auth.mfa.listFactors();
      const unverified = (existing.data?.all ?? []).filter(
        (f) => f.factor_type === "totp" && f.status !== "verified"
      );
      for (const oldFactor of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: oldFactor.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Autenticador CEAD",
      });

      if (error || !data) {
        setFeedback({
          type: "err",
          text: error?.message ?? "Não foi possível gerar a chave 2FA.",
        });
        return;
      }

      const rawQr = data.totp.qr_code;
      const qrCodeSrc = rawQr.startsWith("data:")
        ? rawQr
        : `data:image/svg+xml;utf-8,${encodeURIComponent(rawQr)}`;

      setPending({
        factorId: data.id,
        qrCodeSrc,
        secret: data.totp.secret,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao iniciar configuração 2FA.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!pending) return;

    const normalizedCode = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(normalizedCode)) {
      setFeedback({ type: "err", text: "Digite o código de 6 dígitos gerado pelo aplicativo." });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: pending.factorId,
        code: normalizedCode,
      });

      if (error) {
        setFeedback({
          type: "err",
          text: "Código inválido ou expirado. Confira o relógio do celular e tente o próximo código.",
        });
        return;
      }

      setPending(null);
      setCode("");
      setFeedback({
        type: "ok",
        text: "Autenticação em 2 etapas (2FA) ativada com sucesso! Nos próximos logins você informará o código do aplicativo.",
      });
      await loadFactors();
    } catch {
      setFeedback({ type: "err", text: "Falha ao validar código 2FA." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelEnrollment() {
    if (!pending) return;
    setBusy(true);
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.mfa.unenroll({ factorId: pending.factorId });
    } catch {
      // ignore cleanup error
    } finally {
      setPending(null);
      setCode("");
      setBusy(false);
    }
  }

  async function handleRemoveFactor(factorId: string) {
    const confirmed = window.confirm(
      "Tem certeza que deseja desativar a autenticação em 2 etapas (2FA) desta conta?"
    );
    if (!confirmed) return;

    setBusy(true);
    setFeedback(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        setFeedback({
          type: "err",
          text: error.message || "Para remover o 2FA, entre novamente com o código 2FA atual.",
        });
        return;
      }
      setFeedback({ type: "ok", text: "Autenticação em 2 etapas removida." });
      await loadFactors();
    } catch {
      setFeedback({ type: "err", text: "Erro ao remover 2FA." });
    } finally {
      setBusy(false);
    }
  }

  async function handleCopySecret(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  }

  const hasActive2FA = factors.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex items-start gap-3">
          {hasActive2FA ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          )}
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-navy-950">
                Autenticação em Duas Etapas (TOTP)
              </p>
              <Badge variant={hasActive2FA ? "navy" : "outline"}>
                {loading ? "Verificando..." : hasActive2FA ? "Ativo" : "Não configurado"}
              </Badge>
            </div>
            <p className="text-xs text-slate-600">
              Recomendado especialmente para administradores e moderadores. Compatível com Google
              Authenticator, Authy ou Microsoft Authenticator.
            </p>
          </div>
        </div>

        {!loading && !hasActive2FA && !pending ? (
          <Button type="button" onClick={handleStartEnrollment} disabled={busy}>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {busy ? "Gerando QR Code..." : "Ativar 2FA"}
          </Button>
        ) : null}
      </div>

      {pending ? (
        <form
          onSubmit={handleVerifyEnrollment}
          className="space-y-4 rounded-lg border border-navy-200 bg-navy-50/40 p-4"
        >
          <div className="grid gap-4 sm:grid-cols-[176px_1fr] items-center">
            <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-md border border-slate-200 bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pending.qrCodeSrc}
                alt="QR Code para aplicativo autenticador 2FA"
                className="h-40 w-40"
              />
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-navy-950">
                  1. Escaneie o QR Code no aplicativo autenticador
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Ou insira manualmente esta chave secreta no aplicativo:
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="rounded bg-white px-2.5 py-1 text-xs font-mono text-slate-800 border border-slate-200 break-all">
                    {pending.secret}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopySecret(pending.secret)}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="mfa-verify-code" className="text-xs font-semibold text-navy-950">
                  2. Digite o código de 6 dígitos gerado *
                </label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="mfa-verify-code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    className="w-36 text-center font-mono tracking-widest"
                  />
                  <Button type="submit" disabled={busy || code.length !== 6}>
                    {busy ? "Confirmando..." : "Confirmar e Ativar"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelEnrollment}
                    disabled={busy}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </form>
      ) : null}

      {hasActive2FA ? (
        <div className="space-y-2">
          {factors.map((factor) => (
            <div
              key={factor.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2 text-emerald-950">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span className="font-semibold">
                  {factor.friendly_name || "Aplicativo Autenticador"}
                </span>
                {factor.created_at ? (
                  <span className="text-emerald-800">
                    (ativado em {new Date(factor.created_at).toLocaleDateString("pt-BR")})
                  </span>
                ) : null}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleRemoveFactor(factor.id)}
                disabled={busy}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Desativar
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      {feedback ? (
        <div
          role="status"
          className={
            feedback.type === "ok"
              ? "rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900"
              : "rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800"
          }
        >
          {feedback.text}
        </div>
      ) : null}
    </div>
  );
}
