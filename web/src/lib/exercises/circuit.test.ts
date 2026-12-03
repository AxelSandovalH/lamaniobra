import { describe, expect, it } from "vitest";
import { CIRCUIT, CircuitAnalyzer, setsToCsv, type CircuitStep } from "./circuit";
import { HangAnalyzer } from "./hang";
import { CHAINS, type Landmark } from "../pose/landmarks";
import type { ExerciseAnalyzer, FrameResult, RepResult } from "./types";

/** Analizador falso: cuenta una repetición cuando el "cuadro" lo pide. */
class Fake implements ExerciseAnalyzer {
  readonly id = "fake";
  readonly name = "Fake";
  reps: RepResult[] = [];
  holdStart: number | null = null;
  constructor(private readonly hold = false) {}
  reset() {
    this.reps = [];
  }
  update(lm: Landmark[], t: number): FrameResult {
    const f: FrameResult = { inPosition: true, side: "left", cues: [], angles: {}, highlights: [] };
    if (this.hold) {
      this.holdStart ??= t;
      return { ...f, holdMs: t - this.holdStart, engaged: true };
    }
    if (lm.length === 1) {
      const rep: RepResult = { index: this.reps.length + 1, score: 90, breakdown: {}, faults: [], durationMs: 1000, metrics: {} };
      this.reps.push(rep);
      return { ...f, completedRep: rep };
    }
    return f;
  }
  finish(t: number) {
    if (this.holdStart === null) return undefined;
    const rep: RepResult = { index: 1, score: 80, breakdown: {}, faults: [], durationMs: t - this.holdStart, metrics: {}, kind: "hold" };
    this.holdStart = null;
    this.reps.push(rep);
    return rep;
  }
}

const REP: Landmark[] = [{ x: 0, y: 0, z: 0, visibility: 1 }];
const STILL: Landmark[] = [];

const plan = {
  ...CIRCUIT,
  rounds: 2,
  steps: [
    { id: "a", name: "A", target: "2 a 3", reps: [2, 3], create: () => new Fake() },
    { id: "h", name: "H", target: "30 s", holdS: 30, create: () => new Fake(true) },
  ] as CircuitStep[],
};

describe("CircuitAnalyzer", () => {
  it("cierra la serie al llegar al máximo y descansa 60 s", () => {
    const c = new CircuitAnalyzer(plan);
    expect(c.update(STILL, 0, 1, 1).announce).toContain("Vuelta 1");
    c.update(REP, 1000, 1, 1);
    c.update(REP, 2000, 1, 1);
    const f = c.update(REP, 3000, 1, 1);
    expect(f.announce).toContain("Descanso");
    expect(c.sets).toHaveLength(1);
    expect(c.sets[0].reps).toBe(3);
    expect(c.view(3000)).toMatchObject({ phase: "rest", restLeftMs: 60_000, step: 2 });
  });

  it("cierra la serie con el mínimo si deja de moverse", () => {
    const c = new CircuitAnalyzer(plan);
    c.update(REP, 1000, 1, 1);
    c.update(REP, 2000, 1, 1);
    expect(c.update(STILL, 5000, 1, 1).circuit?.phase).toBe("work");
    expect(c.update(STILL, 8500, 1, 1).circuit?.phase).toBe("rest");
  });

  it("no deja saltar el descanso antes de 30 s y arranca solo al terminar", () => {
    const c = new CircuitAnalyzer(plan);
    for (const t of [1000, 2000, 3000]) c.update(REP, t, 1, 1);
    expect(c.skipRest(20_000)).toBeUndefined();
    expect(c.idle(53_000).announce).toBe("10 segundos");
    const f = c.idle(63_000);
    expect(f.announce).toContain("¡Vamos! H");
    expect(f.circuit?.phase).toBe("work");
  });

  it("el colgado termina a los 30 s y luego viene el descanso de vuelta de 2:30", () => {
    const c = new CircuitAnalyzer(plan);
    for (const t of [1000, 2000, 3000]) c.update(REP, t, 1, 1);
    c.idle(63_000);
    c.update(STILL, 64_000, 1, 1);
    const f = c.update(STILL, 94_000, 1, 1);
    expect(f.announce).toContain("Tiempo, baja");
    expect(f.announce).toContain("2 minutos y medio");
    expect(c.sets[1].holdMs).toBe(30_000);
    expect(c.view(94_000)).toMatchObject({ phase: "rest", round: 2, step: 1, canSkip: false, restLeftMs: 150_000 });
    expect(c.skipRest(200_000)).toBeUndefined();
  });

  it("termina tras la última vuelta y exporta CSV", () => {
    const c = new CircuitAnalyzer(plan);
    let t = 0;
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 3; i++) c.update(REP, (t += 1000), 1, 1);
      c.idle((t += 60_000));
      c.update(STILL, (t += 1000), 1, 1);
      c.update(STILL, (t += 30_000), 1, 1);
      if (round === 0) c.idle((t += 150_000));
    }
    expect(c.view(t).phase).toBe("done");
    expect(c.sets).toHaveLength(4);
    const csv = setsToCsv(c.sets).split("\n");
    expect(csv).toHaveLength(5);
    expect(csv[1]).toMatch(/^1,1,"A"/);
  });

  it("terminar serie a mano sin repeticiones la registra vacía", () => {
    const c = new CircuitAnalyzer(plan);
    c.update(STILL, 0, 1, 1);
    expect(c.endSet(5000)).toContain("Descanso");
    expect(c.sets[0]).toMatchObject({ reps: 0, score: null });
  });

  it("el circuito real tiene 9 ejercicios en orden", () => {
    expect(CIRCUIT.steps.map((s) => s.id)).toEqual([
      "pullup-prone",
      "dip-bars",
      "squat-90",
      "pullup-supine",
      "pushup",
      "lunge",
      "hang",
      "dip-bench",
      "sumo-squat",
    ]);
  });
});

describe("HangAnalyzer", () => {
  /** Colgado de perfil: manos arriba de la cabeza, cuerpo vertical. */
  function hang(elbowBend = 0, swing = 0): Landmark[] {
    const W = 1280;
    const H = 720;
    const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
    const pts = {
      wrist: [640, 80],
      elbow: [640 + elbowBend, 160],
      shoulder: [640, 240],
      hip: [640 + swing, 400],
      knee: [640 + swing * 1.5, 520],
      ankle: [640 + swing * 2, 640],
    } as const;
    for (const [j, [x, y]] of Object.entries(pts)) {
      lm[CHAINS.left[j as keyof typeof pts]] = { x: x / W, y: y / H, z: 0, visibility: 0.95 };
    }
    return lm;
  }

  const run = (ms: number, pose: Landmark[]) => {
    const a = new HangAnalyzer();
    for (let t = 0; t <= ms; t += 33) a.update(pose, t, 1280, 720);
    return a;
  };

  it("cuenta el tiempo colgado y califica alto con buena forma", () => {
    const a = run(30_000, hang());
    const rep = a.finish();
    expect(rep?.durationMs).toBeGreaterThanOrEqual(29_900);
    expect(rep?.score).toBeGreaterThanOrEqual(95);
  });

  it("detecta balanceo", () => {
    const rep = run(10_000, hang(0, 90)).finish();
    expect(rep?.faults.some((f) => f.startsWith("Balanceo"))).toBe(true);
  });

  it("no cuenta de pie", () => {
    const a = new HangAnalyzer();
    const standing = hang();
    // Manos abajo.
    standing[CHAINS.left.wrist] = { x: 0.5, y: 0.6, z: 0, visibility: 0.95 };
    standing[CHAINS.left.elbow] = { x: 0.5, y: 0.45, z: 0, visibility: 0.95 };
    expect(a.update(standing, 0, 1280, 720).inPosition).toBe(false);
  });
});
