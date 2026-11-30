import type { Landmark, Side } from "../pose/landmarks";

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
}

export interface ExerciseAnalyzer {
  readonly id: string;
  readonly name: string;
  update(landmarks: Landmark[], timeMs: number, width: number, height: number): FrameResult;
  reset(): void;
  readonly reps: readonly RepResult[];
}
