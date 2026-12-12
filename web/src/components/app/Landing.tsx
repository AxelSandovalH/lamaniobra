"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CoinEmblem } from "@/components/brand/CoinEmblem";
import { AuraBackground } from "./AuraBackground";
import { DustField } from "./DustField";
import { EngravedSky } from "./EngravedSky";
import { spaceRipple } from "./spaceRipple";

/**
 * Pantalla de inicio: la oscuridad de los ojos cerrados, que cruzan nubes grabadas con los colores
 * de los chakras, con la moneda al centro. Start (clic, toque, Enter o espacio) lleva al login.
 */
export function Landing({ onStart }: { onStart: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const started = useRef(false);
  const root = useRef<HTMLElement>(null);

  // Una gota cae, el espacio ondula y barre la pantalla; en negro, se entra.
  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && root.current && spaceRipple(root.current, onStart)) return;
    setLeaving(true);
    window.setTimeout(onStart, still ? 0 : 750);
  }, [onStart]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start]);

  return (
    <main ref={root} className="letra-maniobra relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden bg-[#161617] px-6 py-[4.5dvh] text-center">
      <AuraBackground />
      <EngravedSky />
      <DustField />

      <p className="letra-solida relative text-base tracking-[0.32em] sm:text-lg"><span data-letra>Calistenia con IA</span></p>

      <div className="relative flex flex-col items-center gap-[2.5dvh]">
        {/* Resplandor propio de la moneda */}
        <div
          aria-hidden
          data-halo
          className="pointer-events-none absolute left-1/2 top-[38%] aspect-square w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(226,170,80,0.20) 0%, rgba(140,70,200,0.09) 38%, transparent 66%)" }}
        />
        <div className="relative" style={{ animation: "flotar 7s ease-in-out infinite" }}>
          <CoinEmblem size={340} />
        </div>
        {/* \ue000 es la A final de la fuente, la que se prolonga en hoja. */}
        <h1 aria-label="La Maniobra" className="letra-solida relative whitespace-nowrap text-[min(13.2vw,8rem,19dvh)] leading-none">
          <span aria-hidden data-letra>{"La Maniobr\ue000"}</span>
        </h1>
      </div>

      <div className="relative flex flex-col items-center gap-[3dvh]">
        <button type="button" onClick={start} className={`fantasma px-10 py-4 ${leaving ? "se-va" : ""}`}>
          <span className="block whitespace-nowrap text-[clamp(1.6rem,7vw,2.5rem)] leading-tight tracking-[0.08em]" data-letra>Presiona Start</span>
        </button>
        <p className="letra-solida text-sm tracking-[0.2em]"><span data-letra>© 2026 la Maniobra · v0.1</span></p>
      </div>
    </main>
  );
}
