import type { Landmark } from "../pose/landmarks";
import { Body } from "./body";
import { HandstandAnalyzer } from "./handstand";
import { PlankAnalyzer } from "./plank";
import { PushupAnalyzer } from "./pushup";
import { RepAnalyzer } from "./rep-analyzer";
import { DIP, LUNGE, PULLUP, SITUP, SQUAT } from "./specs";
import type { ExerciseAnalyzer, FrameResult, RepResult } from "./types";

/** Tiempo mínimo entre conteos de ejercicios distintos. */
const CROSS_EXERCISE_MS = 300;
/** Tiempo fuera de postura antes de olvidar una lagartija a medias. */
const GUARD_RESET_MS = 500;

/**
 * Reconoce el ejercicio. Corre todos los analizadores a la vez y deja que la repetición
 * completa decida: así no se pierde la primera repetición mientras se "adivina" el ejercicio.
 * Cada analizador rechaza las posturas que no son suyas.
 */
export class AutoAnalyzer implements ExerciseAnalyzer {
  readonly id = "auto";
  readonly name = "Automático";

  private readonly pushup = new PushupAnalyzer();
  private readonly all: ExerciseAnalyzer[] = [
    new HandstandAnalyzer(),
    this.pushup,
    new PlankAnalyzer(),
    new RepAnalyzer(PULLUP),
    new RepAnalyzer(DIP),
    new RepAnalyzer(SITUP),
    new RepAnalyzer(LUNGE),
    new RepAnalyzer(SQUAT),
  ];
  private currentId: string | null = null;
  private pushupSeenMs = -Infinity;
  private last: { id: string; timeMs: number } | null = null;
  private _reps: RepResult[] = [];

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.all.forEach((a) => a.reset());
    this.currentId = null;
    this.pushupSeenMs = -Infinity;
    this.last = null;
    this._reps = [];
  }

  update(lm: Landmark[], timeMs: number, width: number, height: number): FrameResult {
    const frames = new Map<ExerciseAnalyzer, FrameResult>();
    for (const a of this.all) {
      if (a === this.pushup && !this.allowPushup(lm, timeMs, width, height)) continue;
      frames.set(a, a.update(lm, timeMs, width, height));
    }

    let completedRep: RepResult | undefined;
    for (const [a, f] of frames) {
      if (!f.completedRep || completedRep) continue;
      if (this.last && this.last.id !== a.id && timeMs - this.last.timeMs < CROSS_EXERCISE_MS) continue;
      completedRep = this.record(a, f.completedRep);
      this.last = { id: a.id, timeMs };
      this.currentId = a.id;
    }

    const engaged = [...frames].filter(([, f]) => f.engaged).map(([a]) => a.id);
    if (!completedRep && engaged.length && !engaged.includes(this.currentId ?? "")) this.currentId = engaged[0];

    const entry = [...frames].find(([a]) => a.id === this.currentId);
    if (entry && (entry[1].inPosition || completedRep)) {
      const [a, f] = entry;
      return { ...f, completedRep, detected: { id: a.id, name: a.name } };
    }

    this.currentId = null;
    const seen = [...frames.values()].some((f) => f.inPosition);
    return {
      inPosition: false,
      side: null,
      cues: [
        seen
          ? { text: "Te veo: empieza un ejercicio", level: "ok" }
          : { text: "Colócate de lado y que se vea el cuerpo completo", level: "warn" },
      ],
      angles: {},
      highlights: [],
      completedRep,
      detected: null,
    };
  }

  finish(timeMs: number): RepResult | undefined {
    for (const a of this.all) {
      const rep = a.finish?.(timeMs);
      if (rep) return this.record(a, rep);
    }
    return undefined;
  }

  private record(a: ExerciseAnalyzer, rep: RepResult): RepResult {
    const index = this._reps.filter((r) => r.exerciseId === a.id).length + 1;
    const tagged = { ...rep, index, exerciseId: a.id, exerciseName: a.name };
    this._reps.push(tagged);
    return tagged;
  }

  /** Lagartija solo boca abajo y apoyado en las manos (no abdominales ni fondos en banca). */
  private allowPushup(lm: Landmark[], timeMs: number, width: number, height: number): boolean {
    let ok = false;
    if (lm && lm.length >= 29) {
      const b = new Body(lm, width, height);
      ok =
        b.sees("shoulder", "elbow", "wrist", "hip") &&
        b.torsoTilt <= 50 &&
        b.above("shoulder", "wrist") > 0.1 &&
        !(b.sees("knee") && b.above("knee", "hip") > 0.15);
    }
    if (ok) this.pushupSeenMs = timeMs;
    else if (timeMs - this.pushupSeenMs > GUARD_RESET_MS) this.pushup.reset();
    return ok;
  }
}
