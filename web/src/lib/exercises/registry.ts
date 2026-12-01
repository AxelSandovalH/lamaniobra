import { PushupAnalyzer } from "./pushup";
import { HandstandAnalyzer } from "./handstand";
import type { ExerciseAnalyzer } from "./types";

export const EXERCISE_REGISTRY = {
  pushup: { name: "Lagartijas", create: (): ExerciseAnalyzer => new PushupAnalyzer() },
  handstand: { name: "Parada de manos", create: (): ExerciseAnalyzer => new HandstandAnalyzer() },
} as const;

export type ExerciseId = keyof typeof EXERCISE_REGISTRY;
