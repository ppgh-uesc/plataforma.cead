"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { TurnstileWidget } from "@/components/security/turnstile-widget";
import { Send } from "lucide-react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_name: name,
          sender_email: email,
          subject,
          message,
          website: honeypot,
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error ?? "Não foi possível enviar a mensagem." });
      } else {
        setFeedback({
          type: "ok",
          text: "Mensagem institucional registrada com sucesso. Nossa equipe responderá pelo e-mail informado.",
        });
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
      }
    } catch {
      setFeedback({ type: "err", text: "Erro de conexão ao enviar sua mensagem." });
    } finally {
      setLoading(false);
      setTurnstileReset((prev) => prev + 1);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Campo honeypot invisível para proteção básica contra bots */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Site</label>
        <input
          id="contact-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="sender_name" className="text-xs font-semibold text-slate-700">
            Nome completo *
          </label>
          <Input
            id="sender_name"
            required
            minLength={3}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="sender_email" className="text-xs font-semibold text-slate-700">
            E-mail para resposta *
          </label>
          <Input
            id="sender_email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@instituicao.edu.br"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="subject" className="text-xs font-semibold text-slate-700">
          Assunto *
        </label>
        <Input
          id="subject"
          required
          minLength={4}
          maxLength={160}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Ex.: Parceria institucional, consulta a acervo ou evento"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="message" className="text-xs font-semibold text-slate-700">
          Mensagem *
        </label>
        <Textarea
          id="message"
          required
          minLength={10}
          maxLength={3000}
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Escreva sua solicitação ou mensagem ao CEAD..."
        />
      </div>

      {feedback ? (
        <div
          role="status"
          className={
            feedback.type === "ok"
              ? "rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
              : "rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          }
        >
          {feedback.text}
        </div>
      ) : null}

      <TurnstileWidget onTokenChange={setTurnstileToken} resetCounter={turnstileReset} />

      <Button type="submit" disabled={loading}>
        <Send className="h-4 w-4" aria-hidden="true" />
        {loading ? "Enviando..." : "Enviar Mensagem"}
      </Button>
    </form>
  );
}
