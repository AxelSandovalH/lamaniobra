import { describe, expect, it } from "vitest";
import { PushupAnalyzer } from "./pushup";
import { LM, type Landmark } from "../pose/landmarks";

const FPS = 30;

/**
 * Genera una pose sintética de perfil (lado izquierdo hacia la cámara).
 * elbowDeg: ángulo del codo. hipOffset: + cadera hacia abajo, - hacia arriba.
 * standing: persona de pie en vez de en plancha.
 */
function pose(elbowDeg: number, hipOffset = 0, standing = false): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
  const set = (i: number, x: number, y: number) => (lm[i] = { x, y, z: 0, visibility: 0.95 });

  if (standing) {
    set(LM.LEFT_SHOULDER, 0.5, 0.3);
    set(LM.LEFT_ELBOW, 0.5, 0.42);
    set(LM.LEFT_WRIST, 0.5, 0.54);
    set(LM.LEFT_HIP, 0.5, 0.55);
    set(LM.LEFT_KNEE, 0.5, 0.72);
    set(LM.LEFT_ANKLE, 0.5, 0.9);
    return lm;
  }

  const S = { x: 0.3, y: 0.5 };
  const l = 0.12;
  const E = { x: S.x, y: S.y + l }; // brazo superior hacia abajo
  const th = (elbowDeg * Math.PI) / 180;
  // Antebrazo formando elbowDeg con el vector codo→hombro (0,-1).
  const W = { x: E.x + l * Math.sin(th), y: E.y - l * Math.cos(th) };
  set(LM.LEFT_SHOULDER, S.x, S.y);
  set(LM.LEFT_ELBOW, E.x, E.y);
  set(LM.LEFT_WRIST, W.x, W.y);
  set(LM.LEFT_HIP, 0.55, 0.5 + hipOffset);
  set(LM.LEFT_KNEE, 0.68, 0.5);
  set(LM.LEFT_ANKLE, 0.8, 0.5);
  return lm;
}

/** Simula N repeticiones y regresa el analizador. */
function simulate(reps: number, opts: { bottom?: number; hipOffset?: number; standing?: boolean } = {}) {
  const { bottom = 80, hipOffset = 0, standing = false } = opts;
  const a = new PushupAnalyzer();
  let t = 0;
  const step = (deg: number) => {
    a.update(pose(deg, hipOffset, standing), t, 1, 1);
    t += 1000 / FPS;
  };
  const top = 175;
  for (let i = 0; i < 10; i++) step(top);
  for (let r = 0; r < reps; r++) {
    for (let i = 0; i <= FPS; i++) step(top - ((top - bottom) * i) / FPS); // bajar 1 s
    for (let i = 0; i <= FPS; i++) step(bottom + ((top - bottom) * i) / FPS); // subir 1 s
    for (let i = 0; i < 10; i++) step(top);
  }
  return a;
}

describe("PushupAnalyzer", () => {
  it("cuenta repeticiones bien hechas con calificación alta", () => {
    const a = simulate(3);
    expect(a.reps).toHaveLength(3);
    for (const r of a.reps) {
      expect(r.score).toBeGreaterThanOrEqual(90);
      expect(r.faults).toEqual([]);
    }
  });

  it("detecta poca profundidad y baja la calificación", () => {
    const a = simulate(2, { bottom: 110 });
    expect(a.reps).toHaveLength(2);
    expect(a.reps[0].faults.some((f) => f.startsWith("Poca profundidad"))).toBe(true);
    expect(a.reps[0].score).toBeLessThan(75);
  });

  it("no cuenta repeticiones demasiado cortas", () => {
    const a = simulate(2, { bottom: 130 });
    expect(a.reps).toHaveLength(0);
  });

  it("detecta cadera caída", () => {
    const a = simulate(1, { hipOffset: 0.05 });
    expect(a.reps).toHaveLength(1);
    expect(a.reps[0].faults.some((f) => f.startsWith("Cadera caída"))).toBe(true);
    expect(a.reps[0].score).toBeLessThan(80);
  });

  it("detecta cadera levantada", () => {
    const a = simulate(1, { hipOffset: -0.05 });
    expect(a.reps[0].faults.some((f) => f.startsWith("Cadera levantada"))).toBe(true);
  });

  it("no cuenta nada si la persona está de pie", () => {
    const a = new PushupAnalyzer();
    const res = a.update(pose(175, 0, true), 0, 1, 1);
    expect(res.inPosition).toBe(false);
    expect(simulate(2, { standing: true }).reps).toHaveLength(0);
  });
});
