"use client";

import { useEffect, useRef, useState } from "react";

const CROSSFADE_LEAD_SEC = 1.4;
const CROSSFADE_MS = 1100;
const START_OFFSET_SEC = 0.15;

export function CeadCoverVideo() {
  const videoARef = useRef<HTMLVideoElement | null>(null);
  const videoBRef = useRef<HTMLVideoElement | null>(null);
  const [activeSlot, setActiveSlot] = useState<"A" | "B">("A");
  const transitioningRef = useRef(false);
  const activeSlotRef = useRef<"A" | "B">("A");

  useEffect(() => {
    const vA = videoARef.current;
    const vB = videoBRef.current;
    if (!vA || !vB) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      vA.pause();
      vB.pause();
      return;
    }

    let timerId = 0;
    let resetTimeoutId = 0;

    const startInitial = () => {
      vA.currentTime = START_OFFSET_SEC;
      vA.play().catch(() => undefined);
      vB.currentTime = START_OFFSET_SEC;
      vB.pause();
    };

    if (vA.readyState >= 2) {
      startInitial();
    } else {
      vA.addEventListener("loadeddata", startInitial, { once: true });
    }

    const tick = () => {
      const current = activeSlotRef.current === "A" ? vA : vB;
      const next = activeSlotRef.current === "A" ? vB : vA;
      const nextSlot = activeSlotRef.current === "A" ? "B" : "A";

      if (
        !transitioningRef.current &&
        Number.isFinite(current.duration) &&
        current.duration > 3 &&
        current.currentTime >= current.duration - CROSSFADE_LEAD_SEC
      ) {
        transitioningRef.current = true;
        next.currentTime = START_OFFSET_SEC;
        next.play().catch(() => undefined);
        activeSlotRef.current = nextSlot;
        setActiveSlot(nextSlot);

        resetTimeoutId = window.setTimeout(() => {
          current.pause();
          current.currentTime = START_OFFSET_SEC;
          transitioningRef.current = false;
        }, CROSSFADE_MS + 100);
      }

      timerId = window.setTimeout(tick, 120);
    };

    timerId = window.setTimeout(tick, 200);

    return () => {
      window.clearTimeout(timerId);
      window.clearTimeout(resetTimeoutId);
    };
  }, []);

  const baseClass =
    "absolute inset-0 block h-full w-full object-cover object-center transition-opacity duration-[1100ms] ease-in-out";

  return (
    <div className="relative w-full h-[260px] sm:h-[460px] lg:h-[calc(100vh-6rem)] min-h-[260px] max-h-[820px] bg-[#edf2f5] overflow-hidden">
      <video
        ref={videoARef}
        muted
        playsInline
        preload="auto"
        poster="/brand/cead-capa.jpg"
        aria-label="Capa institucional do CEAD — Centro de Estudos do Atlântico e das Diásporas Africanas"
        className={`${baseClass} ${activeSlot === "A" ? "opacity-100 z-[2]" : "opacity-0 z-[1]"}`}
      >
        <source src="/brand/cead-capa.mp4" type="video/mp4" />
      </video>

      <video
        ref={videoBRef}
        muted
        playsInline
        preload="auto"
        poster="/brand/cead-capa.jpg"
        aria-hidden="true"
        className={`${baseClass} ${activeSlot === "B" ? "opacity-100 z-[2]" : "opacity-0 z-[1]"}`}
      >
        <source src="/brand/cead-capa.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
