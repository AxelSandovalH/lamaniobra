import { CHAINS, type Landmark, type Side } from "../pose/landmarks";
import { angleDeg, clamp01, Ema, tiltFromHorizontalDeg, toPx, type Vec2 } from "../pose/geometry";
import type { Cue, ExerciseAnalyzer, FrameResult, Level, RepResult } from "./types";

/**
 * Criterios de la lagartija. Estos números son el "criterio del instructor":
 * ajústalos con él después de probar con alumnos reales.
 */
export const PUSHUP_CRITERIA = {
  /** Confianza mínima de MediaPipe para usar un punto. */
  minVisibility: 0.5,
  /** Máxima inclinación de la línea hombro–tobillo para considerar "en plancha". */
  maxBodyTiltDeg: 45,

  /** Codo por encima de esto = brazos extendidos (arriba). */
  elbowTopDeg: 150,
  /** Codo por debajo de esto = empezó a bajar (inicia la repetición). */
  elbowDescentDeg: 135,
  /** Profundidad completa: codo a 90° o menos. */
  elbowDepthGoodDeg: 90,
  /** Si el codo no baja de esto, la repetición no cuenta. */
  elbowDepthMinDeg: 120,
  /** Extensión completa arriba. */
  lockoutGoodDeg: 165,

  /** Desviación de la cadera respecto a la línea hombro–tobillo (grados). */
  bodyLineGoodDeg: 10,
  bodyLineWarnDeg: 15,
  bodyLineBadDeg: 25,

  /** Rodilla por debajo de esto = rodillas dobladas. */
  kneeBentDeg: 155,

  /** Tempo: una repetición más rápida que esto pierde puntos. */
  repGoodMs: 1000,
  repTooFastMs: 500,

  /** Peso de cada criterio en la calificación (suman 100). */
  weights: { depth: 40, bodyLine: 40, lockout: 10, tempo: 10 },
  /** Puntos que se restan si dobla las rodillas. */
  kneePenalty: 10,
};

export type PushupCriteria = typeof PUSHUP_CRITERIA;

type Phase = "setup" | "top" | "rep";

interface RepTracker {
  startMs: number;
  minElbow: number;
  maxSag: number;
  maxPike: number;
  minKnee: number;
  lockout: number;
}

export class PushupAnalyzer implements ExerciseAnalyzer {
  readonly id = "pushup";
  readonly name = "Lagartijas";

  private phase: Phase = "setup";
  private topMaxElbow = 0;
  private current: RepTracker | null = null;
  private readonly elbowEma = new Ema(0.5);
  private readonly hipEma = new Ema(0.5);
  private _reps: RepResult[] = [];

  constructor(private readonly c: PushupCriteria = PUSHUP_CRITERIA) {}

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.phase = "setup";
    this.topMaxElbow = 0;
    this.current = null;
    this.elbowEma.reset();
    this.hipEma.reset();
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
    // Si los tobillos salen de cuadro usamos la rodilla como extremo de la línea.
    const endIdx = ankleVisible ? ch.ankle : kneeVisible ? ch.knee : null;
    if (endIdx === null) {
      return {
        ...empty,
        side,
        cues: [{ text: "Aléjate un poco: necesito ver tus piernas", level: "warn" }],
      };
    }
    const end = P(endIdx);

    const tilt = tiltFromHorizontalDeg(shoulder, end);
    if (tilt > c.maxBodyTiltDeg) {
      if (this.phase === "rep") this.current = null;
      this.phase = "setup";
      return { ...empty, side, cues: [{ text: "Ponte en posición de plancha", level: "warn" }] };
    }

    // --- Medidas del cuadro ---
    const elbow = this.elbowEma.next(angleDeg(shoulder, elbowPt, wrist));
    const lineAngle = angleDeg(shoulder, hip, end);
    // ¿La cadera está debajo (sag) o encima (pike) de la línea hombro–tobillo?
    // En imagen, Y crece hacia abajo.
    const t = (hip.x - shoulder.x) / (end.x - shoulder.x || 1e-6);
    const lineY = shoulder.y + t * (end.y - shoulder.y);
    const signedDev = this.hipEma.next((hip.y > lineY ? 1 : -1) * (180 - lineAngle));
    const sag = Math.max(0, signedDev);
    const pike = Math.max(0, -signedDev);
    const knee = ankleVisible && kneeVisible ? angleDeg(hip, P(ch.knee), P(ch.ankle)) : 180;

    const angles: Record<string, number> = { codo: elbow, cadera: signedDev, rodilla: knee };

    // --- Corrección en vivo ---
    const cues: Cue[] = [];
    const dev = Math.abs(signedDev);
    const lineLevel: Level = dev >= c.bodyLineWarnDeg ? (dev >= c.bodyLineBadDeg ? "bad" : "warn") : "ok";
    if (sag >= c.bodyLineWarnDeg) cues.push({ text: "Sube la cadera: aprieta abdomen y glúteos", level: lineLevel });
    if (pike >= c.bodyLineWarnDeg) cues.push({ text: "Baja la cadera: cuerpo en línea recta", level: lineLevel });
    if (knee < c.kneeBentDeg) cues.push({ text: "Estira las rodillas", level: "warn" });

    const elbowLevel: Level =
      elbow <= c.elbowDepthGoodDeg ? "ok" : this.phase === "rep" && elbow < c.elbowDepthMinDeg ? "warn" : "ok";

    // --- Máquina de estados para contar repeticiones ---
    let completedRep: RepResult | undefined;
    switch (this.phase) {
      case "setup":
        if (elbow >= c.elbowTopDeg) {
          this.phase = "top";
          this.topMaxElbow = elbow;
        } else {
          cues.push({ text: "Empieza con los brazos extendidos", level: "warn" });
        }
        break;
      case "top":
        this.topMaxElbow = Math.max(this.topMaxElbow, elbow);
        if (elbow < c.elbowDescentDeg) {
          this.phase = "rep";
          this.current = {
            startMs: timeMs,
            minElbow: elbow,
            maxSag: sag,
            maxPike: pike,
            minKnee: knee,
            lockout: this.topMaxElbow,
          };
        }
        break;
      case "rep": {
        const r = this.current!;
        r.minElbow = Math.min(r.minElbow, elbow);
        r.maxSag = Math.max(r.maxSag, sag);
        r.maxPike = Math.max(r.maxPike, pike);
        r.minKnee = Math.min(r.minKnee, knee);
        if (elbow >= c.elbowTopDeg) {
          if (r.minElbow <= c.elbowDepthMinDeg) {
            completedRep = this.scoreRep(r, timeMs);
            this._reps.push(completedRep);
          } else {
            cues.push({ text: "Baja más: esa no cuenta", level: "bad" });
          }
          this.phase = "top";
          this.topMaxElbow = elbow;
          this.current = null;
        } else if (r.minElbow > c.elbowDepthGoodDeg && elbow > r.minElbow + 10) {
          // Ya va subiendo sin llegar a 90°.
          cues.push({ text: "Baja hasta 90° de codo", level: "warn" });
        }
        break;
      }
    }

    if (cues.length === 0 && this.phase !== "setup") cues.push({ text: "¡Buena forma!", level: "ok" });

    const highlights: FrameResult["highlights"] = [
      { from: ch.shoulder, to: ch.elbow, level: elbowLevel },
      { from: ch.elbow, to: ch.wrist, level: elbowLevel },
      { from: ch.shoulder, to: ch.hip, level: lineLevel },
      { from: ch.hip, to: endIdx, level: lineLevel },
    ];
    if (ankleVisible && kneeVisible) {
      const kneeLevel: Level = knee < c.kneeBentDeg ? "warn" : "ok";
      highlights.push({ from: ch.hip, to: ch.knee, level: kneeLevel }, { from: ch.knee, to: ch.ankle, level: kneeLevel });
    }

    return { inPosition: true, side, cues, angles, highlights, completedRep, engaged: this.phase === "rep" };
  }

  private scoreRep(r: RepTracker, endMs: number): RepResult {
    const c = this.c;
    const w = c.weights;
    const durationMs = endMs - r.startMs;
    const maxDev = Math.max(r.maxSag, r.maxPike);

    const breakdown = {
      profundidad: w.depth * clamp01((c.elbowDepthMinDeg - r.minElbow) / (c.elbowDepthMinDeg - c.elbowDepthGoodDeg)),
      lineaCorporal: w.bodyLine * clamp01((c.bodyLineBadDeg - maxDev) / (c.bodyLineBadDeg - c.bodyLineGoodDeg)),
      extension: w.lockout * clamp01((r.lockout - c.elbowTopDeg) / (c.lockoutGoodDeg - c.elbowTopDeg)),
      tempo: w.tempo * clamp01((durationMs - c.repTooFastMs) / (c.repGoodMs - c.repTooFastMs)),
    };

    const faults: string[] = [];
    if (r.minElbow > c.elbowDepthGoodDeg) faults.push(`Poca profundidad (codo a ${Math.round(r.minElbow)}°)`);
    if (r.maxSag > c.bodyLineGoodDeg) faults.push(`Cadera caída (${Math.round(r.maxSag)}°)`);
    if (r.maxPike > c.bodyLineGoodDeg) faults.push(`Cadera levantada (${Math.round(r.maxPike)}°)`);
    if (r.lockout < c.lockoutGoodDeg) faults.push("No extiende completo arriba");
    if (durationMs < c.repGoodMs) faults.push("Muy rápido, controla la bajada");

    let score = Object.values(breakdown).reduce((a, b) => a + b, 0);
    if (r.minKnee < c.kneeBentDeg) {
      faults.push("Rodillas dobladas");
      score -= c.kneePenalty;
    }

    return {
      index: this._reps.length + 1,
      score: Math.round(Math.max(0, Math.min(100, score))),
      breakdown,
      faults,
      durationMs,
      metrics: {
        codoMinimo: r.minElbow,
        caderaCaida: r.maxSag,
        caderaLevantada: r.maxPike,
        extension: r.lockout,
      },
    };
  }
}
