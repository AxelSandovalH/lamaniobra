"use client";

import { Alegreya, Cinzel, Ma_Shan_Zheng, Pirata_One } from "next/font/google";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AppMode } from "./CameraSwitcher";
import { levelFor } from "@/lib/training/game";
import "./altar.css";
import { Estampa, type Scene } from "./Estampa";
import { Grove } from "./Grove";
import { warmOcaso } from "./Ocaso";
import { warmVigilia } from "./Vigilia";
import { useDive } from "./useDive";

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

/** Pieza pintada del mueble (tools/arte/mueble.py). */
const Pieza = ({ name, className }: { name: string; className: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- adornos ya optimizados
  <img src={`/arte/menu/${name}.webp`} alt="" draggable={false} className={className} />
);
const Fittings = () => ["", "-scale-x-100 right-0", "-scale-y-100 bottom-0", "-scale-100 right-0 bottom-0"].map((c) => <Pieza key={c} name="esquina" className={`herraje ${c}`} />);

/** Cornisa curva del mueble, con el emblema al centro. */
const Cornice = () => (
  <div className="cornisa" aria-hidden>
    <picture>
      <source media="(orientation: portrait)" srcSet="/arte/menu/cornisa.webp" />
      <Pieza name="cornisa-ancha" className="techo" />
    </picture>
    <Pieza name="emblema" className="blason" />
  </div>
);

/** Solo se abre despacio la primera vez; al volver de otra pantalla ya está abierto. */
let seen = false;
/** Lo que tarda una gaveta en salir antes de cambiar de pantalla. */
const PULL_MS = 340;

export function Altar({ name, xp, onPick, onLogout }: { name: string; xp: number; onPick: (mode: AppMode) => void; onLogout: () => void }) {
  const [opening, setOpening] = useState(() => !seen);
  const [pulled, setPulled] = useState<AppMode | "salir" | null>(null);
  const timer = useRef(0);
  const root = useRef<HTMLElement>(null);
  const { dive, enter, diving } = useDive(root);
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
  // El mar de Entrenar se va cargando mientras se mira el menú.
  useEffect(() => void Promise.all([warmOcaso(), warmVigilia()]).catch(() => {}), []);
  const pull = (what: AppMode | "salir") => {
    if (pulled) return;
    setPulled(what);
    timer.current = window.setTimeout(() => {
      if (what === "salir") onLogout();
      // Análisis y Entrenar no cambian de pantalla: se entra a su pintura.
      else if (what === "analysis") enter("ojo", () => onPick(what));
      else if (what === "routine") enter("paralela", () => onPick(what));
      else onPick(what);
    }, PULL_MS);
  };

  return (
    <main ref={root} className={`altar ${opening ? "se-abre" : ""} ${diving ? "adentro" : ""}`}>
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
                  <Estampa scene={l.art} dive={dive} />
                  <span className={`rotulo ${l.style}`}>
                    <span className={`nombre ${l.font}`}>{l.title}</span>
                    <span className={`bajada ${lectura.className}`}>{l.hint}</span>
                  </span>
                  <Fittings />
                </span>
                <span className="gaveta">
                  <span className="frente">
                    <Pieza name="tirador" className="tirador" />
                  </span>
                </span>
              </button>
            ))}
          </nav>
          {opening &&
            ["izquierda", "derecha"].map((side) => (
              <div key={side} aria-hidden className={`puerta ${side}`}>
                <Pieza name="emblema" className="mon" />
              </div>
            ))}
        </div>
        <footer className="base">
          <Pieza name="pata" className="pata" />
          <button type="button" className={`salida ${pulled === "salir" ? "jalada" : ""}`} onClick={() => pull("salir")}>
            <span className={`frente ${lujo.className}`}>
              <span className="letrero">Cerrar sesión</span>
            </span>
            <Pieza name="cadena" className="cadena" />
          </button>
          <Pieza name="pata" className="pata" />
        </footer>
        <span aria-hidden className="hierba" />
      </div>
      <span aria-hidden className="resplandor" />
    </main>
  );
}
