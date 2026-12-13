"use client";

import { Alegreya } from "next/font/google";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Frame, Line } from "./Dialogue";
import { Ocaso } from "./Ocaso";
import "./travesia.css";

const lectura = Alegreya({ subsets: ["latin"], weight: "700" });

export interface CloudOption {
  id: string;
  title: string;
  hint: string;
  note?: string;
}

/** Lo que tardan las nubes en irse antes de que lleguen las siguientes. */
const DRIFT_MS = 620;
const PACE = 22;

/** Lam pregunta: el texto se escribe solo y las nubes se pueden tocar sin esperar a que acabe. */
function Question({ text }: { text: string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= text.length) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = window.setTimeout(() => setShown(still ? text.length : shown + 1), PACE);
    return () => window.clearTimeout(id);
  }, [shown, text]);
  return (
    <h1 className="pregunta">
      <span aria-hidden>
        <Line text={text} shown={shown} />
      </span>
      <span className="sr-only">{text}</span>
    </h1>
  );
}

/**
 * Menú de entrenar, dentro de la pintura: Lam pregunta arriba, las respuestas son nubes y abajo
 * sigue vivo el mar (Ocaso.tsx). Al elegir, las nubes se van con el viento a la derecha y entran
 * las de la siguiente pregunta; al regresar, el viento sopla al revés.
 */
export function Travesia({
  step,
  question,
  hint,
  pose,
  options,
  wide,
  xp,
  progress,
  onPick,
  onBack,
}: {
  /** Cambia con cada pregunta. */
  step: string;
  question: string;
  hint?: string;
  pose: "guia" | "guia-piensa";
  options: CloudOption[];
  /** Nubes largas, para las opciones con más texto. */
  wide?: boolean;
  xp: number;
  progress: { index: number; total: number };
  onPick: (id: string) => void;
  onBack: () => void;
}) {
  const [wind, setWind] = useState<"derecha" | "izquierda">("derecha");
  /** La pregunta cuyas nubes ya se están yendo. */
  const [gone, setGone] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const leaving = gone === step;
  const drift = (to: "derecha" | "izquierda", then: () => void) => {
    if (leaving) return;
    setWind(to);
    setGone(step);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(
      () => {
        setGone(null);
        then();
      },
      still ? 0 : DRIFT_MS,
    );
  };

  return (
    <main className="travesia">
      <Ocaso />
      <header className="travesia-cabeza">
        <button type="button" aria-label="Regresar" onClick={() => drift("izquierda", onBack)} className="rombo-letra regreso">
          <svg aria-hidden viewBox="0 0 12 12">
            <path d="M10 1 L1 6 L10 11 L7.5 6 Z" />
          </svg>
          Regresar
        </button>
        <p className="rombo-letra" aria-label={`${xp} puntos de experiencia`}>
          {xp} XP
        </p>
      </header>

      <section className="lam dialogo">
        <Frame />
        <p className="rombo-letra lam-nombre">Lam</p>
        <div className="lam-texto">
          <Question key={step} text={question} />
          {hint && <p>{hint}</p>}
          <span className="pasos" role="img" aria-label={`Paso ${progress.index + 1} de ${progress.total}`}>
            {Array.from({ length: progress.total }, (_, i) => (
              <span key={i} className={i === progress.index ? "bg-dorado" : i < progress.index ? "bg-turquesa" : "bg-white/25"} />
            ))}
          </span>
        </div>
        <div aria-hidden className="lam-busto">
          {(["guia", "guia-piensa"] as const).map((p) => (
            <Image key={p} src={`/arte/ilustraciones/${p}.webp`} alt="" width={p === "guia" ? 768 : 1400} height={1278} loading="eager" unoptimized className={p === pose ? "" : "opacity-0"} />
          ))}
        </div>
      </section>

      <nav key={step} aria-label={question} inert={leaving} className={`nubes viento-${wind} ${leaving ? "se-van" : ""} ${wide ? "largas" : ""}`} style={{ "--n": options.length } as CSSProperties} data-n={options.length}>
        {options.map((o, i) => (
          <button key={o.id} type="button" onClick={() => drift("derecha", () => onPick(o.id))} style={{ "--i": i } as CSSProperties}>
            <span className="nube-opcion" style={{ backgroundImage: `url("/arte/ocaso/${wide ? `opcion-larga-${(i % 2) + 1}` : `opcion-${(i % 3) + 1}`}.webp")` }}>
              <span className={`rombo-letra nube-titulo ${o.title.length > 11 ? "extenso" : ""}`}>{o.title}</span>
              <span className={`nube-detalle ${lectura.className}`}>{o.hint}</span>
              {o.note && <span className={`nube-nota ${lectura.className}`}>{o.note}</span>}
            </span>
          </button>
        ))}
      </nav>
    </main>
  );
}
