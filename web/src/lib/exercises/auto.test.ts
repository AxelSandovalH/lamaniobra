import { describe, expect, it } from "vitest";
import { AutoAnalyzer } from "./auto";
import { RepAnalyzer } from "./rep-analyzer";
import { LeverAnalyzer } from "./lever";
import { DIP, LUNGE, MUSCLE_UP, PISTOL, PULLUP, ROW, SITUP, SQUAT } from "./specs";
import { CHAINS, LM, type Landmark } from "../pose/landmarks";
import type { ExerciseAnalyzer } from "./types";

const W = 1280;
const H = 720;
type Pt = [number, number];
interface Pose {
  shoulder: Pt;
  elbow: Pt;
  wrist: Pt;
  hip: Pt;
  knee: Pt;
  ankle: Pt;
  farKnee?: Pt;
  farAnkle?: Pt;
  nose?: Pt;
}
type Motion = (p: number) => Pose;

const rad = (d: number) => (d * Math.PI) / 180;
/** Punto a `len` px en dirección `dir` (0 = derecha, 90 = abajo). */
const go = ([x, y]: Pt, dir: number, len: number): Pt => [x + len * Math.cos(rad(dir)), y + len * Math.sin(rad(dir))];
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const TORSO = 150;
const LEG = 110;
const ARM = 80;

function landmarks(p: Pose): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
  const set = (i: number, [x, y]: Pt, visibility = 0.95) => (lm[i] = { x: x / W, y: y / H, z: 0, visibility });
  for (const j of ["shoulder", "elbow", "wrist", "hip", "knee", "ankle"] as const) {
    set(CHAINS.left[j], p[j]);
    const far = j === "knee" ? p.farKnee : j === "ankle" ? p.farAnkle : undefined;
    set(CHAINS.right[j], far ?? p[j], 0.6);
  }
  set(LM.NOSE, p.nose ?? [p.shoulder[0], p.shoulder[1] - 50]);
  return lm;
}

/** De pie con rodilla a `knee` grados, pies fijos. */
const squat = (depth = 85, lean = 35): Motion => (p) => {
  const ankle: Pt = [600, 650];
  const bend = (180 - mix(175, depth, p)) / 2;
  const knee = go(ankle, -90 + bend, LEG);
  const hip = go(knee, -90 - bend, LEG);
  const shoulder = go(hip, -90 + lean * p, TORSO);
  const elbow = go(shoulder, mix(90, 0, p), ARM);
  return { ankle, knee, hip, shoulder, elbow, wrist: go(elbow, mix(90, 0, p), ARM) };
};

const lunge: Motion = (p) => {
  const hip: Pt = [600, mix(430, 520, p)];
  const bend = mix(3, 45, p);
  const knee = go(hip, 90 - bend * 1.9, LEG); // pierna de adelante
  const ankle = go(knee, 90, LEG);
  const farKnee = go(hip, 90 + bend * 0.4, LEG);
  const farAnkle = go(farKnee, 90 + bend * 2, LEG);
  const shoulder = go(hip, -88, TORSO);
  const elbow = go(shoulder, 90, ARM);
  return { hip, knee, ankle, farKnee, farAnkle, shoulder, elbow, wrist: go(elbow, 92, ARM) };
};

const walk: Motion = (p) => {
  const hip: Pt = [600 + 20 * p, 430];
  const knee = go(hip, 90 - 35 * p, LEG);
  const ankle = go(knee, 90 + 35 * p, LEG);
  const farKnee = go(hip, 90 + 5 * p, LEG);
  const shoulder = go(hip, -90, TORSO);
  const elbow = go(shoulder, 90, ARM);
  return { hip, knee, ankle, farKnee, farAnkle: go(farKnee, 92, LEG), shoulder, elbow, wrist: go(elbow, 90 - 40 * p, ARM) };
};

/** Brazo con la mano fija; `up` = mano arriba (dominada) o abajo (fondos, lagartija). */
function armFrom(wrist: Pt, elbowDeg: number, up: boolean): { elbow: Pt; shoulder: Pt } {
  const half = (180 - elbowDeg) / 2;
  const elbow = go(wrist, up ? 90 - half : -90 - half, ARM);
  return { elbow, shoulder: go(elbow, up ? 90 + half : -90 + half, ARM) };
}

const pullup = (top = 55): Motion => (p) => {
  const wrist: Pt = [600, 120];
  const { elbow, shoulder } = armFrom(wrist, mix(172, top, p), true);
  const hip = go(shoulder, 90, TORSO);
  const knee = go(hip, 90, LEG);
  return { wrist, elbow, shoulder, hip, knee, ankle: go(knee, 95, LEG), nose: [600, mix(shoulder[1] - 55, 100, p)] };
};

/** Press de hombro: mismo codo que la dominada, pero se mueven las manos. */
const press: Motion = (p) => {
  const base = pullup()(p);
  const dy = 300 - base.shoulder[1];
  const mv = ([x, y]: Pt): Pt => [x, y + dy];
  return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, mv(v as Pt)])) as unknown as Pose;
};

const dip = (depth = 85): Motion => (p) => {
  const wrist: Pt = [600, 400];
  const { elbow, shoulder } = armFrom(wrist, mix(174, depth, p), false);
  const hip = go(shoulder, 90, TORSO);
  const knee = go(hip, 90, LEG);
  return { wrist, elbow, shoulder, hip, knee, ankle: go(knee, 150, LEG) };
};

const benchDip: Motion = (p) => {
  const d = dip()(p);
  const hip = go(d.shoulder, 85, TORSO);
  const ankle: Pt = [hip[0] + 215, 560];
  return { ...d, hip, knee: [(hip[0] + ankle[0]) / 2, (hip[1] + ankle[1]) / 2 - 10], ankle };
};

const situp = (top = 78): Motion => (p) => {
  const hip: Pt = [600, 620];
  const shoulder = go(hip, 180 + mix(4, top, p), TORSO);
  const knee = go(hip, -50, LEG);
  const elbow = go(shoulder, 180 + mix(0, 60, p), 40);
  return { hip, shoulder, knee, ankle: [knee[0] + 60, 630], elbow, wrist: go(elbow, 0, 40) };
};

const prone = (elbowDeg: (p: number) => number): Motion => (p) => {
  const wrist: Pt = [400, 640];
  const { elbow, shoulder } = armFrom(wrist, elbowDeg(p), false);
  const ankle: Pt = [shoulder[0] + 360, 625];
  const at = (t: number): Pt => [mix(shoulder[0], ankle[0], t), mix(shoulder[1], ankle[1], t)];
  return { wrist, elbow, shoulder, ankle, hip: at(0.42), knee: at(0.7) };
};
const pushup = prone((p) => mix(174, 80, p));
const plank = prone(() => 172);

/** De pie agachándose a tocar el piso. */
const toeTouch: Motion = (p) => {
  const ankle: Pt = [600, 650];
  const knee = go(ankle, -90, LEG);
  const hip = go(knee, -90, LEG);
  const shoulder = go(hip, -90 + 160 * p, TORSO);
  const elbow = go(shoulder, 90, ARM);
  return { ankle, knee, hip, shoulder, elbow, wrist: go(elbow, 90, ARM) };
};

class Session {
  t = 0;
  seed = 7;
  constructor(readonly a: ExerciseAnalyzer, private readonly noise = 0) {}
  private jitter() {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed / 2147483647 - 0.5) * this.noise;
  }
  frame(p: Pose) {
    const lm = landmarks(p).map((l) => ({ ...l, x: l.x + this.jitter() / W, y: l.y + this.jitter() / H }));
    const f = this.a.update(lm, this.t, W, H);
    this.t += 1000 / 30;
    return f;
  }
  reps(m: Motion, n: number, halfFrames = 30) {
    for (let i = 0; i < 20; i++) this.frame(m(0));
    for (let r = 0; r < n; r++) {
      for (let i = 0; i <= halfFrames; i++) this.frame(m(i / halfFrames));
      for (let i = halfFrames; i >= 0; i--) this.frame(m(i / halfFrames));
      for (let i = 0; i < 10; i++) this.frame(m(0));
    }
    return this;
  }
  hold(m: Motion, ms: number) {
    for (let t = 0; t < ms; t += 1000 / 30) this.frame(m(0));
    return this;
  }
  counts() {
    const c: Record<string, number> = {};
    for (const r of this.a.reps) c[r.exerciseId ?? this.a.id] = (c[r.exerciseId ?? this.a.id] ?? 0) + 1;
    return c;
  }
}
const auto = (noise = 0) => new Session(new AutoAnalyzer(), noise);

describe("pesos", () => {
  it.each([SQUAT, LUNGE, PULLUP, DIP, SITUP, ROW, PISTOL, MUSCLE_UP])("$name suman 100", (s) => {
    expect(s.checks.reduce((a, c) => a + c.weight, 0)).toBe(100);
  });
});

describe("AutoAnalyzer: reconoce cada ejercicio y solo ese", () => {
  const cases: [string, Motion][] = [
    ["squat", squat()],
    ["lunge", lunge],
    ["pullup", pullup()],
    ["dip", dip()],
    ["dip", benchDip],
    ["situp", situp()],
    ["pushup", pushup],
  ];
  it.each(cases)("%s", (id, m) => expect(auto().reps(m, 3).counts()).toEqual({ [id]: 3 }));
  it.each(cases)("%s con ruido", (id, m) => expect(auto(8).reps(m, 3).counts()).toEqual({ [id]: 3 }));

  it("plancha", () => {
    const s = auto().hold(plank, 8000).hold(squat(), 1500);
    expect(s.counts()).toEqual({ plank: 1 });
    expect(s.a.reps[0].faults).toEqual([]);
    expect(s.a.reps[0].durationMs).toBeGreaterThan(7500);
  });

  it("cierra la plancha si el video termina a medio sostén", () => {
    const s = auto().hold(plank, 8000);
    s.a.finish?.(s.t);
    s.a.finish?.(s.t);
    expect(s.counts()).toEqual({ plank: 1 });
  });

  it("una rutina completa sin tocar la pantalla", () => {
    const s = auto(4);
    s.reps(squat(), 2).reps(pushup, 3).reps(lunge, 2).reps(pullup(), 2).reps(dip(), 2).reps(situp(), 3);
    s.hold(plank, 7000).hold(squat(), 1500);
    expect(s.counts()).toEqual({ squat: 2, pushup: 3, lunge: 2, pullup: 2, dip: 2, situp: 3, plank: 1 });
  });

  it("informa el ejercicio detectado a media repetición", () => {
    const s = auto();
    s.reps(squat(), 1);
    const m = squat();
    let detected;
    for (let i = 0; i <= 30; i++) detected = s.frame(m(i / 30)).detected;
    expect(detected?.id).toBe("squat");
  });
});

describe("AutoAnalyzer: no cuenta lo que no es", () => {
  it.each<[string, Motion]>([
    ["caminar", walk],
    ["press de hombro", press],
    ["tocar el piso", toeTouch],
  ])("%s", (_, m) => expect(auto().reps(m, 3).counts()).toEqual({}));

  it("sostener las manos junto a los pies no es parada de manos", () => {
    const touching: Motion = () => ({ ...toeTouch(1), elbow: [603, 545], wrist: [605, 600] });
    expect(auto().hold(touching, 2000).hold(squat(), 1500).counts()).toEqual({});
  });

  it("una zancada no cuenta como sentadilla ni al revés", () => {
    expect(new Session(new RepAnalyzer(SQUAT)).reps(lunge, 2).a.reps).toHaveLength(0);
    expect(new Session(new RepAnalyzer(LUNGE)).reps(squat(), 2).a.reps).toHaveLength(0);
  });

  it("estar de pie o una plancha de 3 s", () => {
    expect(auto().hold(squat(), 8000).counts()).toEqual({});
    expect(auto().hold(plank, 3000).hold(squat(), 1500).counts()).toEqual({});
  });
});

describe("calificación", () => {
  const run = (spec: typeof SQUAT, m: Motion, half = 30) => new Session(new RepAnalyzer(spec)).reps(m, 1, half).a.reps;

  it.each<[string, typeof SQUAT, Motion]>([
    ["sentadilla", SQUAT, squat()],
    ["zancada", LUNGE, lunge],
    ["dominada", PULLUP, pullup()],
    ["fondo", DIP, dip()],
    ["abdominal", SITUP, situp()],
  ])("%s limpia ≥ 90 y sin errores", (_, spec, m) => {
    const [r] = run(spec, m);
    expect(r.faults).toEqual([]);
    expect(r.score).toBeGreaterThanOrEqual(90);
  });

  it("sentadilla: poca profundidad, torso inclinado, muy corta y muy rápida", () => {
    expect(run(SQUAT, squat(108))[0].faults[0]).toMatch(/Poca profundidad/);
    expect(run(SQUAT, squat(85, 60))[0].faults[0]).toMatch(/Torso muy inclinado/);
    expect(run(SQUAT, squat(135))).toHaveLength(0);
    expect(run(SQUAT, squat(), 10)[0].faults).toContain("Muy rápido, controla el movimiento");
  });
  it("dominada incompleta", () => {
    expect(run(PULLUP, pullup(88))[0].faults[0]).toMatch(/No sube completo/);
    expect(run(PULLUP, pullup(120))).toHaveLength(0);
  });
  it("fondo y abdominal incompletos", () => {
    expect(run(DIP, dip(105))[0].faults[0]).toMatch(/Poca profundidad/);
    expect(run(SITUP, situp(55))[0].faults).toContain("No sube completo");
  });
});

// ---------- Movimientos del menú de análisis que no reconoce el modo automático ----------

const row = (top = 65, sag = 0): Motion => (p) => {
  const wrist: Pt = [400, 300];
  const { elbow, shoulder } = armFrom(wrist, mix(172, top, p), true);
  const ankle: Pt = [shoulder[0] + 330, 620];
  const at = (t: number, drop = 0): Pt => [mix(shoulder[0], ankle[0], t), mix(shoulder[1], ankle[1], t) + drop];
  return { wrist, elbow, shoulder, ankle, hip: at(0.42, sag), knee: at(0.7, sag / 2) };
};

const pistol = (depth = 70, free = 175): Motion => (p) => {
  const s = squat(depth, 40)(p);
  const lift = mix(90, 5, p);
  const farKnee = go(s.hip, lift, LEG);
  return { ...s, farKnee, farAnkle: go(farKnee, lift + mix(0, 180 - free, p), LEG) };
};

/** `p` va de colgado a encima de la barra. */
const muscleUp = (lock = 172): Motion => (p) => {
  const wrist: Pt = [600, 300];
  const up = p < 0.5;
  const { elbow, shoulder } = armFrom(wrist, up ? mix(172, 50, p * 2) : mix(50, lock, p * 2 - 1), up);
  const hip = go(shoulder, 90 - 25 * Math.sin(p * Math.PI), TORSO);
  const knee = go(hip, 90, LEG);
  return { wrist, elbow, shoulder, hip, knee, ankle: go(knee, 92, LEG) };
};

const lever = (side: 1 | -1, tilt = 3, elbowDeg = 174): Motion => () => {
  const wrist: Pt = [560, side > 0 ? 200 : 600];
  const elbow = go(wrist, side * 100, ARM);
  const shoulder = go(elbow, side * (100 + 180 - elbowDeg), ARM);
  const hip = go(shoulder, tilt, TORSO);
  const knee = go(hip, tilt, LEG);
  return { wrist, elbow, shoulder, hip, knee, ankle: go(knee, tilt, LEG) };
};

describe("remo, pistol y muscle up", () => {
  const specs = { row: ROW, pistol: PISTOL, "muscle-up": MUSCLE_UP };
  const good: [keyof typeof specs, Motion][] = [["row", row()], ["pistol", pistol()], ["muscle-up", muscleUp()]];
  const run = (id: keyof typeof specs, m: Motion, n = 1, noise = 0) => new Session(new RepAnalyzer(specs[id]), noise).reps(m, n).a.reps;

  it.each(good)("%s limpio ≥ 90 y sin errores", (id, m) => {
    const [r] = run(id, m);
    expect(r.faults).toEqual([]);
    expect(r.score).toBeGreaterThanOrEqual(90);
  });
  it.each(good)("%s con ruido cuenta 3", (id, m) => expect(run(id, m, 3, 8)).toHaveLength(3));

  it("señala la técnica", () => {
    expect(run("row", row(65, 60))[0].faults[0]).toMatch(/Cadera doblada/);
    expect(run("row", row(125))).toHaveLength(0);
    expect(run("pistol", pistol(95))[0].faults[0]).toMatch(/Poca profundidad/);
    expect(run("pistol", pistol(70, 145))[0].faults[0]).toMatch(/Pierna de enfrente/);
    expect(run("muscle-up", muscleUp(140))[0].faults[0]).toMatch(/No estira los brazos/);
  });

  it("no se confunden con otros ejercicios", () => {
    for (const m of [squat(), lunge, walk, toeTouch]) expect(run("pistol", m, 2)).toHaveLength(0);
    expect(run("muscle-up", pullup(), 2)).toHaveLength(0);
    for (const m of [pushup, pullup()]) expect(run("row", m, 2)).toHaveLength(0);
  });
});

describe("front lever y planche", () => {
  const run = (id: "front-lever" | "planche", m: Motion, ms = 6000) => new Session(new LeverAnalyzer(id), 4).hold(m, ms).hold(squat(), 1000).a.reps;

  it.each([["front-lever", 1], ["planche", -1]] as const)("%s limpio ≥ 90", (id, side) => {
    const reps = run(id, lever(side));
    expect(reps).toHaveLength(1);
    expect(reps[0].faults).toEqual([]);
    expect(reps[0].score).toBeGreaterThanOrEqual(90);
    expect(run(id, lever(side, 14))[0].faults[0]).toMatch(/Cuerpo inclinado/);
    expect(run(id, lever(side, 3, 145))[0].faults[0]).toMatch(/Brazos doblados/);
    expect(run(id, lever(side), 600)).toHaveLength(0);
  });

  it("no se confunden entre sí, ni con plancha o colgado", () => {
    expect(run("front-lever", lever(-1))).toHaveLength(0);
    expect(run("planche", lever(1))).toHaveLength(0);
    expect(run("planche", plank)).toHaveLength(0);
    expect(run("front-lever", pullup())).toHaveLength(0);
  });
});
