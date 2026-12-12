import type { CircuitSet } from "../exercises/circuit";
import type { RepResult } from "../exercises/types";

/**
 * Gamificación: la técnica vale más que la cantidad. Todo se guarda en el navegador.
 */

/** Calificación mínima para sumar al combo. */
export const COMBO_MIN_SCORE = 80;

export type Medal = "oro" | "plata" | "bronce";

export const MEDAL_INFO: Record<Medal, { emoji: string; label: string }> = {
  oro: { emoji: "🥇", label: "Oro" },
  plata: { emoji: "🥈", label: "Plata" },
  bronce: { emoji: "🥉", label: "Bronce" },
};

export function medalFor(score: number | null): Medal | null {
  if (score === null) return null;
  if (score >= 90) return "oro";
  if (score >= 75) return "plata";
  if (score >= 60) return "bronce";
  return null;
}

/** XP base de una repetición según su calificación: una limpia vale 4 veces una mala. */
export function baseXp(rep: RepResult): number {
  const q = rep.score >= 90 ? 1 : rep.score >= 75 ? 0.75 : rep.score >= 60 ? 0.5 : 0.25;
  // Un sostén vale 1 rep cada 5 s.
  const units = rep.kind === "hold" ? Math.max(1, rep.durationMs / 5000) : 1;
  return Math.round(20 * q * units);
}

export const multiplierFor = (combo: number) => (combo >= 10 ? 3 : combo >= 5 ? 2 : 1);

export interface XpState {
  xp: number;
  /** Repeticiones limpias seguidas en la serie actual. */
  combo: number;
  maxCombo: number;
  multiplier: number;
  /** XP de la última repetición (para mostrar "+30"). */
  lastGain: number;
}

/** Recorre las repeticiones en orden. El combo se corta con una rep mala o al empezar otra serie. */
export function scoreXp(reps: readonly RepResult[]): XpState {
  const s: XpState = { xp: 0, combo: 0, maxCombo: 0, multiplier: 1, lastGain: 0 };
  let prev: RepResult | undefined;
  for (const r of reps) {
    const newSet = !prev || r.index === 1 || r.exerciseId !== prev.exerciseId;
    if (newSet) s.combo = 0;
    s.combo = r.score >= COMBO_MIN_SCORE ? s.combo + 1 : 0;
    s.maxCombo = Math.max(s.maxCombo, s.combo);
    s.multiplier = multiplierFor(s.combo);
    s.lastGain = baseXp(r) * s.multiplier;
    s.xp += s.lastGain;
    prev = r;
  }
  return s;
}

/** Bonos al terminar: medallas por serie y por completar. */
export function setBonus(sets: readonly CircuitSet[]): number {
  const bonus: Record<Medal, number> = { oro: 50, plata: 30, bronce: 15 };
  return sets.reduce((a, s) => {
    const m = medalFor(s.score);
    return a + (m ? bonus[m] : 0) + (s.manual ? 20 : 0);
  }, 0);
}

/** Nivel del atleta: subir del nivel n al n + 1 cuesta 500 × n XP. */
export const levelFor = (xp: number): number => Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 62.5)) / 2);

export interface ExerciseRecord {
  name: string;
  maxReps: number;
  maxHoldMs: number;
  bestScore: number;
}

export interface SessionSummary {
  focus: string;
  /** Nombre para mostrar (rutina o movimiento). */
  title?: string;
  dateIso: string;
  xp: number;
  reps: number;
  holdMs: number;
  avgScore: number | null;
  medals: Record<Medal, number>;
  maxCombo: number;
  completed: boolean;
}

export interface Progress {
  totalXp: number;
  sessions: number;
  records: Record<string, ExerciseRecord>;
  /** Última sesión por enfoque, para comparar. */
  last: Record<string, SessionSummary>;
  /** Sesiones recientes, la más nueva al final (para el tablero). */
  history: SessionSummary[];
}

export interface NewRecord {
  name: string;
  what: string;
  before: string;
  now: string;
}

export const EMPTY_PROGRESS: Progress = { totalXp: 0, sessions: 0, records: {}, last: {}, history: [] };
const HISTORY_MAX = 50;

export function summarize(focus: string, reps: readonly RepResult[], sets: readonly CircuitSet[], completed: boolean): SessionSummary {
  const g = scoreXp(reps);
  const medals: Record<Medal, number> = { oro: 0, plata: 0, bronce: 0 };
  for (const s of sets) {
    const m = medalFor(s.score);
    if (m) medals[m]++;
  }
  const scored = reps.filter((r) => r.kind !== "hold");
  return {
    focus,
    dateIso: new Date().toISOString(),
    xp: g.xp + setBonus(sets) + (completed ? 100 : 0),
    reps: scored.length,
    holdMs: reps.filter((r) => r.kind === "hold").reduce((a, r) => a + r.durationMs, 0),
    avgScore: reps.length ? Math.round(reps.reduce((a, r) => a + r.score, 0) / reps.length) : null,
    medals,
    maxCombo: g.maxCombo,
    completed,
  };
}

/** Aplica la sesión al progreso guardado. No modifica `prev`. */
export function applySession(
  prev: Progress,
  summary: SessionSummary,
  sets: readonly CircuitSet[],
): { progress: Progress; records: NewRecord[]; previous: SessionSummary | null } {
  const records: Record<string, ExerciseRecord> = { ...prev.records };
  const broken: NewRecord[] = [];
  for (const s of sets) {
    if (s.manual) continue;
    const old = records[s.id];
    const cur: ExerciseRecord = { ...(old ?? { name: s.name, maxReps: 0, maxHoldMs: 0, bestScore: 0 }) };
    if (s.reps > cur.maxReps) {
      if (old && old.maxReps > 0) broken.push({ name: s.name, what: "Más repeticiones", before: `${old.maxReps}`, now: `${s.reps}` });
      cur.maxReps = s.reps;
    }
    if (s.holdMs > cur.maxHoldMs) {
      if (old && old.maxHoldMs > 0) {
        broken.push({ name: s.name, what: "Sostén más largo", before: `${Math.round(old.maxHoldMs / 1000)} s`, now: `${Math.round(s.holdMs / 1000)} s` });
      }
      cur.maxHoldMs = s.holdMs;
    }
    if (s.score !== null && s.score > cur.bestScore) {
      if (old && old.bestScore > 0) broken.push({ name: s.name, what: "Mejor técnica", before: `${old.bestScore}`, now: `${s.score}` });
      cur.bestScore = s.score;
    }
    records[s.id] = cur;
  }
  // Un solo récord de cada tipo por ejercicio (el mejor de la sesión).
  const seen = new Set<string>();
  const unique = broken.reverse().filter((r) => {
    const k = `${r.name}|${r.what}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return {
    progress: {
      totalXp: prev.totalXp + summary.xp,
      sessions: prev.sessions + 1,
      records,
      last: { ...prev.last, [summary.focus]: summary },
      history: [...(prev.history ?? []), summary].slice(-HISTORY_MAX),
    },
    records: unique.reverse(),
    previous: prev.last[summary.focus] ?? null,
  };
}

/** El reto para la próxima: el error más repetido, en positivo. */
export function nextChallenge(reps: readonly RepResult[]): string | null {
  const counts = new Map<string, number>();
  for (const r of reps) for (const f of r.faults) {
    const k = f.replace(/\s*\(.*\)$/, "");
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  const TIPS: [RegExp, string][] = [
    [/profundidad|no sube completo|barbilla|sube más|recorrido/i, "Rango completo: cada repetición hasta abajo y hasta arriba"],
    [/cadera|cuerpo no recto|línea/i, "Cuerpo en línea: aprieta abdomen y glúteos"],
    [/torso/i, "Pecho arriba: torso más vertical"],
    [/rápido|tempo/i, "Controla el tempo: baja en 2 segundos"],
    [/balanceo/i, "Sin balanceo: cuerpo quieto en la barra"],
    [/rodillas|piernas/i, "Piernas estiradas durante todo el ejercicio"],
    [/brazos|extiende/i, "Extiende completo los brazos en cada repetición"],
    [/corto/i, "Aguanta un poco más cada sostén"],
  ];
  const tip = TIPS.find(([re]) => re.test(top[0]))?.[1] ?? top[0];
  return tip;
}

export const PROGRESS_KEY = "lamaniobra:progress:v1";
/** Evento para que la pantalla se entere de cambios hechos en esta misma pestaña. */
export const PROGRESS_EVENT = "lamaniobra:progress";

export function parseProgress(raw: string | null): Progress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    return { ...EMPTY_PROGRESS, ...(JSON.parse(raw) as Progress) };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function readProgressRaw(): string | null {
  try {
    return window.localStorage.getItem(PROGRESS_KEY);
  } catch {
    return null;
  }
}

export function loadProgress(): Progress {
  return typeof window === "undefined" ? EMPTY_PROGRESS : parseProgress(readProgressRaw());
}

export function saveProgress(p: Progress) {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento (modo privado): se pierde al cerrar */
  }
  window.dispatchEvent(new Event(PROGRESS_EVENT));
}
