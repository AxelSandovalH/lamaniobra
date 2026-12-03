import type { Landmark } from "../pose/landmarks";
import { clamp01, Ema } from "../pose/geometry";
import { Body } from "./body";
import type { Cue, ExerciseAnalyzer, FrameResult, Level, RepResult } from "./types";

/** Criterios del colgado (resistencia en barra). Ajústalos con el instructor. */
export const HANG_CRITERIA = {
  /** Muñeca por encima del hombro (en torsos) para considerar que cuelga. */
  minWristAbove: 0.3,
  /** Torso casi vertical. */
  minTorsoTilt: 60,
  /** Codo por debajo de esto ya es una dominada, no un colgado. */
  minElbowDeg: 120,
  elbowGoodDeg: 160,
  elbowBadDeg: 135,
  swingGoodDeg: 10,
  swingBadDeg: 25,
  /** Sostén más corto que esto no cuenta (ruido o un agarre fallido). */
  holdMinMs: 2000,
  holdGoodMs: 30000,
  graceMs: 600,
  weights: { arms: 30, swing: 30, hold: 40 },
};

interface Hold {
  startMs: number;
  lastMs: number;
  n: number;
  elbow: number;
  swing: number;
}

export class HangAnalyzer implements ExerciseAnalyzer {
  readonly id = "hang";
  readonly name = "Colgado";

  private hold: Hold | null = null;
  private readonly swingEma = new Ema(0.4);
  private _reps: RepResult[] = [];

  constructor(private readonly c = HANG_CRITERIA) {}

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.hold = null;
    this.swingEma.reset();
    this._reps = [];
  }

  update(lm: Landmark[], timeMs: number, width: number, height: number): FrameResult {
    const c = this.c;
    const out = (text: string): FrameResult => ({
      inPosition: false,
      side: null,
      cues: [{ text, level: "warn" }],
      angles: {},
      highlights: [],
      completedRep: this.hold && timeMs - this.hold.lastMs > c.graceMs ? this.finish() : undefined,
    });
    if (!lm || lm.length < 29) return out("No se detecta a nadie en la cámara");

    const b = new Body(lm, width, height);
    if (!b.sees("shoulder", "elbow", "wrist", "hip")) return out("Que se vean manos, brazos y cadera");
    const elbow = b.angle("shoulder", "elbow", "wrist");
    if (
      b.above("wrist", "shoulder") < c.minWristAbove ||
      b.torsoTilt < c.minTorsoTilt ||
      b.above("shoulder", "hip") < 0 ||
      elbow < c.minElbowDeg
    ) {
      return out("Cuélgate de la barra con brazos extendidos");
    }

    const swing = this.swingEma.next(90 - b.torsoTilt);
    let completedRep: RepResult | undefined;
    if (this.hold && timeMs - this.hold.lastMs > c.graceMs) completedRep = this.finish();
    this.hold ??= { startMs: timeMs, lastMs: timeMs, n: 0, elbow: 0, swing: 0 };
    const r = this.hold;
    r.lastMs = timeMs;
    r.n++;
    r.elbow += elbow;
    r.swing += swing;

    const cues: Cue[] = [];
    const armLevel: Level = elbow < c.elbowBadDeg ? "bad" : elbow < c.elbowGoodDeg ? "warn" : "ok";
    if (armLevel !== "ok") cues.push({ text: "Estira los brazos", level: armLevel });
    const swingLevel: Level = swing >= c.swingBadDeg ? "bad" : swing >= c.swingGoodDeg ? "warn" : "ok";
    if (swingLevel !== "ok") cues.push({ text: "Sin balanceo: aprieta abdomen", level: swingLevel });
    if (cues.length === 0) cues.push({ text: "¡Bien, aguanta!", level: "ok" });

    const holdMs = timeMs - r.startMs;
    return {
      inPosition: true,
      side: b.side,
      cues,
      angles: { codo: elbow, balanceo: swing },
      highlights: [
        { from: b.ch.shoulder, to: b.ch.elbow, level: armLevel },
        { from: b.ch.elbow, to: b.ch.wrist, level: armLevel },
        { from: b.ch.shoulder, to: b.ch.hip, level: swingLevel },
      ],
      completedRep,
      engaged: holdMs >= c.holdMinMs,
      holdMs,
    };
  }

  /** Cierra el sostén en curso y lo califica con promedios. */
  finish(): RepResult | undefined {
    const c = this.c;
    const r = this.hold;
    if (!r) return undefined;
    this.hold = null;
    this.swingEma.reset();
    const durationMs = r.lastMs - r.startMs;
    if (durationMs < c.holdMinMs) return undefined;

    const elbow = r.elbow / r.n;
    const swing = r.swing / r.n;
    const w = c.weights;
    const breakdown = {
      brazos: w.arms * clamp01((elbow - c.elbowBadDeg) / (c.elbowGoodDeg - c.elbowBadDeg)),
      balanceo: w.swing * clamp01((c.swingBadDeg - swing) / (c.swingBadDeg - c.swingGoodDeg)),
      sosten: w.hold * clamp01(durationMs / c.holdGoodMs),
    };
    const faults: string[] = [];
    if (elbow < c.elbowGoodDeg) faults.push(`Brazos doblados (${Math.round(elbow)}°)`);
    if (swing > c.swingGoodDeg) faults.push(`Balanceo del cuerpo (${Math.round(swing)}°)`);
    if (durationMs < c.holdGoodMs) faults.push(`Sostén corto (${Math.round(durationMs / 1000)} s)`);

    const rep: RepResult = {
      index: this._reps.length + 1,
      score: Math.round(Object.values(breakdown).reduce((x, y) => x + y, 0)),
      breakdown,
      faults,
      durationMs,
      kind: "hold",
      metrics: { codoMedio: elbow, balanceoMedio: swing },
    };
    this._reps.push(rep);
    return rep;
  }
}
