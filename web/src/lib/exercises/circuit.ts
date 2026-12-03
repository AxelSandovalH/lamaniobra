import type { Landmark } from "../pose/landmarks";
import { HangAnalyzer } from "./hang";
import { PushupAnalyzer } from "./pushup";
import { RepAnalyzer } from "./rep-analyzer";
import { DIP, DIP_HOLD, LUNGE, PIKE_PUSHUP, PULLUP, SQUAT, SUMO_SQUAT } from "./specs";
import type { ExerciseAnalyzer, FrameResult, RepResult } from "./types";

export interface CircuitStep {
  id: string;
  name: string;
  /** Texto del objetivo para mostrar y anunciar. */
  target: string;
  /** Repeticiones: rango [min, max]. */
  reps?: [number, number];
  /** Sostén por tiempo (segundos). */
  holdS?: number;
  /** Isometría abajo en la última repetición (segundos). */
  bottomHoldS?: number;
  /** Sin conteo automático: el instructor cierra la serie con el botón. */
  manual?: boolean;
  create: () => ExerciseAnalyzer;
}

export interface Block {
  name: string;
  /** "Vuelta" o "Serie": cómo se le dice a cada repetición del bloque. */
  setLabel: string;
  sets: number;
  steps: CircuitStep[];
  /** Descanso al terminar cada serie (o vuelta) del bloque. */
  restMs: number;
  /** Descanso entre ejercicios de una misma serie. Sin valor: se pasa directo (biserie, triserie). */
  stepRestMs?: number;
  /** Descanso mínimo entre ejercicios: después se puede empezar antes. */
  stepRestMinMs?: number;
}

export interface Routine {
  id: string;
  name: string;
  blocks: Block[];
}

/** Paso sin detección: muestra la meta y espera el botón "Terminar serie". */
export class ManualAnalyzer implements ExerciseAnalyzer {
  readonly id = "manual";
  readonly name = "Manual";
  readonly reps: RepResult[] = [];
  reset() {}
  update(): FrameResult {
    return {
      inPosition: false,
      side: null,
      cues: [{ text: "Sin conteo automático: presiona «Terminar serie» al acabar", level: "warn" }],
      angles: {},
      highlights: [],
    };
  }
}

/** Circuito de la simulación con usuarios. Se hace 3 veces en este orden. */
export const CIRCUIT: Routine = {
  id: "circuit",
  name: "Circuito",
  blocks: [
    {
      name: "Circuito",
      setLabel: "Vuelta",
      sets: 3,
      restMs: 150_000,
      stepRestMs: 60_000,
      stepRestMinMs: 30_000,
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
      ],
    },
  ],
};

/** Rutina de empuje (enfocada en empuje vertical): cuatro bloques de 4 series. */
export const PUSH_ROUTINE: Routine = {
  id: "push",
  name: "Rutina de empuje",
  blocks: [
    {
      name: "Empuje",
      setLabel: "Serie",
      sets: 4,
      restMs: 120_000,
      steps: [
        {
          id: "dip-bars-iso",
          name: "Fondos en paralelas",
          target: "6 a 8 repeticiones; en la última aguanta 10 segundos abajo",
          reps: [6, 8],
          bottomHoldS: 10,
          create: () => new RepAnalyzer(DIP_HOLD),
        },
      ],
    },
    {
      name: "Pecho",
      setLabel: "Serie",
      sets: 4,
      restMs: 90_000,
      steps: [
        { id: "pushup-decline", name: "Lagartijas declinadas", target: "10 repeticiones, pies elevados", reps: [10, 10], create: () => new PushupAnalyzer() },
        { id: "pushup-floor", name: "Lagartijas en el suelo", target: "10 repeticiones", reps: [10, 10], create: () => new PushupAnalyzer() },
        { id: "pushup-incline", name: "Lagartijas inclinadas", target: "10 repeticiones, manos elevadas", reps: [10, 10], create: () => new PushupAnalyzer() },
      ],
    },
    {
      name: "Hombro",
      setLabel: "Serie",
      sets: 4,
      restMs: 120_000,
      steps: [
        { id: "pike-pushup", name: "Lagartijas pike", target: "6 a 8 repeticiones", reps: [6, 8], create: () => new RepAnalyzer(PIKE_PUSHUP) },
        {
          id: "shoulder-taps",
          name: "Palmadas al hombro en plancha",
          target: "10 por brazo",
          manual: true,
          create: () => new ManualAnalyzer(),
        },
      ],
    },
    {
      name: "Tríceps",
      setLabel: "Serie",
      sets: 4,
      restMs: 90_000,
      steps: [
        {
          id: "dip-bench-iso",
          name: "Fondos en banco",
          target: "10 repeticiones y 10 segundos abajo",
          reps: [10, 10],
          bottomHoldS: 10,
          create: () => new RepAnalyzer(DIP_HOLD),
        },
      ],
    },
  ],
};

/** Tiempo sin repeticiones, ya cumplido el mínimo, para dar la serie por terminada. */
const DONE_IDLE_MS = 6_000;
/** Tiempo sin repeticiones, sin llegar al mínimo, para darla por terminada (se rindió). */
const GIVE_UP_IDLE_MS = 20_000;
/** Abajo más de esto = está haciendo la isometría. */
const ISO_STARTED_MS = 1_500;
/** Tras la isometría: si no logra subir en este tiempo, se cierra la serie. */
const ISO_UP_MS = 8_000;

export interface CircuitSet {
  block: number;
  blockName: string;
  round: number;
  step: number;
  id: string;
  name: string;
  target: string;
  reps: number;
  holdMs: number;
  manual: boolean;
  score: number | null;
  faults: string[];
  /** Descanso real tomado antes de esta serie (null si fue directo). */
  restBeforeMs: number | null;
  durationMs: number;
}

export interface CircuitView {
  phase: "work" | "rest" | "done";
  block: number;
  blocks: number;
  blockName: string;
  setLabel: string;
  round: number;
  rounds: number;
  step: number;
  steps: number;
  name: string;
  target: string;
  count: number;
  manual?: boolean;
  /** Solo en descanso. */
  restLeftMs?: number;
  canSkip?: boolean;
  next?: { name: string; target: string };
}

/** "2 minutos y medio", "1 minuto", "30 segundos". */
function sayDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} segundos`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  const min = `${m} ${m === 1 ? "minuto" : "minutos"}`;
  return rest === 0 ? min : rest === 30 ? `${min} y medio` : `${min} ${rest} segundos`;
}

/**
 * Guía una rutina por bloques: corre el analizador del ejercicio en turno, cierra la serie
 * al llegar al objetivo (o cuando el alumno deja de moverse) y controla los descansos.
 */
export class CircuitAnalyzer implements ExerciseAnalyzer {
  readonly id: string;
  readonly name: string;

  private phase: CircuitView["phase"] = "work";
  private block = 0;
  private round = 1;
  private step = 0;
  private current: ExerciseAnalyzer;
  private setReps: RepResult[] = [];
  private setStartMs: number | null = null;
  private lastRepMs = 0;
  private restStartMs = 0;
  private restEndMs = 0;
  private restMinMs = Infinity;
  private restBeforeMs: number | null = null;
  private bottomMaxMs = 0;
  private isoCued = false;
  private isoDoneMs: number | null = null;
  private warned10 = false;
  private announced = false;
  private _reps: RepResult[] = [];
  private _sets: CircuitSet[] = [];

  constructor(readonly routine: Routine = CIRCUIT) {
    this.id = routine.id;
    this.name = routine.name;
    this.current = this.spec.create();
  }

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  get sets(): readonly CircuitSet[] {
    return this._sets;
  }

  private get blk(): Block {
    return this.routine.blocks[this.block];
  }

  private get spec(): CircuitStep {
    return this.blk.steps[this.step];
  }

  reset() {
    this.phase = "work";
    this.block = 0;
    this.round = 1;
    this.step = 0;
    this.restBeforeMs = null;
    this.announced = false;
    this._reps = [];
    this._sets = [];
    this.beginSet(null);
  }

  private beginSet(timeMs: number | null) {
    this.current = this.spec.create();
    this.setReps = [];
    this.setStartMs = timeMs;
    this.lastRepMs = timeMs ?? 0;
    this.bottomMaxMs = 0;
    this.isoCued = false;
    this.isoDoneMs = null;
  }

  view(timeMs: number): CircuitView {
    const s = this.spec;
    const b = this.blk;
    const v: CircuitView = {
      phase: this.phase,
      block: this.block + 1,
      blocks: this.routine.blocks.length,
      blockName: b.name,
      setLabel: b.setLabel,
      round: this.round,
      rounds: b.sets,
      step: this.step + 1,
      steps: b.steps.length,
      name: s.name,
      target: s.target,
      count: this.setReps.length,
      manual: s.manual,
    };
    if (this.phase === "rest") {
      v.restLeftMs = Math.max(0, this.restEndMs - timeMs);
      v.canSkip = this.canSkip(timeMs);
      v.next = { name: s.name, target: s.target };
    }
    return v;
  }

  canSkip(timeMs: number): boolean {
    return this.phase === "rest" && timeMs - this.restStartMs >= this.restMinMs;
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
      return { ...base, cues: [{ text: "¡Rutina terminada!", level: "ok" }], circuit: this.view(timeMs) };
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

    let holdMs = f.holdMs;
    let ended = false;
    if (s.manual) {
      // Solo con el botón.
    } else if (s.holdS !== undefined) {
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
      const bottom = f.bottomMs ?? 0;
      if (s.bottomHoldS !== undefined) {
        this.bottomMaxMs = Math.max(this.bottomMaxMs, bottom);
        if (bottom >= ISO_STARTED_MS) holdMs = bottom;
        if (bottom >= ISO_STARTED_MS && !this.isoCued) {
          this.isoCued = true;
          say.push("Aguanta abajo");
        }
        if (this.isoDoneMs === null && bottom >= s.bottomHoldS * 1000) {
          this.isoDoneMs = timeMs;
          say.push("¡Sube!");
        }
      }
      if (this.isoDoneMs !== null) {
        // Isometría cumplida: termina al subir, al soltar o si ya no puede.
        const since = timeMs - this.isoDoneMs;
        if (completedRep || (!f.engaged && since > 2_000) || since > ISO_UP_MS) ended = true;
      } else if (s.bottomHoldS === undefined && n >= s.reps[1]) ended = true;
      else if (n >= s.reps[0] && !f.engaged && idle > DONE_IDLE_MS) ended = true;
      else if (n > 0 && !f.engaged && idle > GIVE_UP_IDLE_MS) ended = true;
    }
    if (ended) say.push(this.endSet(timeMs));

    return {
      ...f,
      holdMs,
      completedRep,
      detected: { id: s.id, name: s.name },
      announce: say.length ? say.join(". ") : undefined,
      circuit: this.view(timeMs),
    };
  }

  private intro(): string {
    const s = this.spec;
    const b = this.blk;
    let pre = "";
    if (this.step === 0) {
      if (this.round === 1 && this.routine.blocks.length > 1) pre += `Bloque de ${b.name}. `;
      pre += `${b.setLabel} ${this.round} de ${b.sets}. `;
    }
    return `${pre}${s.name}, ${s.target}`;
  }

  private record(rep: RepResult, timeMs: number): RepResult {
    const s = this.spec;
    const tagged: RepResult = { ...rep, index: this.setReps.length + 1, exerciseId: s.id, exerciseName: s.name };
    this.setReps.push(tagged);
    this._reps.push(tagged);
    this.lastRepMs = timeMs;
    return tagged;
  }

  /** Cierra la serie en curso (al llegar al objetivo o a mano) y pasa al descanso o al siguiente ejercicio. */
  endSet(timeMs: number): string {
    if (this.phase !== "work") return "";
    const s = this.spec;
    const b = this.blk;
    const rep = this.current.finish?.(timeMs);
    if (rep) this.record(rep, timeMs);
    const reps = this.setReps;
    const isHold = s.holdS !== undefined;
    this._sets.push({
      block: this.block + 1,
      blockName: b.name,
      round: this.round,
      step: this.step + 1,
      id: s.id,
      name: s.name,
      target: s.target,
      reps: isHold ? 0 : reps.length,
      holdMs: isHold
        ? reps.reduce((a, r) => a + r.durationMs, 0)
        : s.bottomHoldS !== undefined && this.bottomMaxMs >= ISO_STARTED_MS
          ? this.bottomMaxMs
          : 0,
      manual: !!s.manual,
      score: reps.length ? Math.round(reps.reduce((a, r) => a + r.score, 0) / reps.length) : null,
      faults: [...new Set(reps.flatMap((r) => r.faults.map((f) => f.replace(/\s*\(.*\)$/, ""))))],
      restBeforeMs: this.restBeforeMs,
      durationMs: timeMs - (this.setStartMs ?? timeMs),
    });

    // Siguiente posición: ejercicio → serie → bloque.
    let restMs: number;
    let pre: string;
    if (this.step < b.steps.length - 1) {
      this.step++;
      restMs = b.stepRestMs ?? 0;
      this.restMinMs = b.stepRestMinMs ?? restMs;
      if (restMs === 0) {
        this.restBeforeMs = null;
        this.beginSet(timeMs);
        this.announced = true;
        return `Sigue: ${this.intro()}`;
      }
      pre = "Descanso";
    } else if (this.round < b.sets) {
      pre = `Terminaste la ${b.setLabel.toLowerCase()} ${this.round}. Descansa ${sayDuration(b.restMs)}`;
      this.round++;
      this.step = 0;
      restMs = b.restMs;
      this.restMinMs = restMs;
    } else if (this.block < this.routine.blocks.length - 1) {
      pre = `Terminaste el bloque de ${b.name}. Descansa ${sayDuration(b.restMs)}`;
      this.block++;
      this.round = 1;
      this.step = 0;
      restMs = b.restMs;
      this.restMinMs = restMs;
    } else {
      this.phase = "done";
      return "Rutina terminada. ¡Excelente trabajo!";
    }
    this.phase = "rest";
    this.restStartMs = timeMs;
    this.restEndMs = timeMs + restMs;
    this.warned10 = false;
    return `${pre}. Sigue: ${this.spec.name}, ${this.spec.target}`;
  }

  private startWork(timeMs: number): string {
    this.restBeforeMs = timeMs - this.restStartMs;
    this.phase = "work";
    this.beginSet(timeMs);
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
  const head = [
    "bloque",
    "serie",
    "orden",
    "ejercicio",
    "objetivo",
    "reps",
    "segundos",
    "calificacion",
    "descanso_previo_s",
    "duracion_s",
    "errores",
  ];
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = sets.map((s) =>
    [
      q(s.blockName),
      s.round,
      s.step,
      q(s.name),
      q(s.target),
      s.manual ? "" : s.reps,
      Math.round(s.holdMs / 1000),
      s.score ?? "",
      s.restBeforeMs === null ? "" : Math.round(s.restBeforeMs / 1000),
      Math.round(s.durationMs / 1000),
      q(s.faults.join("; ")),
    ].join(","),
  );
  return [head.join(","), ...rows].join("\n");
}
