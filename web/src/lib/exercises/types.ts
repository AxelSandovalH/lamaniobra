import type { Landmark, Side } from "../pose/landmarks";
import type { CircuitView } from "./circuit";

export type Level = "ok" | "warn" | "bad";

/** Mensaje de corrección para mostrar en vivo. */
export interface Cue {
  text: string;
  level: Level;
}

export interface RepResult {
  index: number;
  /** Calificación 0–100. */
  score: number;
  /** Desglose por criterio (puntos obtenidos). */
  breakdown: Record<string, number>;
  /** Errores detectados en la repetición, en español. */
  faults: string[];
  durationMs: number;
  metrics: Record<string, number>;
  /** "hold" = sostén por tiempo (plancha, parada de manos). Por omisión, repetición. */
  kind?: "rep" | "hold";
  /** Lo llena el modo automático: a qué ejercicio pertenece. */
  exerciseId?: string;
  exerciseName?: string;
}

export interface FrameResult {
  inPosition: boolean;
  side: Side | null;
  cues: Cue[];
  angles: Record<string, number>;
  /** Colores sugeridos para resaltar segmentos del esqueleto. */
  highlights: { from: number; to: number; level: Level }[];
  /** Se llena solo en el cuadro donde se completa una repetición. */
  completedRep?: RepResult;
  /** true a media repetición o durante un sostén (no solo "en posición"). */
  engaged?: boolean;
  /** Tiempo del sostén en curso. */
  holdMs?: number;
  /** Tiempo continuo en la parte baja de la repetición en curso (isometría). */
  bottomMs?: number;
  /** Ejercicio reconocido en este cuadro (solo modo automático). */
  detected?: { id: string; name: string } | null;
  /** Texto a anunciar por voz (modo circuito). */
  announce?: string;
  /** Estado del circuito (modo circuito). */
  circuit?: CircuitView;
}

export interface ExerciseAnalyzer {
  readonly id: string;
  readonly name: string;
  update(landmarks: Landmark[], timeMs: number, width: number, height: number): FrameResult;
  reset(): void;
  /** Cierra y califica un sostén en curso (fin del video o de la sesión). */
  finish?(timeMs: number): RepResult | undefined;
  /** Cuadro sin persona detectada, para analizadores con reloj propio (circuito). */
  idle?(timeMs: number): FrameResult;
  readonly reps: readonly RepResult[];
}
