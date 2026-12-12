"use client";

import { Alegreya, Cinzel, Ma_Shan_Zheng, Pirata_One } from "next/font/google";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AppMode } from "./CameraSwitcher";
import { Emblem } from "@/components/brand/Emblem";
import { levelFor } from "@/lib/training/game";
import "./altar.css";
import { Estampa, type Scene } from "./Estampa";
import { Grove } from "./Grove";
import { volute } from "./Rhomb";

/*
 * Menú de selección: un butsudan de madera oscura en un bosque nocturno (Grove.tsx). Sus dos
 * puertas se abren y muestran tres tablas verticales: arriba una pintura viva (Estampa.tsx) y
 * abajo su explicación. Cada tabla tiene su gaveta; la de la cadena cierra la sesión.
 */
const lujo = Cinzel({ subsets: ["latin"], weight: "700" });
const pincel = Ma_Shan_Zheng({ subsets: ["latin"], weight: "400" });
const gotica = Pirata_One({ subsets: ["latin"], weight: "400" });
const lectura = Alegreya({ subsets: ["latin"], weight: "500" });

const INK = "#0c0810";

interface Leaf {
  mode: AppMode;
  art: Scene;
  title: ReactNode;
  hint: string;
  style: "lujo" | "tinta" | "corte";
  font: string;
}
const LEAVES: Leaf[] = [
  { mode: "analysis", art: "ojo", title: "Análisis", hint: "La cámara cuenta tus repeticiones y califica tu técnica.", style: "lujo", font: lujo.className },
  { mode: "routine", art: "paralela", title: "Entrenar", hint: "Rutinas a tu medida, guiadas por voz de principio a fin.", style: "tinta", font: pincel.className },
  {
    mode: "info",
   
    art: "pergamino",
    title: (
      <>
        <span className="inicial">I</span>nformación
      </>
    ),
    hint: "Tu progreso, tus récords y las medallas que has ganado.",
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

/** Cornisa curva del mueble, con el emblema al centro. */
function Cornice() {
  return (
    <div className="cornisa" aria-hidden>
      <svg viewBox="0 0 600 74" preserveAspectRatio="none">
        <path d="M4 14 C90 26 210 20 300 5 C390 20 510 26 596 14 L586 36 C500 44 400 38 300 25 C200 38 100 44 14 36 Z" fill="url(#madera-altar)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M10 20 C96 31 212 25 300 10 C388 25 504 31 590 20" fill="none" stroke="url(#oro-altar)" strokeWidth="3.4" />
        <path d="M34 39 C130 45 210 39 300 28 C390 39 470 45 566 39 L560 72 H40 Z" fill="url(#madera-altar)" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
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

/** Tirador de latón de las gavetas. */
const Pull = () => (
  <svg aria-hidden viewBox="0 0 60 30" className="tirador">
    <path d="M14 9 C14 30 46 30 46 9" fill="none" stroke={INK} strokeWidth="7.5" strokeLinecap="round" />
    <path d="M14 9 C14 30 46 30 46 9" fill="none" stroke="url(#oro-altar)" strokeWidth="4" strokeLinecap="round" />
    {[14, 46].map((x) => (
      <circle key={x} cx={x} cy="8" r="5.4" fill="url(#oro-altar)" stroke={INK} strokeWidth="1.8" />
    ))}
  </svg>
);

/** Cadena con borla: se jala para cerrar la sesión. */
const Chain = () => (
  <svg aria-hidden viewBox="0 0 24 60" className="cadena">
    {[5, 15, 25].map((y, i) => (
      <ellipse key={y} cx="12" cy={y} rx={i % 2 ? 2.4 : 4.6} ry="6.4" fill="none" stroke={INK} strokeWidth="5" />
    ))}
    {[5, 15, 25].map((y, i) => (
      <ellipse key={y} cx="12" cy={y} rx={i % 2 ? 2.4 : 4.6} ry="6.4" fill="none" stroke="url(#oro-altar)" strokeWidth="2.6" />
    ))}
    <path d="M12 31 C18 33 20 39 18 46 L20 57 H4 L6 46 C4 39 6 33 12 31 Z" fill="#a3122b" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    <path d="M6.4 45 H17.6" stroke="url(#oro-altar)" strokeWidth="3" />
    <path d="M9 48 V56 M12 48 V56 M15 48 V56" stroke="#4a0616" strokeWidth="1.2" />
  </svg>
);

/** Solo se abre despacio la primera vez; al volver de otra pantalla ya está abierto. */
let seen = false;
/** Lo que tarda una gaveta en salir antes de cambiar de pantalla. */
const PULL_MS = 340;

export function Altar({ name, xp, onPick, onLogout }: { name: string; xp: number; onPick: (mode: AppMode) => void; onLogout: () => void }) {
  const [opening, setOpening] = useState(() => !seen);
  const [pulled, setPulled] = useState<AppMode | "salir" | null>(null);
  const timer = useRef(0);
  useEffect(() => {
    const id = window.setTimeout(() => {
      seen = true;
      setOpening(false);
    }, 2400);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(timer.current);
    };
  }, []);
  const pull = (what: AppMode | "salir") => {
    if (pulled) return;
    setPulled(what);
    timer.current = window.setTimeout(() => (what === "salir" ? onLogout() : onPick(what)), PULL_MS);
  };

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
          <linearGradient id="madera-altar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7a4a2a" />
            <stop offset="0.35" stopColor="#4a2815" />
            <stop offset="1" stopColor="#210f08" />
          </linearGradient>
        </defs>
      </svg>

      <Grove />

      <header className="altar-cabeza">
        <div className="min-w-0">
          <h1 className="letra-maniobra letra-solida truncate text-[clamp(1.15rem,2.6vw,1.7rem)] leading-tight">{name}</h1>
          <p className="letra-maniobra flex items-center gap-1.5 text-base leading-tight text-[#f2cf63]" aria-label={`${xp} puntos de experiencia`}>
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4">
              <path d="M12 1 L21 9 L12 23 L3 9 Z" fill="#1d8186" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M3 9 H21 M12 1 L8 9 L12 23 L16 9 Z" fill="none" stroke="#b9f0e6" strokeWidth="1" strokeLinejoin="round" />
            </svg>
            {xp} XP
          </p>
        </div>
        <p className="letra-maniobra letra-solida shrink-0 text-[clamp(1.15rem,2.6vw,1.7rem)] leading-tight">
          Nivel <span className="text-[#f2cf63]">{levelFor(xp)}</span>
        </p>
      </header>

      <div className="altar-mueble">
        <Cornice />
        <div className="cuerpo">
          <nav className="triptico" aria-label="Menú">
            {LEAVES.map((l) => (
              <button key={l.mode} type="button" className={`hoja ${pulled === l.mode ? "jalada" : ""}`} onClick={() => pull(l.mode)}>
                <span className="lienzo">
                  <Estampa scene={l.art} />
                  <span className={`rotulo ${l.style}`}>
                    <span className={`nombre ${l.font}`}>{l.title}</span>
                    <span className={`bajada ${lectura.className}`}>{l.hint}</span>
                  </span>
                  <Fittings />
                </span>
                <span className="gaveta">
                  <span className="frente">
                    <Pull />
                  </span>
                </span>
              </button>
            ))}
          </nav>
          {opening &&
            ["izquierda", "derecha"].map((side) => (
              <div key={side} aria-hidden className={`puerta ${side}`}>
                <span className="filete" />
                <Emblem size={200} glow={false} className="mon" />
                <Fittings />
              </div>
            ))}
        </div>
        <footer className="base">
          <span aria-hidden className="pata" />
          <button type="button" className={`salida ${pulled === "salir" ? "jalada" : ""}`} onClick={() => pull("salir")}>
            <span className="frente">Cerrar sesión</span>
            <Chain />
          </button>
          <span aria-hidden className="pata" />
        </footer>
      </div>
    </main>
  );
}
