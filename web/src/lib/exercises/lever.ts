import type { Landmark } from "../pose/landmarks";
import { clamp01, Ema } from "../pose/geometry";
import { Body } from "./body";
import type { Cue, ExerciseAnalyzer, FrameResult, Level, RepResult } from "./types";

/**
 * Estáticos con el cuerpo horizontal en el aire: front lever (colgado) y planche (en apoyo).
 * Criterios del instructor: ajústalos con él después de probar con alumnos reales.
 */
export const LEVER_CRITERIA = {
  /** Torso más inclinado que esto todavía no es la posición. */
  maxTiltDeg: 35,
  /** Distancia vertical mínima entre manos y hombros, en torsos. */
  minArms: 0.35,
  /** Planche: pies por encima de las manos (en torsos). En el piso sería una plancha. */
  minFeet: 0.3,
  minElbowDeg: 115,
  tiltGoodDeg: 8,
  tiltBadDeg: 30,
  lineGoodDeg: 12,
  lineBadDeg: 45,
  elbowGoodDeg: 162,
  elbowBadDeg: 135,
  kneeGoodDeg: 162,
  kneeBadDeg: 130,
  /** Sostén más corto que esto no cuenta. */
  holdMinMs: 1000,
  holdGoodMs: 5000,
  graceMs: 500,
  weights: { tilt: 30, line: 25, arms: 20, legs: 10, hold: 15 },
};

const KINDS = {
  "front-lever": { name: "Front lever", side: 1, setup: "Cuélgate y sube el cuerpo hasta quedar horizontal" },
  planche: { name: "Planche", side: -1, setup: "Apoya las manos y levanta el cuerpo hasta quedar horizontal" },
} as const;

interface Hold {
  startMs: number;
  lastMs: number;
  n: number;
  tilt: number;
  line: number;
  elbow: number;
  knee: number;
}

/** 0 en `bad`, 1 en `good`. */
const quality = (v: number, good: number, bad: number) => clamp01((v - bad) / (good - bad));

export class LeverAnalyzer implements ExerciseAnalyzer {
  readonly name: string;
  private hold: Hold | null = null;
  private readonly tiltEma = new Ema(0.5);
  private _reps: RepResult[] = [];

  constructor(
    readonly id: keyof typeof KINDS,
    private readonly c = LEVER_CRITERIA,
  ) {
    this.name = KINDS[id].name;
  }

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.hold = null;
    this.tiltEma.reset();
    this._reps = [];
  }

  update(lm: Landmark[], timeMs: number, width: number, height: number): FrameResult {
    const { c } = this;
    const kind = KINDS[this.id];
    const lost = () => (this.hold && timeMs - this.hold.lastMs > c.graceMs ? this.finish() : undefined);
    const out = (text: string): FrameResult => ({
      inPosition: false,
      side: null,
      cues: [{ text, level: "warn" }],
      angles: {},
      highlights: [],
      completedRep: lost(),
    });
    if (!lm || lm.length < 29) return out("No se detecta a nadie en la cámara");

    const b = new Body(lm, width, height);
    if (!b.sees("shoulder", "elbow", "wrist", "hip", "knee", "ankle")) {
      return out("Colócate de lado: que se vea el cuerpo completo");
    }
    const elbow = b.angle("shoulder", "elbow", "wrist");
    if (
      b.torsoTilt > c.maxTiltDeg ||
      b.above("wrist", "shoulder") * kind.side < c.minArms ||
      elbow < c.minElbowDeg ||
      (this.id === "planche" && b.above("ankle", "wrist") < c.minFeet)
    ) {
      return out(kind.setup);
    }

    const completedRep = lost();
    const tilt = this.tiltEma.next(b.torsoTilt);
    const line = 180 - b.angle("shoulder", "hip", "knee");
    const knee = b.angle("hip", "knee", "ankle");
    this.hold ??= { startMs: timeMs, lastMs: timeMs, n: 0, tilt: 0, line: 0, elbow: 0, knee: 0 };
    const r = this.hold;
    r.lastMs = timeMs;
    r.n++;
    r.tilt += tilt;
    r.line += line;
    r.elbow += elbow;
    r.knee += knee;

    const cues: Cue[] = [];
    const judge = (v: number, good: number, bad: number, text: string): Level => {
      const q = quality(v, good, bad);
      const level: Level = q >= 0.75 ? "ok" : q > 0 ? "warn" : "bad";
      if (level !== "ok") cues.push({ text, level });
      return level;
    };
    const low = b.above("hip", "shoulder") < 0;
    const tiltLevel = judge(tilt, c.tiltGoodDeg, c.tiltBadDeg, low ? "Sube la cadera: cuerpo horizontal" : "Baja la cadera: cuerpo horizontal");
    const lineLevel = judge(line, c.lineGoodDeg, c.lineBadDeg, "Abre la cadera: cuerpo en línea recta");
    const armLevel = judge(elbow, c.elbowGoodDeg, c.elbowBadDeg, "Estira los brazos por completo");
    const kneeLevel = judge(knee, c.kneeGoodDeg, c.kneeBadDeg, "Estira las rodillas");
    if (cues.length === 0) cues.push({ text: "¡Perfecto, aguanta!", level: "ok" });

    const holdMs = timeMs - r.startMs;
    return {
      inPosition: true,
      side: b.side,
      cues,
      angles: { inclinacion: tilt, cadera: line, codo: elbow },
      highlights: [
        { from: b.ch.shoulder, to: b.ch.elbow, level: armLevel },
        { from: b.ch.elbow, to: b.ch.wrist, level: armLevel },
        { from: b.ch.shoulder, to: b.ch.hip, level: tiltLevel },
        { from: b.ch.hip, to: b.ch.knee, level: lineLevel },
        { from: b.ch.knee, to: b.ch.ankle, level: kneeLevel },
      ],
      completedRep,
      engaged: holdMs >= c.holdMinMs,
      holdMs,
    };
  }

  /** Cierra el sostén en curso y lo califica con promedios. */
  finish(): RepResult | undefined {
    const { c } = this;
    const r = this.hold;
    if (!r) return undefined;
    this.hold = null;
    this.tiltEma.reset();
    const durationMs = r.lastMs - r.startMs;
    if (durationMs < c.holdMinMs) return undefined;

    const [tilt, line, elbow, knee] = [r.tilt, r.line, r.elbow, r.knee].map((v) => v / r.n);
    const w = c.weights;
    const breakdown = {
      horizontal: w.tilt * quality(tilt, c.tiltGoodDeg, c.tiltBadDeg),
      lineaCorporal: w.line * quality(line, c.lineGoodDeg, c.lineBadDeg),
      brazos: w.arms * quality(elbow, c.elbowGoodDeg, c.elbowBadDeg),
      piernas: w.legs * quality(knee, c.kneeGoodDeg, c.kneeBadDeg),
      sosten: w.hold * clamp01(durationMs / c.holdGoodMs),
    };
    const faults: string[] = [];
    if (tilt > c.tiltGoodDeg) faults.push(`Cuerpo inclinado (${Math.round(tilt)}°)`);
    if (line > c.lineGoodDeg) faults.push(`Cadera doblada (${Math.round(line)}°)`);
    if (elbow < c.elbowGoodDeg) faults.push(`Brazos doblados (${Math.round(elbow)}°)`);
    if (knee < c.kneeGoodDeg) faults.push(`Rodillas dobladas (${Math.round(knee)}°)`);

    const rep: RepResult = {
      index: this._reps.length + 1,
      score: Math.round(Object.values(breakdown).reduce((x, y) => x + y, 0)),
      breakdown,
      faults,
      durationMs,
      kind: "hold",
      metrics: { inclinacionMedia: tilt, caderaMedia: line, codoMedio: elbow, rodillaMedia: knee },
    };
    this._reps.push(rep);
    return rep;
  }
}
