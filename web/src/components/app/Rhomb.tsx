"use client";

import { useId, type InputHTMLAttributes } from "react";
import { EdgeFlame, type FlamePaint } from "./EdgeFlame";

/*
 * Campos y botón del login, en romboide. Todo se dibuja en un lienzo de 460 × 130:
 * el romboide lleva el texto y su contorno lo abraza por la izquierda y por arriba,
 * donde se ensancha en una pestaña con el nombre del campo. El botón es la misma
 * pieza girada media vuelta: el contorno queda abajo y a la derecha.
 *
 * El trazo es de grabado, como las nubes del fondo: línea de tinta irregular, volutas en
 * las esquinas y hebras que siguen la forma.
 */
const INK = "#0c0810";
const BODY = "M94 44 L450 44 Q455 44 452 49 L403 122 Q400 126 395 126 L40 126 Q34 126 37 121 L86 48 Q89 44 94 44 Z";
const FRAME =
  "M2 126 L78 12 Q82 6 90 6 L449 6 Q454 6 454 11 L454 33 Q454 38 449 38 L304 38 C288 38 292 30 284 24 C279 19 274 18 266 18 L97 18 Q92 18 89 22 L20 126 Z";
/** Fondo oscuro entre el contorno y el romboide. */
const GAP = "M16 126 L90 14 L290 14 L304 34 L454 34 L454 50 L91 50 L40 126 Z";
const SLOPE = 80 / 120;

const n = (v: number) => v.toFixed(1);

/** Uniones entre contorno y romboide, como pinceladas: por la subida o por el tramo horizontal. */
const RISING = Array.from({ length: 6 }, (_, i) => {
  const y = 52 + i * 12.4;
  const x = 18 + (126 - y) * SLOPE;
  const b = 3.4 + (i % 3) * 0.8;
  return `M${n(x)} ${n(y + 2)} C${n(x + 5)} ${n(y - b * 0.5)} ${n(x + 12)} ${n(y - 1)} ${n(x + 20)} ${n(y + 1)} C${n(x + 14)} ${n(y + b + 2)} ${n(x + 5)} ${n(y + b + 3)} ${n(x - 4)} ${n(y + 6)} Z`;
}).join(" ");
const LEVEL = Array.from({ length: 9 }, (_, i) => {
  const x = 112 + i * 18.2;
  const b = 7.5 + ((i * 2) % 3) * 1.3;
  return `M${n(x)} 15 C${n(x + b * 0.6)} 14 ${n(x + b)} 15 ${n(x + b + 1)} 16 C${n(x + b)} 28 ${n(x - 5)} 32 ${n(x - 8)} 47 L${n(x - 17)} 47 C${n(x - 15)} 34 ${n(x - 3)} 30 ${n(x)} 15 Z`;
}).join(" ");

/** Espiral de tinta. `turns` negativo la enrosca al revés. */
export function volute(x: number, y: number, r: number, turns: number, from: number) {
  const steps = 46;
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const a = from + s * turns * Math.PI * 2;
    const q = r * (1 - s) ** 0.85;
    d += `${i ? "L" : "M"}${n(x + Math.cos(a) * q)} ${n(y + Math.sin(a) * q)} `;
  }
  return d;
}

/** Nubecillas de las esquinas del romboide: [x, y, radio, es voluta]. De atrás hacia adelante. */
const PUFFS: [number, number, number, boolean][] = [
  [438, 62, 17, false], [424, 82, 18, false], [410, 101, 18, false], [440, 48, 15, true],
  [392, 112, 19, true], [366, 124, 15, false], [344, 130, 12, false], [412, 122, 14, false],
  [46, 120, 15, true], [64, 126, 11, false], [60, 104, 9, false], [78, 130, 8, false],
];
/** Hebras que corren junto al borde izquierdo y por arriba del romboide. */
const STRANDS = [0, 1, 2, 3].map((i) => {
  const o = i * 3.6;
  return `M${n(66 + o * 1.7)} ${n(96 - i * 2)} C${n(78 + o)} ${n(78 - i)} ${n(88 + o)} ${n(54 + o)} ${n(112 + o * 2)} ${n(49 + o)} C${n(170)} ${n(45 + o * 1.5)} ${n(220 - i * 14)} ${n(56 + o * 0.4)} ${n(300 - i * 34)} ${n(48 + o * 0.6)}`;
}).join(" ");

interface Tones {
  body: [string, string];
  /** Nubecillas y hebras del romboide. */
  puff: string;
  strand: string;
  frame: [string, string];
  vein: string;
}
const WINE: Tones = { body: ["#7c0b20", "#4a0411"], puff: "#8f1029", strand: "#b52a45", frame: ["#7a33c2", "#a864ee"], vein: "#d2a4ff" };
const TEAL: Tones = { body: ["#35c4b3", "#1f9387"], puff: "#25a596", strand: "#8debdd", frame: ["#2a0648", "#45107a"], vein: "#8a4bc9" };

/** La pieza completa, en tinta y color. */
function Engraving({ tones, rising, level, turned }: { tones: Tones; rising: boolean; level: boolean; turned?: boolean }) {
  const id = useId();
  return (
    <svg viewBox="0 0 460 130" aria-hidden className="absolute inset-0 h-full w-full overflow-visible [will-change:transform]">
      <defs>
        {/* Pulso de mano: la tinta y el color se mueven distinto, así la línea cambia de grosor. */}
        {[["a", 4, 3.4], ["b", 19, 2.2]].map(([key, seed, scale]) => (
          <filter key={key} id={`${id}${key}`} x="-15%" y="-30%" width="130%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={seed} />
            <feDisplacementMap in="SourceGraphic" scale={scale} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tones.body[0]} />
          <stop offset="1" stopColor={tones.body[1]} />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={tones.frame[0]} />
          <stop offset="1" stopColor={tones.frame[1]} />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={`${id}f`}>
          <path d={FRAME} />
        </clipPath>
      </defs>
      <g transform={turned ? "rotate(180 230 65)" : undefined} strokeLinejoin="round" strokeLinecap="round">
        <path d={GAP} fill={INK} filter={`url(#${id}b)`} />
        <g filter={`url(#${id}a)`}>
          <path d={`${rising ? RISING : ""} ${level ? LEVEL : ""}`} fill="var(--color-turquesa)" stroke={INK} strokeWidth="1.6" />
        </g>

        {/* Romboide */}
        <path d={BODY} fill={INK} stroke={INK} strokeWidth="5" filter={`url(#${id}a)`} />
        <g filter={`url(#${id}b)`} className="rombo-cuerpo">
          <path d={BODY} fill={`url(#${id}t)`} />
          <g clipPath={`url(#${id}c)`} fill="none">
            <path d={STRANDS} stroke={tones.strand} strokeWidth="1.1" opacity="0.6" />
            {PUFFS.map(([x, y, r, curl], i) => (
              <g key={i} stroke={INK}>
                <circle cx={x} cy={y} r={r} fill={tones.puff} strokeWidth="1.7" />
                {curl ? (
                  <path d={volute(x, y, r * 0.9, i % 2 ? -2.6 : 2.6, i)} strokeWidth="1.4" />
                ) : (
                  [0.74, 0.5, 0.27].map((q) => <circle key={q} cx={x} cy={y + r * (1 - q) * 0.85} r={r * q} strokeWidth="1" />)
                )}
              </g>
            ))}
            <path d={BODY} stroke={tones.strand} strokeWidth="2.4" opacity="0.55" />
          </g>
        </g>

        {/* Contorno, con una voluta donde termina */}
        <g className="rombo-marco">
          <g fill="none" stroke={INK} filter={`url(#${id}a)`}>
            <path d={FRAME} fill={INK} strokeWidth="5" />
            <path d="M12 122 C4 132 -14 130 -14 117 C-14 107 0 106 0 115 C0 120 -6 120 -7 117" strokeWidth="9.5" />
          </g>
          <g filter={`url(#${id}b)`}>
            <path d="M12 122 C4 132 -14 130 -14 117 C-14 107 0 106 0 115 C0 120 -6 120 -7 117" fill="none" stroke={tones.frame[0]} strokeWidth="5" />
            <path d={FRAME} fill={`url(#${id}v)`} />
            <g clipPath={`url(#${id}f)`} fill="none">
              <path d="M7 130 L82 16 Q87 9.5 96 9.5 L460 9.5" stroke={tones.vein} strokeWidth="1.8" opacity="0.85" />
              <path d="M13 130 L86 20 Q90 14 98 14 L262 14 C282 14 284 22 290 28 C296 35 302 35 314 35 L460 35" stroke={INK} strokeWidth="1.3" />
              <path d={volute(301, 26, 6.5, 1.7, 2.2)} stroke={INK} strokeWidth="1.5" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export function RhombField({
  label,
  links,
  flame,
  ...input
}: {
  label: string;
  /** Dónde van las líneas que unen el contorno con el romboide. */
  links: "rising" | "level";
  flame: FlamePaint;
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="rombo group relative aspect-[460/130] w-full">
      <EdgeFlame active={Boolean(input.value)} paint={flame} />
      <Engraving tones={WINE} rising={links === "rising"} level={links === "level"} />
      <svg viewBox="0 0 460 130" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
        <text x="381" y="29.5" textAnchor="middle" className="rombo-letra" fontSize="20" letterSpacing="0.3" fill="#08030c">
          {label}
        </text>
      </svg>
      <input
        {...input}
        aria-label={label}
        className="absolute bottom-[3%] left-[21%] right-[15%] top-[34%] bg-transparent text-[6cqw] font-semibold text-white caret-turquesa-claro outline-none [text-shadow:0_1px_3px_rgb(12_8_16/0.9)]"
      />
    </div>
  );
}

export function RhombButton({ children }: { children: string }) {
  return (
    <button type="submit" className="rombo group relative block aspect-[460/130] w-full cursor-pointer outline-none transition-transform active:scale-[0.985]">
      <Engraving tones={TEAL} rising level turned />
      <svg viewBox="0 0 460 130" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
        <text x="226" y="63" textAnchor="middle" className="rombo-letra" fontSize="52" letterSpacing="1.5" fill="#0a0d18">
          {children}
        </text>
        <text x="82" y="115" textAnchor="middle" className="rombo-letra" fontSize="21" letterSpacing="0.6" fill="var(--color-turquesa-claro)">
          {children}
        </text>
      </svg>
      <span className="sr-only">{children}</span>
    </button>
  );
}
