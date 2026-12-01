"use client";

import { useState } from "react";
import { Lock, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { TurnstileWidget } from "@/components/security/turnstile-widget";

interface DownloadRequestModalProps {
  targetType: "document" | "point_image";
  targetId: string;
  targetTitle: string;
  onClose: () => void;
}

export function DownloadRequestModal({
  targetType,
  targetId,
  targetTitle,
  onClose,
}: DownloadRequestModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [institution, setInstitution] = useState("");
  const [justification, setJustification] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/atlas/request-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_type: targetType,
          document_id: targetType === "document" ? targetId : null,
          point_id: targetType === "point_image" ? targetId : null,
          requester_name: name,
          requester_email: email,
          requester_institution: institution,
          justification,
          turnstileToken,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json.error ?? "Erro ao registrar solicitação." });
        setTurnstileReset((prev) => prev + 1);
      } else {
        setFeedback({
          type: "ok",
          text: "Solicitação enviada à coordenação do CEAD! Após aprovação, você receberá o link/liberação para download.",
        });
      }
    } catch {
      setFeedback({ type: "err", text: "Falha de conexão ao enviar pedido." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-navy-950">
            <Lock className="h-4 w-4 text-navy-800" aria-hidden="true" />
            <h3 className="font-serif text-base font-semibold">
              Solicitar Autorização de Download
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <p className="rounded bg-navy-50 px-3 py-2 text-xs text-navy-900">
            Item solicitado: <strong>{targetTitle}</strong>
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Nome completo *</label>
              <Input
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">E-mail *</label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="pesquisador@universidade.edu.br"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Instituição / Vínculo acadêmico
            </label>
            <Input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Universidade, grupo de pesquisa ou arquivo"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">
              Finalidade e justificativa da pesquisa *
            </label>
            <Textarea
              required
              minLength={10}
              rows={3}
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              placeholder="Descreva brevemente como o material será utilizado..."
            />
          </div>

          {feedback ? (
            <div
              className={
                feedback.type === "ok"
                  ? "rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900"
                  : "rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
              }
            >
              {feedback.text}
            </div>
          ) : null}

          {feedback?.type !== "ok" ? (
            <TurnstileWidget onTokenChange={setTurnstileToken} resetCounter={turnstileReset} />
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Fechar
            </Button>
            {feedback?.type !== "ok" ? (
              <Button type="submit" disabled={submitting}>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {submitting ? "Enviando..." : "Enviar Solicitação"}
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
