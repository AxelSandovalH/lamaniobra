import { describe, expect, it } from "vitest";
import { buildRoutine, estimateMinutes, type Prefs } from "./builder";
import { applySession, EMPTY_PROGRESS, medalFor, nextChallenge, scoreXp, summarize } from "./game";
import type { CircuitSet } from "../exercises/circuit";
import type { RepResult } from "../exercises/types";
import { fitPose } from "./share";

const P = (o: Partial<Prefs> = {}): Prefs => ({ focus: "push", equipment: [], minutes: 30, level: 1, energy: 0, ...o });
const rep = (score: number, index: number, exerciseId = "a", faults: string[] = []): RepResult => ({
  index,
  score,
  breakdown: {},
  faults,
  durationMs: 1000,
  metrics: {},
  exerciseId,
  kind: "rep",
});
const set = (o: Partial<CircuitSet>): CircuitSet => ({
  block: 1,
  blockName: "B",
  round: 1,
  step: 1,
  id: "a",
  name: "A",
  target: "",
  reps: 10,
  holdMs: 0,
  manual: false,
  score: 85,
  faults: [],
  restBeforeMs: null,
  durationMs: 30000,
  ...o,
});

describe("buildRoutine", () => {
  it("empuje sin equipo usa lagartijas y respeta el tiempo", () => {
    const r = buildRoutine(P());
    expect(r.blocks).toHaveLength(3);
    expect(r.blocks.every((b) => b.sets === 3)).toBe(true);
    expect(r.blocks[0].steps[0].name).toBe("Lagartijas");
    expect(r.blocks.flatMap((b) => b.steps).some((s) => s.name.includes("banco"))).toBe(false);
  });

  it("con paralelas y nivel alto agrega la isometría", () => {
    const r = buildRoutine(P({ equipment: ["dips", "bench"], level: 2, minutes: 60 }));
    expect(r.blocks.map((b) => b.name)).toEqual(["Empuje", "Pecho", "Hombro", "Tríceps"]);
    expect(r.blocks[0].steps[0]).toMatchObject({ name: "Fondos en paralelas", bottomHoldS: 10 });
    expect(r.blocks[1].steps).toHaveLength(3);
  });

  it("la energía cambia el volumen", () => {
    const tired = buildRoutine(P({ focus: "legs", energy: -1 })).blocks[0].steps[0].reps![0];
    const fired = buildRoutine(P({ focus: "legs", energy: 1 })).blocks[0].steps[0].reps![0];
    expect(tired).toBeLessThan(fired);
  });

  it("jalón sin barra queda vacío salvo el core", () => {
    const r = buildRoutine(P({ focus: "pull" }));
    expect(r.blocks.flatMap((b) => b.steps).every((s) => !s.name.includes("Dominadas"))).toBe(true);
  });

  it("cuerpo completo quita lo que requiere equipo y escala por nivel", () => {
    const r = buildRoutine(P({ focus: "full", level: 0, minutes: 15 }));
    const ids = r.blocks[0].steps.map((s) => s.id);
    expect(ids).not.toContain("pullup-prone");
    expect(r.blocks[0].sets).toBe(1);
    const lunge = r.blocks[0].steps.find((s) => s.id === "lunge")!;
    expect(lunge.reps![0] % 2).toBe(0);
    expect(estimateMinutes(r)).toBeGreaterThan(5);
  });
});

describe("game", () => {
  it("las reps limpias valen más y el combo multiplica", () => {
    const clean = scoreXp(Array.from({ length: 6 }, (_, i) => rep(95, i + 1)));
    expect(clean.combo).toBe(6);
    expect(clean.multiplier).toBe(2);
    expect(clean.xp).toBe(4 * 20 + 2 * 40);
    const bad = scoreXp([rep(50, 1), rep(50, 2)]);
    expect(bad.xp).toBe(10);
  });

  it("el combo se corta con una rep mala o al cambiar de serie", () => {
    expect(scoreXp([rep(95, 1), rep(95, 2), rep(50, 3)]).combo).toBe(0);
    expect(scoreXp([rep(95, 1), rep(95, 2), rep(95, 1, "b")]).combo).toBe(1);
  });

  it("medallas por calificación", () => {
    expect([95, 80, 65, 40, null].map(medalFor)).toEqual(["oro", "plata", "bronce", null, null]);
  });

  it("detecta récords contra la sesión anterior", () => {
    const s1 = summarize("push", [rep(80, 1)], [set({ reps: 8, score: 80 })], true);
    const a = applySession(EMPTY_PROGRESS, s1, [set({ reps: 8, score: 80 })]);
    expect(a.records).toEqual([]);
    expect(a.previous).toBeNull();
    const s2 = summarize("push", [rep(90, 1)], [set({ reps: 10, score: 92 })], false);
    const b = applySession(a.progress, s2, [set({ reps: 10, score: 92 })]);
    expect(b.records.map((r) => r.what)).toEqual(["Más repeticiones", "Mejor técnica"]);
    expect(b.previous?.reps).toBe(1);
    expect(b.progress.totalXp).toBe(s1.xp + s2.xp);
    expect(b.progress.sessions).toBe(2);
  });

  it("el reto sale del error más frecuente", () => {
    const reps = [rep(60, 1, "a", ["Cadera caída (20°)"]), rep(60, 2, "a", ["Cadera caída (22°)", "Muy rápido, controla el movimiento"])];
    expect(nextChallenge(reps)).toMatch(/Cuerpo en línea/);
    expect(nextChallenge([rep(95, 1)])).toBeNull();
  });
});

describe("fitPose (tarjeta de stories)", () => {
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
  const pose = (mirrored: boolean) => {
    const l = lm.map((p) => ({ ...p }));
    [[11, 0.2, 0.2], [13, 0.3, 0.4], [23, 0.4, 0.3], [27, 0.8, 0.5]].forEach(([i, x, y]) => (l[i] = { x, y, z: 0, visibility: 0.9 }));
    return { landmarks: l, width: 1280, height: 720, mirrored, name: "X", score: 90 };
  };
  const box = { x: 100, y: 200, w: 800, h: 600 };

  it("cabe en la caja, centrado, y respeta el espejo", () => {
    const pts = fitPose(pose(false), box).filter((p): p is { x: number; y: number } => !!p);
    expect(pts).toHaveLength(4);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(100 - 1e-6);
      expect(p.x).toBeLessThanOrEqual(900 + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(200 - 1e-6);
      expect(p.y).toBeLessThanOrEqual(800 + 1e-6);
    }
    const a = fitPose(pose(false), box)[11]!;
    const b = fitPose(pose(true), box)[11]!;
    expect(a.x).toBeLessThan(500);
    expect(b.x).toBeGreaterThan(500);
  });

  it("sin suficientes puntos no dibuja", () => {
    expect(fitPose({ ...pose(false), landmarks: lm }, box).every((p) => p === null)).toBe(true);
  });
});

describe("routineOptions", () => {
  it("ofrece exprés, estándar y completa, y la del coach cuando existe", async () => {
    const { routineOptions } = await import("./builder");
    const { PUSH_ROUTINE } = await import("../exercises/circuit");
    const push = routineOptions("push", 1, { push: PUSH_ROUTINE });
    expect(push.map((o) => o.id)).toEqual(["coach-push", "express", "standard", "full"]);
    expect(push[1].equipment).toEqual([]);
    expect(push[1].minutes).toBeLessThan(push[3].minutes);
    expect(push.every((o) => o.routine.blocks.length > 0)).toBe(true);
  });

  it("brazo arma bloques con y sin equipo", async () => {
    const { routineOptions } = await import("./builder");
    const arms = routineOptions("arms", 2);
    const express = arms.find((o) => o.id === "express")!;
    expect(express.routine.blocks.flatMap((b) => b.steps).some((s) => s.name.includes("Dominadas"))).toBe(false);
    const full = arms.find((o) => o.id === "full")!;
    expect(full.routine.blocks.map((b) => b.name)).toEqual(["Bíceps", "Tríceps", "Hombro", "Agarre"]);
  });

  it("el historial guarda las sesiones recientes", () => {
    const s = summarize("x", [rep(90, 1)], [], true);
    let p = EMPTY_PROGRESS;
    for (let i = 0; i < 55; i++) p = applySession(p, s, []).progress;
    expect(p.history).toHaveLength(50);
    expect(p.sessions).toBe(55);
  });
});
