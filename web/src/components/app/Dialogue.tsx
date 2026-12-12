"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { volute } from "./Rhomb";

const INK = "#0c0810";
/** Milisegundos por letra, y cuánto se espera antes de llamar la atención. */
const PACE = 24;
const PATIENCE = 3500;

/** Marco del cuadro, con el mismo grabado de los campos del login pero a la medida de la pantalla. */
function Frame() {
  const id = useId();
  const ref = useRef<SVGSVGElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const observer = new ResizeObserver(() => setSize({ w: svg.clientWidth, h: svg.clientHeight }));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const body = `M30 16 L${w - 8} 16 Q${w - 3} 16 ${w - 3} 22 L${w - 3} ${h - 34} L${w - 30} ${h - 4} L10 ${h - 4} Q4 ${h - 4} 4 ${h - 10} L4 44 Z`;
  // Contorno violeta: sube por la izquierda, corta la esquina y se ensancha en la pestaña del nombre.
  const frame = `M0 ${h * 0.72} L0 38 L34 0 L150 0 Q155 0 157 4 L164 14 C170 22 178 20 190 20 L${w * 0.8} 20 L${w * 0.8 - 8} 26 L44 26 L9 55 L9 ${h * 0.72 - 12} Z`;
  const puffs = [
    [w - 14, 30, 22],
    [w - 42, 14, 18],
    [w + 2, 58, 17],
    [16, h - 10, 19],
    [42, h + 2, 15],
    [4, h - 36, 14],
  ];
  return (
    <svg ref={ref} aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
      {w > 0 && (
        <>
          <defs>
            {[["a", 4, 3.4], ["b", 19, 2.2]].map(([key, seed, scale]) => (
              <filter key={key} id={`${id}${key}`} x="-5%" y="-15%" width="110%" height="130%">
                <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={seed} />
                <feDisplacementMap in="SourceGraphic" scale={scale} xChannelSelector="R" yChannelSelector="G" />
              </filter>
            ))}
            <linearGradient id={`${id}t`} x1="0" y1="0" x2="0.6" y2="1">
              <stop offset="0" stopColor="#3d0a1f" />
              <stop offset="1" stopColor="#1c0718" />
            </linearGradient>
            <linearGradient id={`${id}v`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#a864ee" />
              <stop offset="1" stopColor="#7a33c2" />
            </linearGradient>
            <clipPath id={`${id}c`}>
              <path d={body} />
            </clipPath>
          </defs>
          <g strokeLinejoin="round" strokeLinecap="round">
            <path d={body} fill={INK} stroke={INK} strokeWidth="6" filter={`url(#${id}a)`} />
            <g filter={`url(#${id}b)`}>
              <path d={body} fill={`url(#${id}t)`} />
              <g clipPath={`url(#${id}c)`} fill="none">
                {puffs.map(([x, y, r], i) => (
                  <g key={i} stroke={INK}>
                    <circle cx={x} cy={y} r={r} fill="#8f1029" strokeWidth="1.7" />
                    {i % 3 === 0 ? (
                      <path d={volute(x, y, r * 0.9, i ? -2.6 : 2.6, i)} strokeWidth="1.4" />
                    ) : (
                      [0.74, 0.5, 0.27].map((q) => <circle key={q} cx={x} cy={y + r * (1 - q) * 0.85} r={r * q} strokeWidth="1" />)
                    )}
                  </g>
                ))}
                <path d={body} stroke="#b52a45" strokeWidth="2.6" opacity="0.7" />
              </g>
              <path d={frame} fill={`url(#${id}v)`} stroke={INK} strokeWidth="2.2" />
              <path d={`M4 ${h * 0.6} L4 41 L36 4 L146 4`} fill="none" stroke="#d2a4ff" strokeWidth="1.8" opacity="0.85" />
              {/* Pinceladas turquesa bajo el contorno */}
              {Array.from({ length: 5 }, (_, i) => (
                <path key={i} d={`M${196 + i * 15} 25 q7 -1 9 1 q-3 7 -8 10 q-6 1 -9 -1 q6 -4 8 -10 Z`} fill="var(--color-turquesa)" stroke={INK} strokeWidth="1.3" />
              ))}
            </g>
          </g>
        </>
      )}
    </svg>
  );
}

/** El texto completo ocupa su sitio desde el principio; las letras solo se van mostrando. */
function Line({ text, shown }: { text: string; shown: number }) {
  const parts = text.split("*");
  return parts.map((part, i) => {
    const start = parts.slice(0, i).join("").length;
    const cut = Math.max(0, Math.min(part.length, shown - start));
    return (
      <span key={i} className={i % 2 ? "font-bold text-turquesa-claro" : ""}>
        {part.slice(0, cut)}
        <span className="opacity-0">{part.slice(cut)}</span>
      </span>
    );
  });
}

/**
 * Diálogo de videojuego: se avanza tocando cualquier parte de la pantalla (o con Enter, espacio o
 * flecha). El primer toque completa el texto si todavía se está escribiendo.
 */
export function Dialogue({ speaker, lines, lastLabel, onDone }: { speaker: string; lines: readonly string[]; lastLabel: string; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const plain = lines[index].replaceAll("*", "");
  const complete = shown >= plain.length;
  const last = index === lines.length - 1;

  useEffect(() => {
    if (complete) {
      const id = window.setTimeout(() => setWaiting(true), PATIENCE);
      return () => window.clearTimeout(id);
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Pausa breve tras cada punto o coma, como al hablar.
    const pause = /[.,:]/.test(plain[shown - 1] ?? "") ? 170 : PACE;
    const id = window.setTimeout(() => setShown(still ? plain.length : shown + 1), still ? 0 : pause);
    return () => window.clearTimeout(id);
  }, [complete, plain, shown]);

  const advance = useCallback(() => {
    setWaiting(false);
    if (!complete) setShown(plain.length);
    else if (last) onDone();
    else {
      setIndex(index + 1);
      setShown(0);
    }
  }, [complete, plain, last, index, onDone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !["Enter", " ", "ArrowRight"].includes(e.key)) return;
      // Sobre un botón, Enter y espacio ya hacen su propio clic.
      if (e.key !== "ArrowRight" && (e.target as HTMLElement).closest?.("button")) return;
      e.preventDefault();
      advance();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance]);

  return (
    <div className="absolute inset-0 cursor-pointer touch-manipulation select-none" onClick={advance}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDone();
        }}
        className="rombo-letra absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] px-3 py-2 text-lg tracking-wide text-zinc-100 [text-shadow:0_1px_4px_rgb(12_8_16/0.95)] hover:text-white"
      >
        Saltar
      </button>

      <div className="dialogo absolute inset-x-3 bottom-[max(2.5dvh,env(safe-area-inset-bottom))] mx-auto max-w-[46rem]">
        <Frame />
        <p className="rombo-letra absolute left-[42px] top-[3px] text-[17px] leading-[20px] text-[#08030c]">{speaker}</p>
        <div className="relative flex min-h-[12.5rem] flex-col justify-between px-6 pb-3 pt-11 sm:min-h-[10rem] sm:px-9">
          <p aria-hidden className="text-[1.06rem] leading-[1.45] text-white sm:text-xl sm:leading-[1.45]">
            <Line text={lines[index]} shown={shown} />
          </p>
          <p aria-live="polite" className="sr-only">
            {plain}
          </p>
          <div className="mt-2 flex items-center justify-between pl-8">
            <span aria-hidden className="flex gap-2">
              {lines.map((_, i) => (
                <span key={i} className={`h-1.5 w-1.5 rotate-45 ${i === index ? "bg-dorado" : i < index ? "bg-turquesa" : "bg-white/25"}`} />
              ))}
            </span>
            {/* El clic sube a la pantalla completa, que es la que avanza. */}
            <button
              type="button"
              className={`continuar rombo-letra mr-3 flex items-center gap-1.5 px-2 py-1 text-[15px] tracking-wide text-turquesa-claro outline-none transition-opacity duration-300 focus-visible:underline ${complete ? "" : "opacity-40"} ${waiting ? "llama" : ""}`}
            >
              {last ? lastLabel : "Continuar"}
              <svg aria-hidden viewBox="0 0 12 12" className="h-3 w-3 fill-current">
                <path d="M2 1 L11 6 L2 11 L4.5 6 Z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
