import { CHAINS, type Landmark, type Side } from "../pose/landmarks";
import { angleDeg, clamp01, Ema, tiltFromHorizontalDeg, toPx, type Vec2 } from "../pose/geometry";
import type { Cue, ExerciseAnalyzer, FrameResult, Level, RepResult } from "./types";

/**
 * Criterios de la parada de manos. Estos números son el "criterio del instructor":
 * ajústalos con él después de probar con alumnos reales.
 */
export const HANDSTAND_CRITERIA = {
  /** Confianza mínima de MediaPipe para usar un punto. */
  minVisibility: 0.5,
  /** Inclinación mínima (respecto a la horizontal) de la línea muñeca–tobillo para considerar "vertical". */
  minVerticalTiltDeg: 55,

  /** Codo por encima de esto = brazos extendidos. */
  elbowGoodDeg: 165,
  elbowBadDeg: 140,

  /** Rodilla por encima de esto = piernas estiradas. */
  kneeGoodDeg: 165,
  kneeBadDeg: 140,

  /** Desviación de la cadera respecto a la línea muñeca–tobillo (grados). */
  bodyLineGoodDeg: 10,
  bodyLineWarnDeg: 15,
  bodyLineBadDeg: 25,

  /** Sostén más corto que esto no cuenta como intento. */
  holdMinMs: 800,
  /** Sostén completo para el puntaje máximo de tempo. */
  holdGoodMs: 3000,

  /** Peso de cada criterio en la calificación (suman 100). */
  weights: { bodyLine: 40, arms: 25, legs: 25, tempo: 10 },
};

export type HandstandCriteria = typeof HANDSTAND_CRITERIA;

type Phase = "setup" | "hold";

interface HoldTracker {
  startMs: number;
  maxDev: number;
  minElbow: number;
  minKnee: number;
}

export class HandstandAnalyzer implements ExerciseAnalyzer {
  readonly id = "handstand";
  readonly name = "Parada de manos";

  private phase: Phase = "setup";
  private current: HoldTracker | null = null;
  private readonly lineEma = new Ema(0.5);
  private _reps: RepResult[] = [];

  constructor(private readonly c: HandstandCriteria = HANDSTAND_CRITERIA) {}

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.phase = "setup";
    this.current = null;
    this.lineEma.reset();
    this._reps = [];
  }

  /** Elige el lado del cuerpo que mejor ve la cámara. */
  private pickSide(lm: Landmark[]): Side {
    const score = (s: Side) => {
      const ch = CHAINS[s];
      return [ch.shoulder, ch.elbow, ch.wrist, ch.hip].reduce((acc, i) => acc + (lm[i]?.visibility ?? 0), 0);
    };
    return score("left") >= score("right") ? "left" : "right";
  }

  update(lm: Landmark[], timeMs: number, width: number, height: number): FrameResult {
    const c = this.c;
    const empty: FrameResult = { inPosition: false, side: null, cues: [], angles: {}, highlights: [] };
    if (!lm || lm.length < 29) {
      return { ...empty, cues: [{ text: "No se detecta a nadie en la cámara", level: "warn" }] };
    }

    const side = this.pickSide(lm);
    const ch = CHAINS[side];
    const vis = (i: number) => (lm[i]?.visibility ?? 0) >= c.minVisibility;

    if (![ch.shoulder, ch.elbow, ch.wrist, ch.hip].every(vis)) {
      return {
        ...empty,
        side,
        cues: [{ text: "Colócate de lado a la cámara: que se vean brazo, hombro y cadera", level: "warn" }],
      };
    }

    const P = (i: number): Vec2 => toPx(lm[i], width, height);
    const shoulder = P(ch.shoulder);
    const elbowPt = P(ch.elbow);
    const wrist = P(ch.wrist);
    const hip = P(ch.hip);
    const ankleVisible = vis(ch.ankle);
    const kneeVisible = vis(ch.knee);
    // Si los pies salen de cuadro usamos la rodilla como extremo de la línea.
    const endIdx = ankleVisible ? ch.ankle : kneeVisible ? ch.knee : null;
    if (endIdx === null) {
      return {
        ...empty,
        side,
        cues: [{ text: "Aléjate un poco: necesito ver tus piernas y pies", level: "warn" }],
      };
    }
    const end = P(endIdx);

    const tilt = tiltFromHorizontalDeg(wrist, end);
    // Invertido: pies sobre cadera y cadera sobre hombro. Sin los pies, agacharse a tocar
    // el piso (cadera arriba, manos junto a los tobillos) se confundiría con un sostén.
    const inverted = hip.y < shoulder.y && end.y < hip.y;

    if (tilt < c.minVerticalTiltDeg || !inverted) {
      let completedRep: RepResult | undefined;
      if (this.phase === "hold" && this.current) {
        const durationMs = timeMs - this.current.startMs;
        if (durationMs >= c.holdMinMs) {
          completedRep = this.scoreHold(this.current, durationMs);
          this._reps.push(completedRep);
        }
      }
      this.phase = "setup";
      this.current = null;
      return {
        ...empty,
        side,
        cues: [{ text: "Ponte en posición vertical: manos en el piso, piernas arriba", level: "warn" }],
        completedRep,
      };
    }

    // --- Medidas del cuadro ---
    const elbow = angleDeg(shoulder, elbowPt, wrist);
    const knee = ankleVisible && kneeVisible ? angleDeg(hip, P(ch.knee), P(ch.ankle)) : 180;
    const lineAngle = angleDeg(wrist, hip, end);
    const dev = this.lineEma.next(180 - lineAngle);

    const angles: Record<string, number> = { codo: elbow, cadera: dev, rodilla: knee };

    // --- Corrección en vivo ---
    const cues: Cue[] = [];
    const lineLevel: Level = dev >= c.bodyLineWarnDeg ? (dev >= c.bodyLineBadDeg ? "bad" : "warn") : "ok";
    if (dev >= c.bodyLineWarnDeg) {
      cues.push({ text: "Mantén el cuerpo recto: sin arquear ni doblar la cadera", level: lineLevel });
    }

    const elbowLevel: Level = elbow >= c.elbowGoodDeg ? "ok" : elbow >= c.elbowBadDeg ? "warn" : "bad";
    if (elbow < c.elbowGoodDeg) cues.push({ text: "Estira los brazos por completo", level: elbowLevel });

    const kneeLevel: Level = knee >= c.kneeGoodDeg ? "ok" : knee >= c.kneeBadDeg ? "warn" : "bad";
    if (knee < c.kneeGoodDeg) cues.push({ text: "Junta y estira las piernas", level: kneeLevel });

    // --- Sostén: arranca en cuanto detecta la inversión, se califica al salir de ella. ---
    if (this.phase === "setup") {
      this.phase = "hold";
      this.current = { startMs: timeMs, maxDev: dev, minElbow: elbow, minKnee: knee };
    } else if (this.current) {
      this.current.maxDev = Math.max(this.current.maxDev, dev);
      this.current.minElbow = Math.min(this.current.minElbow, elbow);
      this.current.minKnee = Math.min(this.current.minKnee, knee);
    }

    if (cues.length === 0) cues.push({ text: "¡Buen equilibrio!", level: "ok" });

    const highlights: FrameResult["highlights"] = [
      { from: ch.shoulder, to: ch.elbow, level: elbowLevel },
      { from: ch.elbow, to: ch.wrist, level: elbowLevel },
      { from: ch.shoulder, to: ch.hip, level: lineLevel },
      { from: ch.hip, to: endIdx, level: lineLevel },
    ];
    if (ankleVisible && kneeVisible) {
      highlights.push({ from: ch.hip, to: ch.knee, level: kneeLevel }, { from: ch.knee, to: ch.ankle, level: kneeLevel });
    }

    const holdMs = this.current ? timeMs - this.current.startMs : 0;
    return { inPosition: true, side, cues, angles, highlights, engaged: true, holdMs };
  }

  finish(timeMs: number): RepResult | undefined {
    const r = this.current;
    this.phase = "setup";
    this.current = null;
    if (!r || timeMs - r.startMs < this.c.holdMinMs) return undefined;
    const rep = this.scoreHold(r, timeMs - r.startMs);
    this._reps.push(rep);
    return rep;
  }

  private scoreHold(r: HoldTracker, durationMs: number): RepResult {
    const c = this.c;
    const w = c.weights;

    const breakdown = {
      lineaCorporal: w.bodyLine * clamp01((c.bodyLineBadDeg - r.maxDev) / (c.bodyLineBadDeg - c.bodyLineGoodDeg)),
      brazos: w.arms * clamp01((r.minElbow - c.elbowBadDeg) / (c.elbowGoodDeg - c.elbowBadDeg)),
      piernas: w.legs * clamp01((r.minKnee - c.kneeBadDeg) / (c.kneeGoodDeg - c.kneeBadDeg)),
      sosten: w.tempo * clamp01(durationMs / c.holdGoodMs),
    };

    const faults: string[] = [];
    if (r.maxDev > c.bodyLineGoodDeg) faults.push(`Cuerpo no recto (desviación de ${Math.round(r.maxDev)}°)`);
    if (r.minElbow < c.elbowGoodDeg) faults.push(`Brazos doblados (codo a ${Math.round(r.minElbow)}°)`);
    if (r.minKnee < c.kneeGoodDeg) faults.push(`Piernas dobladas (rodilla a ${Math.round(r.minKnee)}°)`);

    const score = Object.values(breakdown).reduce((a, b) => a + b, 0);

    return {
      index: this._reps.length + 1,
      score: Math.round(Math.max(0, Math.min(100, score))),
      breakdown,
      faults,
      durationMs,
      kind: "hold",
      metrics: { desviacionMaxima: r.maxDev, codoMinimo: r.minElbow, rodillaMinima: r.minKnee },
    };
  }
}
