import type { ExerciseId } from "@/lib/exercises/registry";

interface Movement {
  id: ExerciseId;
  emoji: string;
  /** Para los espacios chicos de la cámara. */
  short: string;
  title: string;
  hint: string;
}

/**
 * Movimientos del modo análisis. La cámara los evalúa de lado. Los grupos y, dentro de cada uno,
 * los movimientos van de menor a mayor dificultad: en el menú, lo más difícil queda más cerca del ojo.
 */
export const GROUPS = [
  {
    id: "basicos",
    title: "Básicos",
    hint: "La base de tu fuerza",
    /** Escalones que se suben al elegirlo. */
    climb: 2,
    movements: [
      { id: "squat", emoji: "🦵", short: "Sentadilla", title: "Sentadilla", hint: "Cuádriceps" },
      { id: "lunge", emoji: "🚶", short: "Desplantes", title: "Desplantes", hint: "Una pierna a la vez" },
      { id: "pushup", emoji: "💪", short: "Lagartijas", title: "Lagartijas", hint: "Pecho y tríceps" },
      { id: "plank", emoji: "🪵", short: "Plancha", title: "Plancha", hint: "Abdomen firme" },
      { id: "dip", emoji: "🤸", short: "Fondos", title: "Fondos", hint: "Tríceps y pecho" },
      { id: "row", emoji: "🚣", short: "Remos", title: "Remos", hint: "Espalda en barra baja" },
      { id: "pullup", emoji: "🧗", short: "Dominadas", title: "Dominadas", hint: "Espalda y bíceps" },
    ],
  },
  {
    id: "habilidades",
    title: "Habilidades",
    hint: "Equilibrio y control",
    climb: 4,
    movements: [
      { id: "pistol", emoji: "🦿", short: "Pistol", title: "Pistol squat", hint: "Sentadilla a una pierna" },
      { id: "handstand", emoji: "🙃", short: "Handstand", title: "Handstand", hint: "Parada de manos" },
      { id: "muscle-up", emoji: "🚀", short: "Muscle up", title: "Muscle up", hint: "Arriba de la barra" },
    ],
  },
  {
    id: "estaticos",
    title: "Estáticos",
    hint: "Vence a la gravedad",
    climb: 6,
    movements: [
      { id: "front-lever", emoji: "📏", short: "Front lever", title: "Front lever", hint: "Horizontal, colgado de la barra" },
      { id: "planche", emoji: "🛸", short: "Planche", title: "Planche", hint: "Horizontal, sobre tus manos" },
    ],
  },
] as const satisfies readonly { id: string; title: string; hint: string; climb: number; movements: readonly Movement[] }[];

export type GroupId = (typeof GROUPS)[number]["id"];
export const MOVEMENTS = GROUPS.flatMap((g): readonly (typeof GROUPS)[number]["movements"][number][] => g.movements);
export type MovementId = (typeof MOVEMENTS)[number]["id"];

export const movementInfo = (id: MovementId) => MOVEMENTS.find((m) => m.id === id)!;
