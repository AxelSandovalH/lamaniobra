import { describe, expect, it } from "vitest";
import { HandstandAnalyzer } from "./handstand";
import { LM, type Landmark } from "../pose/landmarks";

const FPS = 30;

/**
 * Genera una pose sintética de perfil: muñeca abajo (mano en el piso),
 * hombro y cadera subiendo, tobillo arriba (pies en el aire).
 * elbowDeg/kneeDeg: ángulos de codo/rodilla. dev: desvío horizontal de la cadera (línea recta).
 */
function pose(opts: { elbowDeg?: number; kneeDeg?: number; dev?: number; standing?: boolean } = {}): Landmark[] {
  const { elbowDeg = 178, kneeDeg = 178, dev = 0, standing = false } = opts;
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

  const l = 0.12;
  const W = { x: 0.5, y: 0.88 }; // mano en el piso
  const E = { x: W.x, y: W.y - l };
  const thElbow = (elbowDeg * Math.PI) / 180;
  const S = { x: E.x + l * Math.sin(thElbow), y: E.y + l * Math.cos(thElbow) };

  const H = { x: S.x + dev, y: S.y - 0.2 };

  const K = { x: H.x, y: H.y - l };
  const thKnee = (kneeDeg * Math.PI) / 180;
  const A = { x: K.x + l * Math.sin(thKnee), y: K.y + l * Math.cos(thKnee) };

  set(LM.LEFT_WRIST, W.x, W.y);
  set(LM.LEFT_ELBOW, E.x, E.y);
  set(LM.LEFT_SHOULDER, S.x, S.y);
  set(LM.LEFT_HIP, H.x, H.y);
  set(LM.LEFT_KNEE, K.x, K.y);
  set(LM.LEFT_ANKLE, A.x, A.y);
  return lm;
}

/** Simula un sostén de holdMs milisegundos y luego baja, para que se califique. */
function simulate(holdMs: number, opts: { elbowDeg?: number; kneeDeg?: number; dev?: number } = {}) {
  const a = new HandstandAnalyzer();
  let t = 0;
  const frames = Math.round((holdMs / 1000) * FPS);
  for (let i = 0; i < frames; i++) {
    a.update(pose(opts), t, 1, 1);
    t += 1000 / FPS;
  }
  a.update(pose({ standing: true }), t, 1, 1);
  return a;
}

describe("HandstandAnalyzer", () => {
  it("no cuenta nada si la persona está de pie", () => {
    const a = new HandstandAnalyzer();
    const res = a.update(pose({ standing: true }), 0, 1, 1);
    expect(res.inPosition).toBe(false);
    expect(a.reps).toHaveLength(0);
  });

  it("califica alto un sostén largo con buena forma", () => {
    const a = simulate(4000);
    expect(a.reps).toHaveLength(1);
    expect(a.reps[0].score).toBeGreaterThanOrEqual(90);
    expect(a.reps[0].faults).toEqual([]);
  });

  it("no cuenta un sostén demasiado corto", () => {
    const a = simulate(300);
    expect(a.reps).toHaveLength(0);
  });

  it("detecta brazos doblados", () => {
    const a = simulate(2000, { elbowDeg: 130 });
    expect(a.reps).toHaveLength(1);
    expect(a.reps[0].faults.some((f) => f.startsWith("Brazos doblados"))).toBe(true);
  });

  it("detecta piernas dobladas", () => {
    const a = simulate(2000, { kneeDeg: 130 });
    expect(a.reps).toHaveLength(1);
    expect(a.reps[0].faults.some((f) => f.startsWith("Piernas dobladas"))).toBe(true);
  });

  it("detecta desalineación de cadera", () => {
    const a = simulate(2000, { dev: 0.12 });
    expect(a.reps).toHaveLength(1);
    expect(a.reps[0].faults.some((f) => f.startsWith("Cuerpo no recto"))).toBe(true);
  });
});
