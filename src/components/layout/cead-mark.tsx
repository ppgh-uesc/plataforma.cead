import { cn } from "@/lib/utils";

export function CeadMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-0.5 shrink-0 overflow-hidden",
        className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/cead-logo.png"
        alt="Logotipo do CEAD UESC"
        className="h-full w-full object-contain"
      />
    </span>
  );
}
