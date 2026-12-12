"use client";

import { Cinzel, Ma_Shan_Zheng, Pirata_One } from "next/font/google";
import { useEffect, useState, type ReactNode } from "react";
import type { AppMode } from "./CameraSwitcher";
import { Emblem } from "@/components/brand/Emblem";
import "./altar.css";
import { EngravedSky } from "./EngravedSky";
import { volute } from "./Rhomb";

/*
 * Menú de selección como un butsudan: un mueble de laca negra cuyas dos hojas se abren y dejan
 * ver un tríptico. Cada hoja es un botón, pintado con su propia técnica y con su propia letra.
 * En pantallas verticales las hojas se abren hacia arriba y hacia abajo (estilos en globals.css).
 */
const lujo = Cinzel({ subsets: ["latin"], weight: "700" });
const pincel = Ma_Shan_Zheng({ subsets: ["latin"], weight: "400" });
const gotica = Pirata_One({ subsets: ["latin"], weight: "400" });

const INK = "#0c0810";

interface Leaf {
  mode: AppMode;
  place: "izquierda" | "centro" | "derecha";
  art: string;
  title: ReactNode;
  hint: string;
  style: "lujo" | "tinta" | "corte";
  font: string;
}
const LEAVES: Leaf[] = [
  { mode: "analysis", place: "izquierda", art: "ojo", title: "Análisis", hint: "Valida tu técnica", style: "lujo", font: lujo.className },
  { mode: "routine", place: "centro", art: "paralela", title: "Entrenamiento", hint: "Rutinas guiadas por voz", style: "tinta", font: pincel.className },
  {
    mode: "info",
    place: "derecha",
    art: "pergamino",
    title: (
      <>
        <span className="inicial">I</span>nformación
      </>
    ),
    hint: "Tu progreso y tus medallas",
    style: "corte",
    font: gotica.className,
  },
];

/** Herraje dorado de esquina, grabado con volutas. */
function Fitting({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={`herraje ${className}`}>
      <path d="M2 2 H60 C56 7 50 8 46 12 C41 17 35 12 29 16 C22 21 23 27 17 29 C11 32 16 38 12 45 C8 50 7 56 2 60 Z" fill="url(#oro-altar)" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d={volute(15, 15, 9, 2, 0.6)} fill="none" stroke={INK} strokeWidth="1.7" strokeLinecap="round" />
      <path d={`${volute(34, 9.5, 4.6, 1.5, 2.4)} ${volute(9.5, 34, 4.6, -1.5, -0.8)}`} fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="51" cy="6.4" r="1.7" fill={INK} />
      <circle cx="6.4" cy="51" r="1.7" fill={INK} />
    </svg>
  );
}
const Fittings = () => ["", "-scale-x-100 right-0", "-scale-y-100 bottom-0", "-scale-100 right-0 bottom-0"].map((c) => <Fitting key={c} className={c} />);

/** Destellos del oro y del rubí: [x, y, tamaño, retraso]. */
const GLINTS: [number, number, number, number][] = [[46, 38, 15, 0], [22, 33, 9, 1.7], [73, 29, 8, 3.1], [62, 58, 8, 4.2]];

/** Cornisa curva del mueble, con el emblema al centro. */
function Cornice() {
  return (
    <div className="cornisa" aria-hidden>
      <svg viewBox="0 0 600 74" preserveAspectRatio="none">
        <path d="M4 14 C90 26 210 20 300 5 C390 20 510 26 596 14 L586 36 C500 44 400 38 300 25 C200 38 100 44 14 36 Z" fill="url(#laca-altar)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M10 20 C96 31 212 25 300 10 C388 25 504 31 590 20" fill="none" stroke="url(#oro-altar)" strokeWidth="3.4" />
        <path d="M34 39 C130 45 210 39 300 28 C390 39 470 45 566 39 L560 72 H40 Z" fill="url(#laca-altar)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M46 66 H554" stroke="url(#oro-altar)" strokeWidth="3" />
        {Array.from({ length: 23 }, (_, i) => 58 + i * 22).map((x) => (
          <path key={x} d={`M${x - 8} 62 a8 8 0 0 1 16 0 M${x - 4.5} 62 a4.5 4.5 0 0 1 9 0`} fill="none" stroke="url(#oro-altar)" strokeWidth="1.7" />
        ))}
      </svg>
      <span className="blason">
        <Emblem size={64} glow={false} />
      </span>
    </div>
  );
}

/** Solo se abre despacio la primera vez; al volver de otra pantalla ya está abierto. */
let seen = false;

export function Altar({ name, xp, drawers, onPick }: { name: string; xp: number; drawers: ReactNode; onPick: (mode: AppMode) => void }) {
  const [opening, setOpening] = useState(() => !seen);
  useEffect(() => {
    const id = window.setTimeout(() => {
      seen = true;
      setOpening(false); // así no se repite al girar el teléfono
    }, 2400);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <main className={`altar ${opening ? "se-abre" : ""}`}>
      <svg aria-hidden width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="oro-altar" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff0b8" />
            <stop offset="0.35" stopColor="#e6b93a" />
            <stop offset="0.7" stopColor="#a86f16" />
            <stop offset="1" stopColor="#f2cf63" />
          </linearGradient>
          <linearGradient id="laca-altar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3a2746" />
            <stop offset="0.3" stopColor="#190f20" />
            <stop offset="1" stopColor="#0b070e" />
          </linearGradient>
        </defs>
      </svg>

      <div aria-hidden className="absolute inset-0 opacity-45">
        <EngravedSky tone="vino" />
      </div>

      <header className="altar-cabeza">
        <h1 className="letra-maniobra letra-solida min-w-0 truncate text-[clamp(1.15rem,2.6vw,1.7rem)] leading-tight">Hola, {name}</h1>
        <p className="letra-maniobra flex shrink-0 items-center gap-2 text-lg leading-none text-[#f2cf63]" aria-label={`${xp} puntos de experiencia`}>
          <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5">
            <path d="M12 1 L21 9 L12 23 L3 9 Z" fill="#8a4ad0" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M3 9 H21 M12 1 L8 9 L12 23 L16 9 Z" fill="none" stroke="#e2c4ff" strokeWidth="1" strokeLinejoin="round" />
          </svg>
          {xp} XP
        </p>
      </header>

      <div className="altar-mueble">
        <Cornice />
        <nav className="triptico" aria-label="Menú">
          {LEAVES.map((l) => (
            <div key={l.mode} className={`hoja ${l.place}`}>
              <button type="button" className="tabla" onClick={() => onPick(l.mode)}>
                <span className="lienzo">
                  <picture>
                    <source media="(orientation: portrait)" srcSet={`/arte/menu/${l.art}-ancho.webp`} />
                    {/* La pintura cambia de encuadre con la orientación de la pantalla. */}
                    <img src={`/arte/menu/${l.art}.webp`} alt="" draggable={false} />
                  </picture>
                  {l.style === "lujo" &&
                    GLINTS.map(([x, y, s, d]) => (
                      <i key={x} aria-hidden className="destello" style={{ "--x": x, "--y": y, "--t": s, animationDelay: `${d}s` } as React.CSSProperties} />
                    ))}
                  <span className={`rotulo ${l.style}`}>
                    <span className={`nombre ${l.font}`}>{l.title}</span>
                    <span className={`bajada ${l.font}`}>{l.hint}</span>
                  </span>
                </span>
                <Fittings />
              </button>
              {l.place !== "centro" && (
                <div aria-hidden className="reverso">
                  <span className="filete" />
                  <Emblem size={200} glow={false} className="mon" />
                  <Fittings />
                </div>
              )}
            </div>
          ))}
        </nav>
        <footer className="zocalo">{drawers}</footer>
      </div>
    </main>
  );
}
