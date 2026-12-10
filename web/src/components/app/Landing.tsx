"use client";

import { useEffect, useMemo } from "react";
import { CoinEmblem } from "@/components/brand/CoinEmblem";

/** Destellos de fondo con posiciones fijas (iguales en servidor y navegador). */
function stars(n: number) {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: n }, () => ({
    left: `${(rnd() * 100).toFixed(2)}%`,
    top: `${(rnd() * 100).toFixed(2)}%`,
    size: 1 + Math.round(rnd() * 2),
    delay: `${(rnd() * 3).toFixed(2)}s`,
    duration: `${(2 + rnd() * 3).toFixed(2)}s`,
  }));
}

/**
 * Pantalla de inicio estilo videojuego: el nombre, la moneda 3D girando y "Presiona Start".
 * Start (clic, toque, Enter o espacio) lleva al login.
 */
export function Landing({ onStart }: { onStart: () => void }) {
  const field = useMemo(() => stars(46), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStart]);

  return (
    <main className="relative flex h-dvh w-full flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-violeta via-[#4f0533] to-carmesi px-6 py-10 text-center">
      {/* Destellos */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {field.map((s, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-dorado"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animation: `centellear ${s.duration} ease-in-out ${s.delay} infinite`,
            }}
          />
        ))}
      </div>
      {/* Halo detrás de la moneda */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(168,85,247,0.35) 0%, rgba(230,194,0,0.12) 35%, transparent 70%)" }}
      />

      <header className="relative">
        <p className="text-xs font-bold uppercase tracking-[0.5em] text-turquesa">Calistenia con IA</p>
      </header>

      <div className="relative flex flex-col items-center gap-2">
        <div style={{ animation: "flotar 4s ease-in-out infinite" }}>
          <CoinEmblem size={300} />
        </div>
        <h1
          className="text-5xl font-black uppercase tracking-tight text-white sm:text-6xl"
          style={{ textShadow: "0 3px 0 #6f0009, 0 0 24px rgba(230,194,0,0.45)" }}
        >
          La Maniobra
        </h1>
      </div>

      <div className="relative flex flex-col items-center gap-6">
        <button
          type="button"
          onClick={onStart}
          autoFocus
          className="rounded-2xl border-2 border-dorado bg-azul/70 px-10 py-4 text-2xl font-black uppercase tracking-[0.25em] text-dorado shadow-[0_0_30px_rgba(230,194,0,0.3)] outline-none transition hover:bg-azul focus-visible:ring-4 focus-visible:ring-turquesa/60 active:scale-95"
        >
          <span style={{ animation: "parpadeo 1.1s steps(1) infinite" }}>Presiona Start</span>
        </button>
        <p className="text-[11px] uppercase tracking-[0.3em] text-zinc-300/70">© 2026 La Maniobra · v0.1</p>
      </div>
    </main>
  );
}
