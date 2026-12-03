import type { Landmark } from "../pose/landmarks";
import { HangAnalyzer } from "./hang";
import { PushupAnalyzer } from "./pushup";
import { RepAnalyzer } from "./rep-analyzer";
import { DIP, LUNGE, PULLUP, SQUAT, SUMO_SQUAT } from "./specs";
import type { ExerciseAnalyzer, FrameResult, RepResult } from "./types";

export interface CircuitStep {
  id: string;
  name: string;
  /** Texto del objetivo para mostrar y anunciar. */
  target: string;
  /** Repeticiones: rango [min, max]. Sostén: segundos. */
  reps?: [number, number];
  holdS?: number;
  create: () => ExerciseAnalyzer;
}

/** Circuito de la simulación con usuarios. Se hace 3 veces en este orden. */
export const CIRCUIT = {
  rounds: 3,
  /** Descanso entre ejercicios: mínimo y por omisión (ms). */
  restMinMs: 30_000,
  restMs: 60_000,
  /** Descanso al terminar una vuelta. */
  roundRestMs: 150_000,
  steps: [
    { id: "pullup-prone", name: "Dominadas pronas", target: "4 a 6 repeticiones", reps: [4, 6], create: () => new RepAnalyzer(PULLUP) },
    { id: "dip-bars", name: "Fondos en paralelas", target: "6 a 8 repeticiones", reps: [6, 8], create: () => new RepAnalyzer(DIP) },
    { id: "squat-90", name: "Sentadilla a 90 grados", target: "20 repeticiones", reps: [20, 20], create: () => new RepAnalyzer(SQUAT) },
    { id: "pullup-supine", name: "Dominadas supinas", target: "4 a 6 repeticiones", reps: [4, 6], create: () => new RepAnalyzer(PULLUP) },
    { id: "pushup", name: "Lagartijas", target: "8 a 12 repeticiones", reps: [8, 12], create: () => new PushupAnalyzer() },
    { id: "lunge", name: "Desplantes", target: "12 por pierna (24 en total)", reps: [24, 24], create: () => new RepAnalyzer(LUNGE) },
    { id: "hang", name: "Resistencia colgado en prono", target: "30 segundos", holdS: 30, create: () => new HangAnalyzer() },
    { id: "dip-bench", name: "Fondos en banco", target: "15 repeticiones", reps: [15, 15], create: () => new RepAnalyzer(DIP) },
    { id: "sumo-squat", name: "Sentadilla profunda en sumo", target: "20 repeticiones", reps: [20, 20], create: () => new RepAnalyzer(SUMO_SQUAT) },
  ] as CircuitStep[],
};

/** Tiempo sin repeticiones, ya cumplido el mínimo, para dar la serie por terminada. */
const DONE_IDLE_MS = 6_000;
/** Tiempo sin repeticiones, sin llegar al mínimo, para darla por terminada (se rindió). */
const GIVE_UP_IDLE_MS = 20_000;

export interface CircuitSet {
  round: number;
  step: number;
  id: string;
  name: string;
  target: string;
  reps: number;
  holdMs: number;
  score: number | null;
  faults: string[];
  /** Descanso real tomado antes de esta serie. */
  restBeforeMs: number | null;
  durationMs: number;
}

export interface CircuitView {
  phase: "work" | "rest" | "done";
  round: number;
  rounds: number;
  step: number;
  steps: number;
  name: string;
  target: string;
  count: number;
  /** Solo en descanso. */
  restLeftMs?: number;
  canSkip?: boolean;
  next?: { name: string; target: string };
}

/**
 * Guía el circuito: corre el analizador del ejercicio en turno, cierra la serie al llegar
 * al objetivo (o cuando el alumno deja de moverse) y controla los descansos.
 */
export class CircuitAnalyzer implements ExerciseAnalyzer {
  readonly id = "circuit";
  readonly name = "Circuito";

  private phase: CircuitView["phase"] = "work";
  private round = 1;
  private step = 0;
  private current: ExerciseAnalyzer;
  private setReps: RepResult[] = [];
  private setStartMs: number | null = null;
  private lastRepMs = 0;
  private restStartMs = 0;
  private restEndMs = 0;
  private restBeforeMs: number | null = null;
  private warned10 = false;
  private announced = false;
  private _reps: RepResult[] = [];
  private _sets: CircuitSet[] = [];

  constructor(private readonly plan = CIRCUIT) {
    this.current = plan.steps[0].create();
  }

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  get sets(): readonly CircuitSet[] {
    return this._sets;
  }

  private get spec(): CircuitStep {
    return this.plan.steps[this.step];
  }

  reset() {
    this.phase = "work";
    this.round = 1;
    this.step = 0;
    this.current = this.plan.steps[0].create();
    this.setReps = [];
    this.setStartMs = null;
    this.restBeforeMs = null;
    this.announced = false;
    this._reps = [];
    this._sets = [];
  }

  view(timeMs: number): CircuitView {
    const s = this.spec;
    const v: CircuitView = {
      phase: this.phase,
      round: this.round,
      rounds: this.plan.rounds,
      step: this.step + 1,
      steps: this.plan.steps.length,
      name: s.name,
      target: s.target,
      count: this.setReps.length,
    };
    if (this.phase === "rest") {
      v.restLeftMs = Math.max(0, this.restEndMs - timeMs);
      v.canSkip = this.canSkip(timeMs);
      v.next = { name: s.name, target: s.target };
    }
    return v;
  }

  canSkip(timeMs: number): boolean {
    return this.phase === "rest" && this.step !== 0 && timeMs - this.restStartMs >= this.plan.restMinMs;
  }

  /** Termina el descanso antes (solo entre ejercicios, cumplido el mínimo). */
  skipRest(timeMs: number): string | undefined {
    if (!this.canSkip(timeMs)) return undefined;
    return this.startWork(timeMs);
  }

  update(lm: Landmark[], timeMs: number, width: number, height: number): FrameResult {
    if (this.phase !== "work") return this.idle(timeMs);
    const f = this.current.update(lm, timeMs, width, height);
    return this.afterWork(f, timeMs);
  }

  /** Cuadro sin persona: el reloj del descanso y de la serie sigue corriendo. */
  idle(timeMs: number): FrameResult {
    const base: FrameResult = { inPosition: false, side: null, cues: [], angles: {}, highlights: [] };
    if (this.phase === "done") {
      return { ...base, cues: [{ text: "¡Circuito terminado!", level: "ok" }], circuit: this.view(timeMs) };
    }
    if (this.phase === "rest") {
      let announce: string | undefined;
      const left = this.restEndMs - timeMs;
      if (left <= 0) announce = this.startWork(timeMs);
      else if (left <= 10_000 && !this.warned10) {
        this.warned10 = true;
        announce = "10 segundos";
      }
      const cues =
        this.phase === "rest"
          ? [{ text: `Descanso. Sigue: ${this.spec.name}`, level: "ok" as const }]
          : [{ text: `¡Vamos! ${this.spec.name}`, level: "ok" as const }];
      return { ...base, cues, announce, circuit: this.view(timeMs) };
    }
    return this.afterWork({ ...base, cues: [{ text: "No se detecta a nadie en la cámara", level: "warn" }] }, timeMs);
  }

  private afterWork(f: FrameResult, timeMs: number): FrameResult {
    const s = this.spec;
    this.setStartMs ??= timeMs;
    const say: string[] = [];
    if (!this.announced) {
      this.announced = true;
      say.push(this.intro());
    }

    let completedRep: RepResult | undefined;
    if (f.completedRep) completedRep = this.record(f.completedRep, timeMs);

    let ended = false;
    if (s.holdS !== undefined) {
      if ((f.holdMs ?? 0) >= s.holdS * 1000) {
        const rep = this.current.finish?.(timeMs);
        if (rep) completedRep = this.record(rep, timeMs);
        say.push("Tiempo, baja");
        ended = true;
      } else if (completedRep) {
        ended = true;
      }
    } else if (s.reps) {
      const n = this.setReps.length;
      const idle = timeMs - this.lastRepMs;
      if (n >= s.reps[1]) ended = true;
      else if (n >= s.reps[0] && !f.engaged && idle > DONE_IDLE_MS) ended = true;
      else if (n > 0 && !f.engaged && idle > GIVE_UP_IDLE_MS) ended = true;
    }
    if (ended) say.push(this.endSet(timeMs));

    return {
      ...f,
      completedRep,
      detected: { id: s.id, name: s.name },
      announce: say.length ? say.join(". ") : undefined,
      circuit: this.view(timeMs),
    };
  }

  private intro(): string {
    const s = this.spec;
    return `${this.step === 0 ? `Vuelta ${this.round}. ` : ""}${s.name}, ${s.target}`;
  }

  private record(rep: RepResult, timeMs: number): RepResult {
    const s = this.spec;
    const tagged: RepResult = { ...rep, index: this.setReps.length + 1, exerciseId: s.id, exerciseName: s.name };
    this.setReps.push(tagged);
    this._reps.push(tagged);
    this.lastRepMs = timeMs;
    return tagged;
  }

  /** Cierra la serie en curso (al llegar al objetivo o a mano) y arranca el descanso. */
  endSet(timeMs: number): string {
    if (this.phase !== "work") return "";
    const s = this.spec;
    const rep = this.current.finish?.(timeMs);
    if (rep) this.record(rep, timeMs);
    const reps = this.setReps;
    this._sets.push({
      round: this.round,
      step: this.step + 1,
      id: s.id,
      name: s.name,
      target: s.target,
      reps: s.holdS !== undefined ? 0 : reps.length,
      holdMs: s.holdS !== undefined ? reps.reduce((a, r) => a + r.durationMs, 0) : 0,
      score: reps.length ? Math.round(reps.reduce((a, r) => a + r.score, 0) / reps.length) : null,
      faults: [...new Set(reps.flatMap((r) => r.faults.map((f) => f.replace(/\s*\(.*\)$/, ""))))],
      restBeforeMs: this.restBeforeMs,
      durationMs: timeMs - (this.setStartMs ?? timeMs),
    });

    const lastStep = this.step === this.plan.steps.length - 1;
    if (lastStep && this.round === this.plan.rounds) {
      this.phase = "done";
      return "Circuito terminado. ¡Excelente trabajo!";
    }
    const restMs = lastStep ? this.plan.roundRestMs : this.plan.restMs;
    this.phase = "rest";
    this.restStartMs = timeMs;
    this.restEndMs = timeMs + restMs;
    this.warned10 = false;
    if (lastStep) {
      this.round++;
      this.step = 0;
    } else {
      this.step++;
    }
    const pre = lastStep ? `Terminaste la vuelta ${this.round - 1}. Descansa 2 minutos y medio` : "Descanso";
    return `${pre}. Sigue: ${this.spec.name}, ${this.spec.target}`;
  }

  private startWork(timeMs: number): string {
    this.restBeforeMs = timeMs - this.restStartMs;
    this.phase = "work";
    this.current = this.spec.create();
    this.setReps = [];
    this.setStartMs = timeMs;
    this.lastRepMs = timeMs;
    this.announced = true;
    return `¡Vamos! ${this.intro()}`;
  }

  /** Fin de la sesión: cierra la serie en curso si ya tenía algo. */
  finish(timeMs: number): RepResult | undefined {
    if (this.phase !== "work") return undefined;
    const before = this._reps.length;
    const rep = this.current.finish?.(timeMs);
    if (rep) this.record(rep, timeMs);
    if (this.setReps.length) this.endSet(timeMs);
    return this._reps.length > before ? this._reps.at(-1) : undefined;
  }
}

export function setsToCsv(sets: readonly CircuitSet[]): string {
  const head = ["vuelta", "orden", "ejercicio", "objetivo", "reps", "segundos", "calificacion", "descanso_previo_s", "duracion_s", "errores"];
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = sets.map((s) =>
    [
      s.round,
      s.step,
      q(s.name),
      q(s.target),
      s.reps,
      Math.round(s.holdMs / 1000),
      s.score ?? "",
      s.restBeforeMs === null ? "" : Math.round(s.restBeforeMs / 1000),
      Math.round(s.durationMs / 1000),
      q(s.faults.join("; ")),
    ].join(","),
  );
  return [head.join(","), ...rows].join("\n");
}
