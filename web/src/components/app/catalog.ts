import type { ExerciseId } from "@/lib/exercises/registry";

/** Movimientos del modo análisis, en el orden en que se muestran. */
export const MOVEMENTS = [
  { id: "pushup", emoji: "🫸", short: "Lagartija" },
  { id: "squat", emoji: "🦵", short: "Sentadilla" },
  { id: "pullup", emoji: "🧗", short: "Dominada" },
  { id: "dip", emoji: "🤸", short: "Fondos" },
  { id: "lunge", emoji: "🚶", short: "Zancada" },
  { id: "pike", emoji: "🔺", short: "Pike" },
  { id: "sumo", emoji: "🏋️", short: "Sumo" },
  { id: "situp", emoji: "🧘", short: "Abdominal" },
  { id: "plank", emoji: "🪵", short: "Plancha" },
  { id: "hang", emoji: "🐒", short: "Colgado" },
  { id: "handstand", emoji: "🙃", short: "Parada" },
  { id: "auto", emoji: "🤖", short: "Detectar" },
] as const satisfies readonly { id: ExerciseId; emoji: string; short: string }[];

export type MovementId = (typeof MOVEMENTS)[number]["id"];

export const movementInfo = (id: MovementId) => MOVEMENTS.find((m) => m.id === id)!;
