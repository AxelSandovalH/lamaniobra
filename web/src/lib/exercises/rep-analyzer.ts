import type { Landmark } from "../pose/landmarks";
import { clamp01, Ema, type Vec2 } from "../pose/geometry";
import { Body, type Joint } from "./body";
import type { Cue, ExerciseAnalyzer, FrameResult, Level, RepResult } from "./types";

/**
 * Motor común para ejercicios de repetición. Cada ejercicio es un `RepSpec`: una señal
 * en grados que baja al hacer el esfuerzo y regresa al reposo, más sus criterios.
 */

/** Medidas de un cuadro, o el motivo por el que no está en posición. */
export type Measure =
  | { reject: string }
  | {
      signal: number;
      metrics: Record<string, number>;
      /** Ángulos a mostrar en pantalla. */
      angles: Record<string, number>;
      /** Punto que no debe moverse durante la repetición (manos en la barra, pies en el piso). */
      anchor?: Vec2;
    };

/** Un criterio de calificación: puntaje completo en `good`, cero en `bad`. */
export interface Check {
  key: string;
  weight: number;
  /**
   * Métrica que evalúa. Además de las de `measure` existen: `profundidad` (señal mínima),
   * `extension` (señal máxima en reposo) y `duracion` (ms).
   */
  metric: string;
  /** Qué valor de la repetición se toma. No aplica a las tres métricas integradas. */
  agg?: "min" | "max";
  good: number;
  bad: number;
  fault: (v: number) => string;
  /** Corrección en vivo cuando el cuadro pasa de la mitad entre `good` y `bad`. */
  cue?: string;
}

export interface RepSpec {
  id: string;
  name: string;
  cycle: {
    /** Señal por encima de esto = reposo. */
    rest: number;
    /** Por debajo de esto inicia la repetición. */
    start: number;
    /** Si no baja de esto, la repetición no cuenta. */
    count: number;
  };
  measure: (b: Body) => Measure;
  checks: Check[];
  /** Mensaje cuando la repetición se queda corta. */
  shallow: string;
  /** Con las métricas del punto más profundo: ¿de verdad fue este ejercicio? */
  accept?: (atBottom: Record<string, number>) => boolean;
  /** Segmentos a resaltar según el nivel de las correcciones. */
  segments: [Joint, Joint][];
  /** Duración máxima de una repetición (p. ej. con isometría abajo). Por omisión 15 s. */
  maxRepMs?: number;
}

const REP_LIMITS = {
  /** Más corto que esto es ruido del detector. */
  minMs: 350,
  /** Más largo que esto es otra cosa (p. ej. se quedó sentado). */
  maxMs: 15000,
  /** Tolerancia a perder la pose a media repetición. */
  graceMs: 400,
  /** Movimiento máximo del ancla, en torsos. */
  maxAnchorShift: 0.35,
};

interface Tracker {
  startMs: number;
  minSignal: number;
  extension: number;
  min: Record<string, number>;
  max: Record<string, number>;
  atBottom: Record<string, number>;
  anchor?: Vec2;
  anchorMoved: boolean;
  /** Desde cuándo está abajo (señal ≤ count) sin interrupción. */
  bottomSinceMs: number | null;
}

export class RepAnalyzer implements ExerciseAnalyzer {
  readonly id: string;
  readonly name: string;

  private phase: "setup" | "rest" | "rep" = "setup";
  private restMax = 0;
  private current: Tracker | null = null;
  private lastSeenMs = -Infinity;
  private readonly ema = new Ema(0.5);
  private _reps: RepResult[] = [];

  constructor(private readonly spec: RepSpec) {
    this.id = spec.id;
    this.name = spec.name;
  }

  get reps(): readonly RepResult[] {
    return this._reps;
  }

  reset() {
    this.drop();
    this.lastSeenMs = -Infinity;
    this._reps = [];
  }

  private drop() {
    this.phase = "setup";
    this.current = null;
    this.restMax = 0;
    this.ema.reset();
  }

  update(lm: Landmark[], timeMs: number, width: number, height: number): FrameResult {
    const { spec } = this;
    const out = (text: string): FrameResult => {
      if (timeMs - this.lastSeenMs > REP_LIMITS.graceMs) this.drop();
      return { inPosition: false, side: null, cues: [{ text, level: "warn" }], angles: {}, highlights: [] };
    };
    if (!lm || lm.length < 29) return out("No se detecta a nadie en la cámara");

    const b = new Body(lm, width, height);
    const m = spec.measure(b);
    if ("reject" in m) return out(m.reject);
    this.lastSeenMs = timeMs;

    const signal = this.ema.next(m.signal);
    const { rest, start, count } = spec.cycle;
    const cues: Cue[] = [];
    let completedRep: RepResult | undefined;

    if (this.phase === "setup") {
      if (signal >= rest) {
        this.phase = "rest";
        this.restMax = signal;
      }
    } else if (this.phase === "rest") {
      this.restMax = Math.max(this.restMax, signal);
      if (signal < start) {
        this.phase = "rep";
        this.current = {
          startMs: timeMs,
          minSignal: Infinity,
          extension: this.restMax,
          min: {},
          max: {},
          atBottom: m.metrics,
          anchor: m.anchor,
          anchorMoved: false,
          bottomSinceMs: null,
        };
      }
    }

    let level: Level = "ok";
    if (this.phase === "rep" && this.current) {
      const r = this.current;
      if (signal <= count) r.bottomSinceMs ??= timeMs;
      else r.bottomSinceMs = null;
      if (signal < r.minSignal) {
        r.minSignal = signal;
        r.atBottom = m.metrics;
      }
      for (const [k, v] of Object.entries(m.metrics)) {
        r.min[k] = Math.min(r.min[k] ?? Infinity, v);
        r.max[k] = Math.max(r.max[k] ?? -Infinity, v);
      }
      if (m.anchor && r.anchor) {
        const shift = Math.hypot(m.anchor.x - r.anchor.x, m.anchor.y - r.anchor.y) / b.torso;
        if (shift > REP_LIMITS.maxAnchorShift) r.anchorMoved = true;
      }

      for (const c of spec.checks) {
        const v = m.metrics[c.metric];
        if (!c.cue || v === undefined) continue;
        const q = quality(c, v);
        if (q < 0.5) {
          const l: Level = q <= 0 ? "bad" : "warn";
          cues.push({ text: c.cue, level: l });
          if (level !== "bad") level = l;
        }
      }

      const durationMs = timeMs - r.startMs;
      if (durationMs > (spec.maxRepMs ?? REP_LIMITS.maxMs)) {
        this.drop();
      } else if (signal >= rest) {
        const real = durationMs >= REP_LIMITS.minMs && !r.anchorMoved && (spec.accept?.(r.atBottom) ?? true);
        if (real && r.minSignal <= count) {
          completedRep = this.score(r, durationMs);
          this._reps.push(completedRep);
        } else if (real) {
          cues.push({ text: spec.shallow, level: "bad" });
        }
        this.phase = "rest";
        this.restMax = signal;
        this.current = null;
      }
    }

    const r = this.current;
    // "engaged" exige que el movimiento ya sea de este ejercicio, para no confundir al modo automático.
    const engaged =
      this.phase === "rep" && !!r && !r.anchorMoved && r.minSignal <= count && (spec.accept?.(r.atBottom) ?? true);
    if (cues.length === 0) {
      cues.push(
        this.phase === "setup"
          ? { text: "Empieza en la posición inicial, extendido", level: "warn" }
          : { text: "¡Buena forma!", level: "ok" },
      );
    }

    return {
      inPosition: true,
      side: b.side,
      cues,
      angles: m.angles,
      highlights: spec.segments.map(([f, t]) => ({ from: b.ch[f], to: b.ch[t], level })),
      completedRep,
      engaged,
      bottomMs: engaged && r?.bottomSinceMs != null ? timeMs - r.bottomSinceMs : undefined,
    };
  }

  private score(r: Tracker, durationMs: number): RepResult {
    const breakdown: Record<string, number> = {};
    const metrics: Record<string, number> = {};
    const faults: string[] = [];
    for (const c of this.spec.checks) {
      const v =
        c.metric === "profundidad"
          ? r.minSignal
          : c.metric === "extension"
            ? r.extension
            : c.metric === "duracion"
              ? durationMs
              : (c.agg === "min" ? r.min : r.max)[c.metric];
      // Métrica no visible en esta toma: no se castiga.
      const q = v === undefined ? 1 : quality(c, v);
      breakdown[c.key] = c.weight * q;
      if (v !== undefined) {
        metrics[c.key] = v;
        if (q < 1) faults.push(c.fault(v));
      }
    }
    const total = Object.values(breakdown).reduce((a, x) => a + x, 0);
    return {
      index: this._reps.length + 1,
      score: Math.round(100 * clamp01(total / 100)),
      breakdown,
      faults,
      durationMs,
      metrics,
      kind: "rep",
    };
  }
}

function quality(c: Check, v: number): number {
  return clamp01((v - c.bad) / (c.good - c.bad));
}
