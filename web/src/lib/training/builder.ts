import { CIRCUIT, ManualAnalyzer, type Block, type CircuitStep, type Routine } from "../exercises/circuit";
import { HandstandAnalyzer } from "../exercises/handstand";
import { HangAnalyzer } from "../exercises/hang";
import { PlankAnalyzer } from "../exercises/plank";
import { PushupAnalyzer } from "../exercises/pushup";
import { RepAnalyzer } from "../exercises/rep-analyzer";
import { DIP_HOLD, LUNGE, PIKE_PUSHUP, PULLUP, SITUP, SQUAT, SUMO_SQUAT } from "../exercises/specs";

/**
 * Arma la rutina a partir de lo que el alumno eligió en las pantallas de selección.
 * Las cantidades son el punto de partida: ajústalas con el instructor.
 */

export type Focus = "legs" | "arms" | "push" | "pull" | "full" | "core" | "skills";
export type Equipment = "bar" | "dips" | "bench";
/** 0 = empieza, 3 = avanzado. Sale de una pregunta medible (cuántas reps seguidas). */
export type Level = 0 | 1 | 2 | 3;
export type Energy = -1 | 0 | 1;
export type Minutes = 15 | 30 | 45 | 60;

export interface Prefs {
  focus: Focus;
  equipment: Equipment[];
  minutes: Minutes;
  level: Level;
  energy: Energy;
}

/** El orden de las llaves es el orden en pantalla. */
export const FOCUS_INFO: Record<Focus, { name: string; emoji: string; hint: string }> = {
  legs: { name: "Pierna", emoji: "🦵", hint: "Sentadillas y desplantes" },
  arms: { name: "Brazo", emoji: "💪", hint: "Bíceps, tríceps y agarre" },
  push: { name: "Empuje", emoji: "🫸", hint: "Pecho, hombro y tríceps" },
  pull: { name: "Jalón", emoji: "🧗", hint: "Espalda y bíceps" },
  full: { name: "Cuerpo completo", emoji: "🔥", hint: "Circuito de todo el cuerpo" },
  core: { name: "Core", emoji: "🎯", hint: "Abdomen y estabilidad" },
  skills: { name: "Habilidades", emoji: "🤸", hint: "Parada de manos y control" },
};

/** Pregunta de nivel según el enfoque: algo que el alumno pueda contar. */
export const LEVEL_QUESTION: Record<Focus, { question: string; options: [string, string, string, string] }> = {
  push: { question: "¿Cuántas lagartijas seguidas haces?", options: ["0 a 5", "6 a 15", "16 a 30", "Más de 30"] },
  pull: { question: "¿Cuántas dominadas seguidas haces?", options: ["Ninguna", "1 a 4", "5 a 10", "Más de 10"] },
  arms: { question: "¿Cuántos fondos seguidos haces?", options: ["Ninguno", "1 a 5", "6 a 12", "Más de 12"] },
  legs: { question: "¿Cuántas sentadillas seguidas haces?", options: ["Menos de 15", "15 a 30", "31 a 50", "Más de 50"] },
  full: { question: "¿Cuántas lagartijas seguidas haces?", options: ["0 a 5", "6 a 15", "16 a 30", "Más de 30"] },
  skills: { question: "¿Cuánto aguantas de cabeza contra la pared?", options: ["Nada aún", "Menos de 15 s", "15 a 45 s", "Libre, sin pared"] },
  core: { question: "¿Cuánto aguantas en plancha?", options: ["Menos de 20 s", "20 a 45 s", "45 s a 1:30", "Más de 1:30"] },
};

/** Ejercicio de una plantilla: cantidad por nivel y equipo que requiere. */
interface Move {
  id: string;
  name: string;
  /** Cantidad por nivel: repeticiones (o segundos si `hold`). */
  amount: [number, number, number, number];
  /** Rango: el máximo es amount + range. */
  range?: number;
  hold?: boolean;
  perSide?: boolean;
  /** Isometría abajo desde este nivel. */
  isoFrom?: Level;
  manual?: boolean;
  /** Texto extra para la meta. */
  note?: string;
  needs?: Equipment[];
  create: () => import("../exercises/types").ExerciseAnalyzer;
}

interface BlockTemplate {
  name: string;
  restS: number;
  /** Primera opción cuyo equipo esté disponible. Cada opción es la lista de ejercicios del bloque. */
  options: Move[][];
}

const m = (x: Move) => x;

const MOVES = {
  dips: m({ id: "dips", name: "Fondos en paralelas", amount: [3, 5, 6, 8], range: 2, isoFrom: 2, needs: ["dips"], create: () => new RepAnalyzer(DIP_HOLD) }),
  benchDips: m({ id: "bench-dips", name: "Fondos en banco", amount: [8, 10, 12, 15], isoFrom: 2, needs: ["bench"], create: () => new RepAnalyzer(DIP_HOLD) }),
  pushup: m({ id: "pushup", name: "Lagartijas", amount: [5, 10, 15, 20], range: 2, create: () => new PushupAnalyzer() }),
  incline: m({ id: "pushup-incline", name: "Lagartijas inclinadas", amount: [6, 10, 10, 12], note: "manos elevadas", needs: ["bench"], create: () => new PushupAnalyzer() }),
  decline: m({ id: "pushup-decline", name: "Lagartijas declinadas", amount: [4, 6, 10, 12], note: "pies elevados", needs: ["bench"], create: () => new PushupAnalyzer() }),
  pike: m({ id: "pike", name: "Lagartijas pike", amount: [3, 5, 6, 8], range: 2, create: () => new RepAnalyzer(PIKE_PUSHUP) }),
  taps: m({ id: "taps", name: "Palmadas al hombro en plancha", amount: [6, 8, 10, 12], perSide: true, manual: true, create: () => new ManualAnalyzer() }),
  pullup: m({ id: "pullup", name: "Dominadas pronas", amount: [1, 3, 5, 8], range: 2, needs: ["bar"], create: () => new RepAnalyzer(PULLUP) }),
  chinup: m({ id: "chinup", name: "Dominadas supinas", amount: [1, 3, 5, 8], range: 2, needs: ["bar"], create: () => new RepAnalyzer(PULLUP) }),
  hang: m({ id: "hang", name: "Colgado en barra", amount: [15, 25, 35, 45], hold: true, needs: ["bar"], create: () => new HangAnalyzer() }),
  squat: m({ id: "squat", name: "Sentadilla a 90 grados", amount: [10, 15, 20, 25], create: () => new RepAnalyzer(SQUAT) }),
  lunge: m({ id: "lunge", name: "Desplantes", amount: [6, 8, 12, 15], perSide: true, create: () => new RepAnalyzer(LUNGE) }),
  sumo: m({ id: "sumo", name: "Sentadilla profunda en sumo", amount: [10, 15, 20, 25], create: () => new RepAnalyzer(SUMO_SQUAT) }),
  plank: m({ id: "plank", name: "Plancha", amount: [20, 30, 45, 60], hold: true, create: () => new PlankAnalyzer() }),
  situp: m({ id: "situp", name: "Abdominales", amount: [8, 12, 18, 25], create: () => new RepAnalyzer(SITUP) }),
  handstand: m({ id: "handstand", name: "Parada de manos", amount: [5, 10, 20, 30], hold: true, note: "contra la pared si lo necesitas", create: () => new HandstandAnalyzer() }),
};

const TEMPLATES: Record<Exclude<Focus, "full">, BlockTemplate[]> = {
  push: [
    { name: "Empuje", restS: 120, options: [[MOVES.dips], [MOVES.benchDips], [MOVES.pushup]] },
    { name: "Pecho", restS: 90, options: [[MOVES.decline, { ...MOVES.pushup, amount: [4, 8, 10, 12], range: 0 }, MOVES.incline], [MOVES.pushup]] },
    { name: "Hombro", restS: 120, options: [[MOVES.pike, MOVES.taps]] },
    { name: "Tríceps", restS: 90, options: [[MOVES.benchDips], [{ ...MOVES.pushup, id: "pushup-close", name: "Lagartijas cerradas", amount: [4, 8, 12, 15], range: 0 }]] },
  ],
  arms: [
    { name: "Bíceps", restS: 90, options: [[MOVES.chinup], [{ ...MOVES.hang, id: "hang-arms", name: "Colgado en barra" }], [{ ...MOVES.pushup, id: "pushup-arms" }]] },
    { name: "Tríceps", restS: 90, options: [[MOVES.dips], [MOVES.benchDips], [{ ...MOVES.pushup, id: "pushup-close", name: "Lagartijas cerradas", amount: [4, 8, 12, 15], range: 0 }]] },
    { name: "Hombro", restS: 90, options: [[MOVES.pike]] },
    { name: "Agarre", restS: 60, options: [[MOVES.hang], [{ ...MOVES.plank, id: "plank-arms" }]] },
  ],
  pull: [
    { name: "Dominadas pronas", restS: 120, options: [[MOVES.pullup]] },
    { name: "Dominadas supinas", restS: 120, options: [[MOVES.chinup]] },
    { name: "Agarre", restS: 90, options: [[MOVES.hang]] },
    { name: "Core", restS: 60, options: [[MOVES.situp]] },
  ],
  legs: [
    { name: "Sentadilla", restS: 90, options: [[MOVES.squat]] },
    { name: "Desplantes", restS: 90, options: [[MOVES.lunge]] },
    { name: "Sumo", restS: 90, options: [[MOVES.sumo]] },
    { name: "Core", restS: 60, options: [[MOVES.plank]] },
  ],
  skills: [
    { name: "Parada de manos", restS: 90, options: [[MOVES.handstand]] },
    { name: "Hombro", restS: 90, options: [[MOVES.pike]] },
    { name: "Línea corporal", restS: 60, options: [[MOVES.plank]] },
  ],
  core: [
    { name: "Plancha", restS: 60, options: [[MOVES.plank]] },
    { name: "Abdominales", restS: 60, options: [[MOVES.situp]] },
    { name: "Colgado", restS: 60, options: [[MOVES.hang], [{ ...MOVES.plank, id: "plank-2" }]] },
  ],
};

/** Series por bloque y bloques máximos según el tiempo disponible. */
const BY_TIME: Record<Minutes, { sets: number; blocks: number; rest: number; rounds: number }> = {
  15: { sets: 2, blocks: 2, rest: 0.75, rounds: 1 },
  30: { sets: 3, blocks: 3, rest: 1, rounds: 2 },
  45: { sets: 4, blocks: 3, rest: 1, rounds: 3 },
  60: { sets: 4, blocks: 4, rest: 1, rounds: 3 },
};

const ENERGY_FACTOR: Record<Energy, number> = { [-1]: 0.8, 0: 1, 1: 1.2 };
/** Para el circuito, que tiene cantidades fijas. */
const LEVEL_FACTOR = [0.5, 0.75, 1, 1.25];

const scale = (n: number, f: number) => Math.max(1, Math.round(n * f));
const has = (eq: Equipment[], needs: Equipment[] = []) => needs.every((n) => eq.includes(n));

function toStep(mv: Move, p: Prefs): CircuitStep {
  const f = ENERGY_FACTOR[p.energy];
  const base = scale(mv.amount[p.level], f);
  if (mv.hold) {
    return { id: mv.id, name: mv.name, target: `${base} segundos${mv.note ? `, ${mv.note}` : ""}`, holdS: base, create: mv.create };
  }
  const total = mv.perSide ? base * 2 : base;
  const max = total + (mv.range ?? 0);
  const iso = mv.isoFrom !== undefined && p.level >= mv.isoFrom ? 10 : undefined;
  const count = mv.perSide ? `${base} por lado` : max > total ? `${total} a ${max} repeticiones` : `${total} repeticiones`;
  const target = [count, mv.note, iso ? "en la última aguanta 10 segundos abajo" : ""].filter(Boolean).join("; ");
  if (mv.manual) return { id: mv.id, name: mv.name, target, manual: true, create: () => new ManualAnalyzer() };
  return { id: mv.id, name: mv.name, target, reps: [total, max], bottomHoldS: iso, create: mv.create };
}

export function buildRoutine(p: Prefs): Routine {
  const t = BY_TIME[p.minutes];
  const name = FOCUS_INFO[p.focus].name;

  if (p.focus === "full") {
    const base = CIRCUIT.blocks[0];
    const f = LEVEL_FACTOR[p.level] * ENERGY_FACTOR[p.energy];
    const needs: Record<string, Equipment[]> = {
      "pullup-prone": ["bar"],
      "pullup-supine": ["bar"],
      "dip-bars": ["dips"],
      hang: ["bar"],
      "dip-bench": ["bench"],
    };
    const steps = base.steps
      .filter((s) => has(p.equipment, needs[s.id]))
      .map((s): CircuitStep => {
        if (s.holdS) {
          const holdS = scale(s.holdS, f);
          return { ...s, holdS, target: `${holdS} segundos` };
        }
        if (s.id === "lunge") {
          const per = scale(s.reps![0] / 2, f);
          return { ...s, reps: [per * 2, per * 2], target: `${per} por pierna (${per * 2} en total)` };
        }
        const [lo, hi] = s.reps!.map((n) => scale(n, f));
        const target = hi > lo ? `${lo} a ${hi} repeticiones` : `${lo} repeticiones`;
        return { ...s, reps: [lo, hi], target };
      });
    return {
      id: "full",
      name,
      blocks: [{ ...base, sets: t.rounds, steps, restMs: Math.round((base.restMs * t.rest) / 15_000) * 15_000, stepRestMs: Math.round((base.stepRestMs! * t.rest) / 15_000) * 15_000 }],
    };
  }

  const blocks: Block[] = [];
  for (const tpl of TEMPLATES[p.focus]) {
    if (blocks.length >= t.blocks) break;
    const moves = tpl.options.find((o) => o.every((mv) => has(p.equipment, mv.needs)));
    if (!moves) continue;
    blocks.push({
      name: tpl.name,
      setLabel: "Serie",
      sets: t.sets,
      restMs: Math.round((tpl.restS * t.rest) / 15) * 15_000,
      steps: moves.map((mv) => toStep(mv, p)),
    });
  }
  return { id: p.focus, name, blocks };
}

/** Duración estimada en minutos (trabajo ~3 s por rep + descansos). */
export function estimateMinutes(r: Routine): number {
  let ms = 0;
  for (const b of r.blocks) {
    let work = 0;
    for (const s of b.steps) work += s.holdS ? s.holdS * 1000 : ((s.reps?.[1] ?? 20) * 3000) + (s.bottomHoldS ?? 0) * 1000;
    ms += b.sets * work + b.sets * b.restMs + b.sets * (b.steps.length - 1) * (b.stepRestMs ?? 0);
  }
  return Math.max(5, Math.round(ms / 60_000));
}

export interface RoutineOption {
  id: string;
  name: string;
  emoji: string;
  hint: string;
  /** Equipo que usa (vacío = sin equipo). */
  equipment: Equipment[];
  routine: Routine;
  minutes: number;
}

const ALL_EQUIPMENT: Equipment[] = ["bar", "dips", "bench"];

/** Rutinas para elegir según enfoque y nivel: exprés, estándar, completa y las del coach. */
export function routineOptions(focus: Focus, level: Level, coach: Partial<Record<Focus, Routine>> = {}): RoutineOption[] {
  const make = (id: string, name: string, emoji: string, hint: string, minutes: Minutes, equipment: Equipment[]): RoutineOption => {
    const routine = buildRoutine({ focus, equipment, minutes, level, energy: 0 });
    return { id, name, emoji, hint, equipment, routine: { ...routine, name: `${FOCUS_INFO[focus].name} · ${name}` }, minutes: estimateMinutes(routine) };
  };
  const opts = [
    make("express", "Exprés", "⚡", "Sin equipo, rápida", 15, []),
    make("standard", "Estándar", "⏱️", "Barra, paralelas y banco", 30, ALL_EQUIPMENT),
    make("full", "Completa", "🏆", "A fondo, con equipo", 60, ALL_EQUIPMENT),
  ];
  const c = coach[focus];
  if (c) {
    opts.unshift({
      id: `coach-${c.id}`,
      name: "Del coach",
      emoji: "⭐",
      hint: c.name,
      equipment: ALL_EQUIPMENT,
      routine: c,
      minutes: estimateMinutes(c),
    });
  }
  // Sin bloques (p. ej. jalón sin barra) no se ofrece.
  return opts.filter((o) => o.routine.blocks.some((b) => b.steps.length > 0));
}
