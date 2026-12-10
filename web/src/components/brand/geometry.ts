/**
 * Geometría del emblema de La Maniobra (la flor dentro del círculo).
 *
 * Una sola definición sirve para el logo 2D (SVG) y para la moneda 3D (three.js):
 * cada pieza es una región cerrada hecha de curvas Bézier cúbicas, con huecos opcionales.
 * Coordenadas centradas en (0, 0); el círculo mide 80 de radio y las puntas
 * cardinales salen hasta ~101.
 */

export type Pt = readonly [number, number];
export interface Cubic {
  from: Pt;
  c1: Pt;
  c2: Pt;
  to: Pt;
}
/** Contorno cerrado. */
export type Loop = Cubic[];
/** Región rellena: un contorno exterior y sus huecos. */
export interface Part {
  outer: Loop;
  holes: Loop[];
}

/** Grosor del trazo de pétalos y círculo. */
export const STROKE = 6.5;
export const RING_RADIUS = 80;
/** Radio de la gema central. */
export const GEM_RADIUS = 11;
/** Medio lado del lienzo que contiene todo el emblema. */
export const EXTENT = 106;

const rot = ([x, y]: Pt, a: number): Pt => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

interface LeafSpec {
  /** Distancia del centro a la base del pétalo. */
  base: number;
  /** Distancia del centro a la punta. */
  tip: number;
  /** Puntos de control del lado superior (el inferior es su espejo). */
  c1: Pt;
  c2: Pt;
}

function leafLoop(angle: number, s: LeafSpec): Loop {
  const p = (q: Pt) => rot(q, angle);
  const base: Pt = [s.base, 0];
  const tip: Pt = [s.tip, 0];
  return [
    { from: p(base), c1: p(s.c1), c2: p(s.c2), to: p(tip) },
    { from: p(tip), c1: p([s.c2[0], -s.c2[1]]), c2: p([s.c1[0], -s.c1[1]]), to: p(base) },
  ];
}

/** Contorno interior del pétalo: el mismo pétalo encogido un trazo. */
function inset(s: LeafSpec, t: number, pointed: boolean): LeafSpec {
  return {
    base: s.base + t * 2.2,
    tip: s.tip - t * (pointed ? 2.6 : 1.3),
    c1: [s.c1[0] + t * 0.3, s.c1[1] - t * 1.15],
    c2: [s.c2[0] - t * (pointed ? 0.4 : 0.9), s.c2[1] - t * 1.15],
  };
}

/** Pétalos principales: hacia los 4 puntos cardinales, picudos y saliendo del círculo. */
const CARDINAL: LeafSpec = { base: 9, tip: 101, c1: [30, 40], c2: [78, 19] };
/** Pétalos complementarios: hacia las diagonales, más anchos y redondeados, dentro del círculo. */
const DIAGONAL: LeafSpec = { base: 9, tip: 76, c1: [20, 44], c2: [80, 36] };

function circleLoop(r: number): Loop {
  const k = 0.5523 * r;
  const pts: [Pt, Pt, Pt, Pt][] = [
    [[r, 0], [r, k], [k, r], [0, r]],
    [[0, r], [-k, r], [-r, k], [-r, 0]],
    [[-r, 0], [-r, -k], [-k, -r], [0, -r]],
    [[0, -r], [k, -r], [r, -k], [r, 0]],
  ];
  return pts.map(([from, c1, c2, to]) => ({ from, c1, c2, to }));
}

/** Estrella de 4 puntas con lados cóncavos que enmarca la gema. */
function starLoop(r: number): Loop {
  const loop: Loop = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    loop.push({
      from: rot([r, 0], a),
      c1: rot([r * 0.42, r * 0.1], a),
      c2: rot([r * 0.1, r * 0.42], a),
      to: rot([0, r], a),
    });
  }
  return loop;
}

const Q = Math.PI / 2;

export const EMBLEM_PARTS: Part[] = [
  // Círculo
  { outer: circleLoop(RING_RADIUS + STROKE / 2), holes: [circleLoop(RING_RADIUS - STROKE / 2)] },
  // Diagonales (van debajo de las cardinales)
  ...[0, 1, 2, 3].map((i) => ({
    outer: leafLoop(Q * i + Q / 2, DIAGONAL),
    holes: [leafLoop(Q * i + Q / 2, inset(DIAGONAL, STROKE, false))],
  })),
  // Cardinales
  ...[0, 1, 2, 3].map((i) => ({
    outer: leafLoop(Q * i, CARDINAL),
    holes: [leafLoop(Q * i, inset(CARDINAL, STROKE, true))],
  })),
  // Marco de la gema
  { outer: starLoop(25), holes: [] },
];

const f = (n: number) => +n.toFixed(2);

export function loopToPath(loop: Loop): string {
  const [first] = loop;
  let d = `M${f(first.from[0])} ${f(first.from[1])}`;
  for (const c of loop) d += `C${f(c.c1[0])} ${f(c.c1[1])} ${f(c.c2[0])} ${f(c.c2[1])} ${f(c.to[0])} ${f(c.to[1])}`;
  return d + "Z";
}

export function partToPath(p: Part): string {
  return [p.outer, ...p.holes].map(loopToPath).join("");
}
