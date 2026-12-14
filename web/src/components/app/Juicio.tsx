"use client";

import { Alegreya } from "next/font/google";
import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { climbTo, lookAt, Vigilia } from "./Vigilia";
import "./travesia.css";
import "./juicio.css";

const lectura = Alegreya({ subsets: ["latin"], weight: "700" });

interface CloudOption {
  id: string;
  title: string;
  hint: string;
}

/** Lo que tardan las nubes en quedar atrás antes de que lleguen las siguientes. */
const PASS_MS = 560;

/** Centro de cada nube (% del ancho y del alto) y su tamaño, de la más cercana a la más lejana. */
type Spot = readonly [x: number, y: number, size: number];
const SPOTS: Record<"p" | "w" | "l", Record<2 | 3 | 7, readonly Spot[]>> = {
  // Celular de pie
  p: {
    2: [[33, 74, 1], [69, 52, 0.84]],
    3: [[68, 80, 1], [30, 63, 0.9], [72, 47.5, 0.78]],
    7: [[72, 89, 0.94], [28, 82, 0.92], [73, 74, 0.9], [27, 67, 0.87], [73, 59.5, 0.84], [27, 52.5, 0.81], [73, 45.5, 0.78]],
  },
  // Computadora y tableta acostada
  w: {
    2: [[24, 72, 1], [71, 48, 0.84]],
    3: [[76, 77, 1], [23, 60, 0.88], [70, 42, 0.74]],
    7: [[82, 85, 0.86], [18, 79, 0.84], [80, 63, 0.81], [20, 56, 0.78], [77, 42, 0.74], [23, 34, 0.7], [84, 23, 0.67]],
  },
  // Celular acostado
  l: {
    2: [[22, 66, 1], [77, 45, 0.88]],
    3: [[80, 77, 1], [20, 62, 0.92], [78, 38, 0.82]],
    7: [[87, 81, 0.86], [13, 81, 0.86], [63, 81, 0.84], [37, 81, 0.84], [80, 50, 0.8], [20, 50, 0.8], [87, 23, 0.72]],
  },
};

/**
 * Menú de análisis, dentro de la pintura: el ojo que todo lo ve (Vigilia.tsx) pregunta qué va a
 * juzgar. Las respuestas flotan a lo largo de la escalera, de la más fácil abajo a la más difícil
 * junto al ojo. Al elegir se sube: las nubes quedan atrás y aparecen las siguientes.
 */
export function Juicio({
  step,
  climb,
  question,
  hint,
  options,
  xp,
  progress,
  onPick,
  onBack,
}: {
  /** Cambia con cada pregunta. */
  step: string;
  /** Escalón en el que se hace la pregunta. */
  climb: number;
  question: string;
  hint: string;
  /** De la más fácil a la más difícil. */
  options: readonly CloudOption[];
  xp: number;
  progress: { index: number; total: number };
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  const [way, setWay] = useState<"sube" | "baja">("sube");
  /** La pregunta cuyas nubes ya se están yendo. */
  const [gone, setGone] = useState<string | null>(null);
  const timer = useRef(0);
  const leaving = gone === step;

  const entered = useRef(false);
  useEffect(() => {
    climbTo(climb, !entered.current);
    entered.current = true;
    lookAt(null);
  }, [climb]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const go = (to: "sube" | "baja", then: () => void) => {
    if (leaving) return;
    setWay(to);
    setGone(step);
    climbTo(climb + (to === "sube" ? 2 : -2));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(
      () => {
        setGone(null);
        then();
      },
      still ? 0 : PASS_MS,
    );
  };
  const watch = (e: SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    lookAt({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  };
  const rest = () => lookAt(null);

  return (
    <main className="travesia juicio">
      <Vigilia />
      <header className="travesia-cabeza">
        <button type="button" aria-label="Regresar" onClick={() => go("baja", onBack)} className="rombo-letra regreso">
          <svg aria-hidden viewBox="0 0 12 12">
            <path d="M10 1 L1 6 L10 11 L7.5 6 Z" />
          </svg>
          Regresar
        </button>
        <p className="rombo-letra" aria-label={`${xp} puntos de experiencia`}>
          {xp} XP
        </p>
      </header>
      <div key={question} className="juicio-pregunta">
        {/* En esta letra el «¿» sale diminuto: se usa el «?» de cabeza. */}
        <h1 className="rombo-letra" aria-label={question}>
          <span aria-hidden className="mr-[0.06em] inline-block translate-y-[0.1em] rotate-180">
            ?
          </span>
          <span aria-hidden>{question.slice(1)}</span>
        </h1>
        <p className={lectura.className}>{hint}</p>
        <span className="pasos" role="img" aria-label={`Paso ${progress.index + 1} de ${progress.total}`}>
          {Array.from({ length: progress.total }, (_, i) => (
            <span key={i} className={i === progress.index ? "bg-dorado" : i < progress.index ? "bg-turquesa" : "bg-white/25"} />
          ))}
        </span>
      </div>

      <nav key={step} aria-label={question} inert={leaving} className={`peldanos ${way} ${leaving ? "se-van" : ""}`}>
        {options.map((o, i) => {
          const at = Object.entries(SPOTS).flatMap(([kind, spots]) => {
            const [x, y, size] = spots[options.length as 2 | 3 | 7][i];
            return [[`--${kind}x`, x], [`--${kind}y`, y], [`--${kind}s`, size]];
          });
          return (
            <button key={o.id} type="button" onClick={() => go("sube", () => onPick(o.id))} onPointerEnter={watch} onPointerLeave={rest} onFocus={watch} onBlur={rest} style={{ "--i": i, zIndex: options.length - i, ...Object.fromEntries(at) } as CSSProperties}>
              <span className="nube-opcion" style={{ backgroundImage: `url("/arte/vigilia/nube-${(i % 3) + 1}.webp")` }}>
                <span className={`rombo-letra nube-titulo ${o.title.length > 9 ? "extenso" : ""}`}>{o.title}</span>
                <span className={`nube-detalle ${lectura.className}`}>{o.hint}</span>
              </span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}
