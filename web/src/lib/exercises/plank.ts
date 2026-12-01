import type { Landmark } from "../pose/landmarks";
import { angleDeg, clamp01, Ema, tiltFromHorizontalDeg } from "../pose/geometry";
import { Body } from "./body";
import type { Cue, ExerciseAnalyzer, FrameResult, Level, RepResult } from "./types";

/** Criterios de la plancha (antebrazos o brazos extendidos). Ajústalos con el instructor. */
export const PLANK_CRITERIA = {
  /** Máxima inclinación del torso y de la línea hombro–tobillo. */
  maxTiltDeg: 35,
  /** Altura mínima del hombro sobre el apoyo (en torsos): descarta estar acostado. */
  minSupport: 0.3,
  /** Desviación de cadera a partir de la cual ya no es plancha (p. ej. cuadrupedia). */
  notPlankDeg: 40,
  bodyLineGoodDeg: 8,
  bodyLineWarnDeg: 15,
  bodyLineBadDeg: 25,
  kneeGoodDeg: 160,
  kneeBadDeg: 135,
  /** Si el codo se mueve más que esto ya es otra cosa (lagartija). */
  elbowMoveDeg: 25,
  /** Sostén más corto que esto no cuenta (así la pausa entre lagartijas no es plancha). */
  holdMinMs: 5000,
  holdGoodMs: 30000,
  /** Tolerancia a perder la pose. */
  graceMs: 500,
  weights: { bodyLine: 60, legs: 20, hold: 20 },
};

interface Hold {
  startMs: number;
  lastMs: number;
  elbow: number;
  n: number;
  dev: number;
  signed: number;
  knee: number;
}

export class PlankAnalyzer implements ExerciseAnalyzer {
  readonly id = "plank";
  readonly name = "Plancha";

  private hold: Hold | null = null;
  private readonly devEma = new Ema(0.5);
  private readonly elbowEma = new Ema(0.5);
  private _reps: RepResult[] = [];

  constructor(private readonly c = PLANK_CRITERIA) {}

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.hold = null;
    this.devEma.reset();
    this.elbowEma.reset();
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
    if (!b.sees("shoulder", "elbow", "wrist", "hip", "knee", "ankle")) {
      return out("Colócate de lado: que se vea el cuerpo completo");
    }
    const [s, h, a] = [b.at("shoulder"), b.at("hip"), b.at("ankle")];
    const support = Math.max(b.above("shoulder", "elbow"), b.above("shoulder", "wrist"));
    const rawDev = 180 - angleDeg(s, h, a);
    if (
      b.torsoTilt > c.maxTiltDeg ||
      tiltFromHorizontalDeg(s, a) > c.maxTiltDeg ||
      support < c.minSupport ||
      rawDev > c.notPlankDeg
    ) {
      return out("Ponte en posición de plancha");
    }

    const t = (h.x - s.x) / (a.x - s.x || 1e-6);
    const signed = this.devEma.next((h.y > s.y + t * (a.y - s.y) ? 1 : -1) * rawDev);
    const dev = Math.abs(signed);
    const knee = b.angle("hip", "knee", "ankle");
    const elbow = this.elbowEma.next(b.angle("shoulder", "elbow", "wrist"));

    let completedRep: RepResult | undefined;
    if (this.hold && timeMs - this.hold.lastMs > c.graceMs) completedRep = this.finish();
    if (this.hold && Math.abs(elbow - this.hold.elbow) > c.elbowMoveDeg) completedRep = this.finish();
    this.hold ??= { startMs: timeMs, lastMs: timeMs, elbow, n: 0, dev: 0, signed: 0, knee: 0 };
    const r = this.hold;
    r.lastMs = timeMs;
    r.n++;
    r.dev += dev;
    r.signed += signed;
    r.knee += knee;

    const cues: Cue[] = [];
    const level: Level = dev >= c.bodyLineBadDeg ? "bad" : dev >= c.bodyLineWarnDeg ? "warn" : "ok";
    if (level !== "ok") {
      cues.push({ text: signed > 0 ? "Sube la cadera: aprieta abdomen y glúteos" : "Baja la cadera: cuerpo en línea recta", level });
    }
    const kneeLevel: Level = knee < c.kneeBadDeg ? "bad" : knee < c.kneeGoodDeg ? "warn" : "ok";
    if (kneeLevel !== "ok") cues.push({ text: "Estira las rodillas", level: kneeLevel });
    if (cues.length === 0) cues.push({ text: "¡Buena plancha, aguanta!", level: "ok" });

    const holdMs = timeMs - r.startMs;
    return {
      inPosition: true,
      side: b.side,
      cues,
      angles: { cadera: signed, rodilla: knee },
      highlights: [
        { from: b.ch.shoulder, to: b.ch.hip, level },
        { from: b.ch.hip, to: b.ch.knee, level },
        { from: b.ch.knee, to: b.ch.ankle, level: kneeLevel },
      ],
      completedRep,
      engaged: holdMs >= c.holdMinMs,
      holdMs,
    };
  }

  /** Cierra el sostén en curso. Califica con promedios: el colapso final no arruina la serie. */
  finish(): RepResult | undefined {
    const c = this.c;
    const r = this.hold;
    if (!r) return undefined;
    this.hold = null;
    this.devEma.reset();
    const durationMs = r.lastMs - r.startMs;
    if (durationMs < c.holdMinMs) return undefined;

    const dev = r.dev / r.n;
    const signed = r.signed / r.n;
    const knee = r.knee / r.n;
    const w = c.weights;
    const breakdown = {
      lineaCorporal: w.bodyLine * clamp01((c.bodyLineBadDeg - dev) / (c.bodyLineBadDeg - c.bodyLineGoodDeg)),
      piernas: w.legs * clamp01((knee - c.kneeBadDeg) / (c.kneeGoodDeg - c.kneeBadDeg)),
      sosten: w.hold * clamp01(durationMs / c.holdGoodMs),
    };
    const faults: string[] = [];
    if (dev > c.bodyLineGoodDeg) faults.push(`${signed > 0 ? "Cadera caída" : "Cadera levantada"} (${Math.round(dev)}°)`);
    if (knee < c.kneeGoodDeg) faults.push(`Rodillas dobladas (${Math.round(knee)}°)`);

    const rep: RepResult = {
      index: this._reps.length + 1,
      score: Math.round(Object.values(breakdown).reduce((x, y) => x + y, 0)),
      breakdown,
      faults,
      durationMs,
      kind: "hold",
      metrics: { desviacionMedia: dev, rodillaMedia: knee },
    };
    this._reps.push(rep);
    return rep;
  }
}
