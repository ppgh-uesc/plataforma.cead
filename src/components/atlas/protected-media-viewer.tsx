"use client";

import { useEffect, useRef, useState } from "react";
import { EyeOff, ShieldAlert, X } from "lucide-react";

interface ProtectedMediaViewerProps {
  title: string;
  mediaKind: "image" | "pdf";
  previewUrl: string;
  watermarkLabel?: string;
  preventCapture?: boolean;
  onClose: () => void;
}

/**
 * Visualizador com camadas anti-captura e marca d'água dinâmica:
 * - Imagens são desenhadas em <canvas> com marca d'água gravada nos pixels (sem <img src>).
 * - Bloqueia clique direito, arrastar, impressão (@media print), Ctrl+S/Ctrl+P e DevTools comuns.
 * - Oculta/embaça o conteúdo automaticamente em perda de foco, troca de aba ou tecla PrintScreen.
 */
export function ProtectedMediaViewer({
  title,
  mediaKind,
  previewUrl,
  watermarkLabel = "CEAD • Uso Restrito",
  preventCapture = true,
  onClose,
}: ProtectedMediaViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [obscured, setObscured] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [captureWarning, setCaptureWarning] = useState<string | null>(null);

  // Ativa cortina de privacidade e bloqueia atalhos de cópia/impressão/captura
  useEffect(() => {
    if (!preventCapture) return;

    const triggerShield = (reason: string) => {
      setObscured(true);
      setCaptureWarning(reason);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (e.key === "PrintScreen" || e.code === "PrintScreen") {
        e.preventDefault();
        navigator.clipboard?.writeText?.("").catch(() => undefined);
        triggerShield("Tentativa de captura de tela detectada. Conteúdo ocultado por proteção.");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ["s", "p", "u", "c"].includes(key)) {
        e.preventDefault();
        triggerShield("Salvamento, impressão e cópia estão desabilitados neste visualizador.");
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && ["s", "i", "j", "c"].includes(key)) {
        e.preventDefault();
        triggerShield("Atalho de captura ou inspeção bloqueado para material protegido.");
        return;
      }
      if (e.key === "F12") {
        e.preventDefault();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        triggerShield("Visualização pausada ao alternar de janela ou aba.");
      }
    };

    const onBlur = () => {
      triggerShield("Visualização ocultada porque a janela perdeu foco.");
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [preventCapture]);

  // Renderiza imagem diretamente no <canvas> com marca d'água embutida nos pixels
  useEffect(() => {
    if (mediaKind !== "image") return;
    let cancelled = false;
    setLoadError(null);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const maxWidth = 1100;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Marca d'água diagonal em grade gravada diretamente sobre os pixels
      const stamp = `${watermarkLabel} • ${new Date().toLocaleDateString("pt-BR")}`;
      ctx.save();
      ctx.font = "600 16px sans-serif";
      ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
      ctx.strokeStyle = "rgba(15, 37, 68, 0.35)";
      ctx.lineWidth = 2;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(-Math.PI / 6);

      for (let y = -canvas.height; y < canvas.height; y += 110) {
        for (let x = -canvas.width; x < canvas.width; x += 340) {
          ctx.strokeText(stamp, x, y);
          ctx.fillText(stamp, x, y);
        }
      }
      ctx.restore();
    };

    img.onerror = () => {
      if (!cancelled) {
        setLoadError("Não foi possível carregar a prévia protegida da imagem.");
      }
    };

    img.src = previewUrl;

    return () => {
      cancelled = true;
    };
  }, [mediaKind, previewUrl, watermarkLabel]);

  return (
    <div
      className="cead-protected-surface fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-6 select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-slate-900 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-navy-950 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-serif text-base font-semibold text-white">{title}</p>
            <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Modo Protegido: captura, impressão e download direto bloqueados
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Fechar visualizador"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative flex-1 overflow-auto flex items-center justify-center bg-slate-950 p-4">
          {loadError ? (
            <p className="text-sm text-red-300">{loadError}</p>
          ) : mediaKind === "image" ? (
            <canvas
              ref={canvasRef}
              onContextMenu={(e) => e.preventDefault()}
              className={`max-h-full max-w-full rounded border border-slate-800 transition-all ${
                obscured ? "blur-2xl opacity-10" : ""
              }`}
            />
          ) : (
            <div className="relative h-full w-full">
              <iframe
                src={`${previewUrl}#toolbar=0&navpanes=0`}
                title={title}
                className={`h-full w-full rounded bg-white transition-all ${
                  obscured ? "blur-2xl opacity-10 pointer-events-none" : ""
                }`}
              />
              {/* Camada de marca d'água transparente sobre o PDF */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
              >
                <div className="-rotate-24 text-center text-sm font-semibold uppercase tracking-widest text-navy-900/20">
                  {watermarkLabel} • VISUALIZAÇÃO PROTEGIDA
                </div>
              </div>
            </div>
          )}

          {obscured ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center space-y-3">
              <EyeOff className="h-10 w-10 text-amber-400" aria-hidden="true" />
              <p className="font-serif text-lg font-semibold text-white">
                Conteúdo protegido ocultado
              </p>
              <p className="max-w-md text-xs text-slate-300">
                {captureWarning ??
                  "Este material possui restrição de captura e só pode ser baixado mediante autorização da coordenação do CEAD."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setObscured(false);
                  setCaptureWarning(null);
                }}
                className="rounded-md bg-navy-700 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-600 cursor-pointer"
              >
                Retomar Visualização
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
