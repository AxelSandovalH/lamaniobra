import { describe, expect, it } from "vitest";
import { CIRCUIT, CircuitAnalyzer, PUSH_ROUTINE, setsToCsv, type Routine } from "./circuit";
import { HangAnalyzer } from "./hang";
import { RepAnalyzer } from "./rep-analyzer";
import { PIKE_PUSHUP } from "./specs";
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

const plan: Routine = {
  id: "t",
  name: "T",
  blocks: [
    {
      ...CIRCUIT.blocks[0],
      sets: 2,
      steps: [
        { id: "a", name: "A", target: "2 a 3", reps: [2, 3], create: () => new Fake() },
        { id: "h", name: "H", target: "30 s", holdS: 30, create: () => new Fake(true) },
      ],
    },
  ],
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
    expect(csv[1]).toMatch(/^"Circuito",1,1,"A"/);
  });

  it("terminar serie a mano sin repeticiones la registra vacía", () => {
    const c = new CircuitAnalyzer(plan);
    c.update(STILL, 0, 1, 1);
    expect(c.endSet(5000)).toContain("Descanso");
    expect(c.sets[0]).toMatchObject({ reps: 0, score: null });
  });

  it("el circuito real tiene 9 ejercicios en orden", () => {
    expect(CIRCUIT.blocks[0].steps.map((s) => s.id)).toEqual([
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

/** Fondos falsos: entrega bottomMs y una repetición al pedirla. */
class FakeDip extends Fake {
  bottomSince: number | null = null;
  update(lm: Landmark[], t: number): FrameResult {
    if (lm.length === 2) {
      this.bottomSince ??= t;
      return { inPosition: true, side: "left", cues: [], angles: {}, highlights: [], engaged: true, bottomMs: t - this.bottomSince };
    }
    this.bottomSince = null;
    return super.update(lm, t);
  }
}
const BOTTOM: Landmark[] = [REP[0], REP[0]];

describe("Rutina por bloques", () => {
  const routine: Routine = {
    id: "r",
    name: "R",
    blocks: [
      {
        name: "Empuje",
        setLabel: "Serie",
        sets: 2,
        restMs: 120_000,
        steps: [{ id: "d", name: "D", target: "2 y 10 s abajo", reps: [2, 3], bottomHoldS: 10, create: () => new FakeDip() }],
      },
      {
        name: "Pecho",
        setLabel: "Serie",
        sets: 1,
        restMs: 90_000,
        steps: [
          { id: "p1", name: "P1", target: "1", reps: [1, 1], create: () => new Fake() },
          { id: "p2", name: "P2", target: "1", reps: [1, 1], create: () => new Fake() },
          { id: "m", name: "M", target: "10 por brazo", manual: true, create: () => new Fake() },
        ],
      },
    ],
  };

  it("isometría abajo: avisa, pide subir y cierra la serie al subir", () => {
    const c = new CircuitAnalyzer(routine);
    expect(c.update(STILL, 0, 1, 1).announce).toContain("Bloque de Empuje. Serie 1 de 2");
    c.update(REP, 1000, 1, 1);
    c.update(REP, 2000, 1, 1);
    // No cierra al llegar al máximo: falta la isometría.
    c.update(REP, 3000, 1, 1);
    expect(c.view(3000).phase).toBe("work");
    expect(c.update(BOTTOM, 4000, 1, 1).announce).toBeUndefined();
    expect(c.update(BOTTOM, 5600, 1, 1).announce).toBe("Aguanta abajo");
    expect(c.update(BOTTOM, 14_000, 1, 1).announce).toBe("¡Sube!");
    const f = c.update(REP, 15_000, 1, 1);
    expect(f.announce).toContain("Terminaste la serie 1. Descansa 2 minutos");
    expect(c.sets[0]).toMatchObject({ reps: 4, holdMs: 10_000 });
  });

  it("si no logra subir tras la isometría, cierra la serie igual", () => {
    const c = new CircuitAnalyzer(routine);
    c.update(REP, 1000, 1, 1);
    c.update(BOTTOM, 2000, 1, 1);
    c.update(BOTTOM, 12_000, 1, 1);
    expect(c.update(STILL, 13_000, 1, 1).circuit?.phase).toBe("work");
    expect(c.update(STILL, 14_500, 1, 1).circuit?.phase).toBe("rest");
    expect(c.sets[0]).toMatchObject({ reps: 1, holdMs: 10_000 });
  });

  it("triserie: pasa directo entre ejercicios, el manual espera el botón y termina la rutina", () => {
    const c = new CircuitAnalyzer(routine);
    let t = 0;
    for (let set = 0; set < 2; set++) {
      c.update(REP, (t += 1000), 1, 1);
      c.update(BOTTOM, (t += 1000), 1, 1);
      c.update(BOTTOM, (t += 10_000), 1, 1);
      c.update(REP, (t += 1000), 1, 1);
      c.idle((t += 120_000));
    }
    expect(c.view(t)).toMatchObject({ phase: "work", block: 2, blockName: "Pecho", step: 1 });
    expect(c.update(REP, (t += 1000), 1, 1).announce).toContain("Sigue: P2");
    expect(c.view(t)).toMatchObject({ phase: "work", step: 2 });
    c.update(REP, (t += 1000), 1, 1);
    expect(c.view(t)).toMatchObject({ phase: "work", step: 3, manual: true });
    c.update(STILL, (t += 60_000), 1, 1);
    expect(c.view(t).phase).toBe("work");
    expect(c.endSet(t)).toContain("Rutina terminada");
    expect(c.sets.at(-1)).toMatchObject({ manual: true, restBeforeMs: null });
  });

  it("la rutina de empuje tiene 4 bloques de 4 series con sus descansos", () => {
    expect(PUSH_ROUTINE.blocks.map((b) => [b.name, b.sets, b.restMs / 1000, b.steps.length])).toEqual([
      ["Empuje", 4, 120, 1],
      ["Pecho", 4, 90, 3],
      ["Hombro", 4, 120, 2],
      ["Tríceps", 4, 90, 1],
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

describe("Lagartija pike e isometría abajo", () => {
  /** Pike de perfil con el codo a `elbow` grados: cadera arriba, manos y pies en el piso. */
  function pike(elbow: number, knee = 180): Landmark[] {
    const W = 1280;
    const H = 720;
    const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
    const wrist = [400, 650];
    const hip = [650, 350];
    const ankle = [900, 650];
    const L = Math.hypot(hip[0] - wrist[0], hip[1] - wrist[1]);
    const u = [(hip[0] - wrist[0]) / L, (hip[1] - wrist[1]) / L];
    const d = 2 * 80 * Math.sin(((elbow / 2) * Math.PI) / 180);
    const shoulder = [wrist[0] + u[0] * d, wrist[1] + u[1] * d];
    const h = Math.sqrt(Math.max(0, 80 * 80 - (d / 2) ** 2));
    const elbowPt = [(wrist[0] + shoulder[0]) / 2 + u[1] * h, (wrist[1] + shoulder[1]) / 2 - u[0] * h];
    const kneeBend = ((180 - knee) / 180) * 120;
    const kneePt = [(hip[0] + ankle[0]) / 2 + kneeBend, (hip[1] + ankle[1]) / 2 - kneeBend * 0.8];
    const pts = { wrist, elbow: elbowPt, shoulder, hip, knee: kneePt, ankle };
    for (const [j, [x, y]] of Object.entries(pts)) {
      lm[CHAINS.left[j as keyof typeof pts]] = { x: x / W, y: y / H, z: 0, visibility: 0.95 };
    }
    return lm;
  }

  const rep = (a: ExerciseAnalyzer, t0: number, holdMs = 0) => {
    let t = t0;
    let lastBottom = 0;
    for (let i = 0; i <= 30; i++) a.update(pike(175 - (90 * i) / 30), (t += 33), 1280, 720);
    for (let h = 0; h < holdMs; h += 33) lastBottom = a.update(pike(85), (t += 33), 1280, 720).bottomMs ?? lastBottom;
    for (let i = 0; i <= 30; i++) a.update(pike(85 + (90 * i) / 30), (t += 33), 1280, 720);
    for (let i = 0; i < 10; i++) a.update(pike(175), (t += 33), 1280, 720);
    return { t, lastBottom };
  };

  it("cuenta lagartijas pike con buena forma", () => {
    const a = new RepAnalyzer(PIKE_PUSHUP);
    let t = 0;
    for (let i = 0; i < 3; i++) t = rep(a, t).t;
    expect(a.reps).toHaveLength(3);
    expect(a.reps[0].score).toBeGreaterThanOrEqual(90);
  });

  it("detecta rodillas dobladas en pike", () => {
    const a = new RepAnalyzer(PIKE_PUSHUP);
    let t = 0;
    for (let i = 0; i <= 30; i++) a.update(pike(175 - (90 * i) / 30, 140), (t += 33), 1280, 720);
    for (let i = 0; i <= 40; i++) a.update(pike(85 + (90 * i) / 30 > 175 ? 175 : 85 + (90 * i) / 30, 140), (t += 33), 1280, 720);
    expect(a.reps[0]?.faults.some((f) => f.startsWith("Rodillas dobladas"))).toBe(true);
  });

  it("mide la isometría abajo y la repetición larga sí cuenta", () => {
    const a = new RepAnalyzer({ ...PIKE_PUSHUP, maxRepMs: 30_000 });
    const { lastBottom } = rep(a, 0, 12_000);
    expect(lastBottom).toBeGreaterThanOrEqual(11_900);
    expect(a.reps).toHaveLength(1);
  });

  it("rechaza la postura con la cadera baja", () => {
    const a = new RepAnalyzer(PIKE_PUSHUP);
    const lm = pike(175);
    lm[CHAINS.left.hip] = { x: 650 / 1280, y: 600 / 720, z: 0, visibility: 0.95 };
    expect(a.update(lm, 0, 1280, 720).inPosition).toBe(false);
  });
});
