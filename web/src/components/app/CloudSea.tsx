"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { INK, puffSprite, seeded } from "./clouds";

const TAU = Math.PI * 2;
/** Cuánto baja la cámara, en alturas de pantalla, y en cuántos segundos. */
const DEPTH = 3.5;
const SECONDS = 3.8;

/** Arriba, en calma, los colores del cielo; abajo, los de la tormenta, que el relámpago enciende (`lit`). */
const COLORS = {
  uva: { base: "#4c1c8c" },
  violeta: { base: "#7a38c0" },
  vino: { base: "#7d0b26" },
  carmin: { base: "#b01f3c" },
  abismo: { base: "#190733", lit: "#7d3df0" },
  noche: { base: "#2c0f5a", lit: "#9d58ff" },
  tormenta: { base: "#4b2085", lit: "#c492ff" },
  sangre: { base: "#4a0516", lit: "#f01c38" },
  brasa: { base: "#7a1026", lit: "#ff4550" },
  cobre: { base: "#8e3044", lit: "#ff9088" },
} as const satisfies Record<string, { base: string; lit?: string }>;
type Color = keyof typeof COLORS;

// Los discos grabados se dibujan una sola vez en toda la visita.
const cache = new Map<string, { volute: HTMLCanvasElement; scale: HTMLCanvasElement }>();
const sprite = (fill: string) => {
  let s = cache.get(fill);
  if (!s) cache.set(fill, (s = { volute: puffSprite(fill, true, 384), scale: puffSprite(fill, false, 384) }));
  return s;
};
const litOf = (color: Color) => ("lit" in COLORS[color] ? (COLORS[color] as { lit: string }).lit : null);
/** Prepara las nubes con calma, para que la bajada arranque sin tirones. */
export function warmClouds() {
  const pending = Object.values(COLORS).flatMap((c) => Object.values(c));
  const step = () => {
    const fill = pending.shift();
    if (!fill) return;
    sprite(fill);
    id = window.setTimeout(step, 60);
  };
  let id = window.setTimeout(step, 500);
  return () => window.clearTimeout(id);
}

/** Banco de nubes donde termina la bajada: cresta en U, más alta hacia los lados. */
interface Bank {
  color: Color;
  accent: Color;
  /** Altura de la cresta al centro y cuánto sube a los lados, en alturas de pantalla. */
  y: number;
  rise: number;
  /** Tamaño de los copos. */
  r: number;
  /** Cercanía: lo próximo se mueve más rápido. */
  depth: number;
  seed: number;
}
const BACK: Bank[] = [
  { color: "abismo", accent: "noche", y: 0.5, rise: 0.36, r: 0.62, depth: 0.4, seed: 3 },
  { color: "sangre", accent: "brasa", y: 0.6, rise: 0.31, r: 0.74, depth: 0.55, seed: 8 },
  { color: "noche", accent: "tormenta", y: 0.7, rise: 0.27, r: 0.88, depth: 0.75, seed: 14 },
];
const FRONT: Bank[] = [
  { color: "brasa", accent: "cobre", y: 0.79, rise: 0.13, r: 0.8, depth: 1, seed: 21 },
  { color: "tormenta", accent: "noche", y: 0.9, rise: 0.08, r: 0.95, depth: 1.3, seed: 34 },
];

/** Nubarrón que la cámara atraviesa. `at`: en qué punto de la bajada cruza el centro. */
interface Belt {
  colors: Color[];
  at: number;
  thick: number;
  r: number;
  depth: number;
  seed: number;
}
// De la calma a la tormenta: cada nubarrón es más oscuro que el anterior.
const BELTS: Belt[] = [
  { colors: ["vino", "vino", "carmin"], at: 1.02, thick: 0.75, r: 0.95, depth: 1, seed: 41 },
  { colors: ["uva", "uva", "violeta"], at: 1.4, thick: 0.9, r: 1.15, depth: 1.25, seed: 52 },
  { colors: ["brasa", "brasa", "carmin", "cobre"], at: 1.82, thick: 0.85, r: 1.35, depth: 1.5, seed: 63 },
  { colors: ["noche", "abismo", "tormenta"], at: 2.25, thick: 1, r: 1.5, depth: 1.75, seed: 74 },
];

interface Puff {
  x: number;
  y: number;
  r: number;
  color: Color;
  volute: boolean;
  turn: number;
  phase: number;
}
interface Mass {
  puffs: Puff[];
  depth: number;
  /** Posición al final (bancos) o al cruzar el centro (nubarrones). */
  y: number;
  top: number;
  bottom: number;
  /** Cuerpo macizo bajo la cresta, solo en los bancos. */
  body: Path2D | null;
  color: Color;
  sway: number;
}

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

function buildBank(b: Bank, w: number, h: number, unit: number): Mass {
  const rnd = seeded(b.seed);
  const r = unit * b.r;
  const lump = rnd() * TAU;
  const crest = (x: number) => {
    const side = Math.abs((2 * x) / w - 1);
    return -b.rise * h * side ** 1.7 + r * 0.45 * Math.sin(x / (r * 1.5) + lump) + r * 0.25 * Math.sin(x / (r * 0.7) + lump * 2);
  };
  const puffs: Puff[] = [];
  const from = -r * 1.5;
  const to = w + r * 1.5;
  for (let row = 0; row < 3; row++) {
    for (let x = from + (row % 2) * r * 0.5; x < to; x += r * (0.72 + rnd() * 0.4)) {
      const volute = rnd() < (row ? 0.34 : 0.22);
      puffs.push({
        x,
        y: crest(x) + r * (0.5 + row * 0.85) + (rnd() - 0.5) * r * 0.3,
        r: r * (volute ? 0.85 + rnd() * 0.45 : 0.62 + rnd() * 0.36),
        color: rnd() < 0.24 ? b.accent : b.color,
        volute,
        turn: volute ? rnd() * TAU : (rnd() - 0.5) * 0.7,
        phase: rnd() * TAU,
      });
    }
  }
  const body = new Path2D();
  body.moveTo(from, h);
  for (let x = from; x <= to; x += r * 0.4) body.lineTo(x, crest(x) + r * 0.6);
  body.lineTo(to, h);
  body.closePath();
  return { puffs, depth: b.depth, y: b.y * h, top: -b.rise * h - r * 2, bottom: h, body, color: b.color, sway: rnd() * TAU };
}

function buildBelt(b: Belt, w: number, h: number, unit: number): Mass {
  const rnd = seeded(b.seed);
  const r = unit * b.r;
  const half = (b.thick * h) / 2;
  const puffs: Puff[] = [];
  for (let y = -half; y <= half; y += r * 0.72) {
    for (let x = -r * rnd(); x < w + r; x += r * (0.8 + rnd() * 0.35)) {
      const volute = rnd() < 0.36;
      puffs.push({
        x,
        y: y + (rnd() - 0.5) * r * 0.7,
        r: r * (volute ? 0.9 + rnd() * 0.5 : 0.8 + rnd() * 0.3),
        color: b.colors[Math.floor(rnd() * b.colors.length)],
        volute,
        turn: volute ? rnd() * TAU : (rnd() - 0.5) * 0.7,
        phase: rnd() * TAU,
      });
    }
  }
  return { puffs, depth: b.depth, y: h / 2, top: -half - r * 1.5, bottom: half + r * 1.5, body: null, color: b.colors[0], sway: rnd() * TAU };
}

/** Radio de la luna dentro de su lienzo. */
const MOON = 0.34;
/** Luna creciente grabada: los cuernos casi se tocan en la diagonal de arriba a la izquierda (135°). */
function moonSprite() {
  const size = 1000;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const c = canvas.getContext("2d")!;
  const R = size * MOON;
  // La sombra rebasa apenas el borde de la luna: eso deja la rendija entre los cuernos.
  const r = R * 0.72;
  const off = (R * 0.2825) / Math.SQRT2;
  c.translate(size / 2, size / 2);
  const glow = c.createRadialGradient(0, 0, R * 0.85, 0, 0, size / 2);
  glow.addColorStop(0, "rgba(214,178,255,0.5)");
  glow.addColorStop(0.35, "rgba(168,92,220,0.2)");
  glow.addColorStop(1, "rgba(120,30,90,0)");
  c.fillStyle = glow;
  c.fillRect(-size / 2, -size / 2, size, size);

  // Disco en sombra: noche violeta, más clara que la tinta para que se recorte el guía.
  const night = c.createLinearGradient(-R, -R, R, R);
  night.addColorStop(0, "#2c1152");
  night.addColorStop(1, "#571440");
  c.fillStyle = night;
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = "rgba(12,8,16,0.4)";
  c.lineWidth = 2;
  for (let i = 1; i < 9; i++) {
    c.beginPath();
    c.arc(-off, -off, r * (1 - i * 0.11), 0, TAU);
    c.stroke();
  }
  c.restore();

  // Creciente: la luna menos la sombra.
  const crescent = new Path2D();
  crescent.arc(0, 0, R, 0, TAU);
  crescent.moveTo(-off + r, -off);
  crescent.arc(-off, -off, r, 0, TAU);
  c.save();
  const disc = new Path2D();
  disc.arc(0, 0, R, 0, TAU);
  // El borde va por fuera, para no comerse la punta de los cuernos.
  c.strokeStyle = INK;
  c.lineWidth = 10;
  c.stroke(disc);
  c.clip(disc);
  const bone = c.createLinearGradient(-R, -R, R, R);
  bone.addColorStop(0, "#fffdf6");
  bone.addColorStop(0.7, "#f6ead6");
  bone.addColorStop(1, "#dcbfc6");
  c.fillStyle = bone;
  c.fill(crescent, "evenodd");
  c.clip(crescent, "evenodd");
  // Hebras de grabado que siguen la curva, más juntas hacia el borde de afuera.
  for (let i = 0; i < 9; i++) {
    const k = (i / 9) ** 0.7;
    c.strokeStyle = `rgba(70,20,66,${0.22 + 0.4 * k})`;
    c.lineWidth = 1.2 + 2.2 * k;
    const q = r + (R - r) * (0.28 + 0.7 * k);
    const o = off * (1 - (0.28 + 0.7 * k));
    c.beginPath();
    for (let a = -0.62 - k * 0.5; a <= 2.19 + k * 0.5; a += 0.03) {
      const wob = q + Math.sin(a * 9 + i * 2) * 2.2;
      c.lineTo(-o + Math.cos(a) * wob, -o + Math.sin(a) * wob);
    }
    c.stroke();
  }
  c.strokeStyle = INK;
  c.lineWidth = 5;
  c.beginPath();
  c.arc(-off, -off, r - 1.5, 0, TAU);
  c.stroke();
  c.restore();
  return canvas;
}

/** Un relámpago: el rayo cae más abajo y no se ve, solo enciende las nubes desde dentro. */
interface Strike {
  at: number;
  x: number;
  y: number;
  /** Hasta dónde llega la luz, respecto a la pantalla. */
  reach: number;
  power: number;
}
const FLASH = 1.15; // segundos
/** Dos latidos suaves y se apaga; nunca un parpadeo rápido. */
const glowAt = (age: number) => {
  if (age < 0 || age > FLASH) return 0;
  const beat = (at: number, rise: number, fall: number) => (age < at ? Math.max(0, 1 - (at - age) / rise) : Math.exp(-(age - at) / fall));
  return Math.min(1, 0.75 * beat(0.07, 0.07, 0.09) + beat(0.36, 0.12, 0.24)) * Math.min(1, (FLASH - age) / 0.2);
};

function makeStrike(t: number, w: number, h: number): Strike {
  // A los lados, para que la luz recorte al guía en vez de quedar tapada por él.
  const side = Math.random() < 0.5 ? -1 : 1;
  return {
    at: t,
    x: w * (0.5 + side * (0.18 + Math.random() * 0.27)),
    y: h * (0.42 + Math.random() * 0.38),
    reach: 0.42 + Math.random() * 0.2,
    power: 0.8 + Math.random() * 0.2,
  };
}

/**
 * Bajada desde la calma del cielo del login hasta un mar de nubes en plena tormenta. Lo que va en `children` queda
 * entre los bancos del fondo y los del frente.
 */
export function CloudSea({
  from,
  onTravel,
  onArrive,
  children,
}: {
  /** Desde el cielo, o ya casi abajo. */
  from: "sky" | "near";
  /** En cada cuadro: lo recorrido y lo que falta, en alturas de pantalla. */
  onTravel: (done: number, left: number) => void;
  onArrive: () => void;
  children: ReactNode;
}) {
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cb = back.current?.getContext("2d");
    const cf = front.current?.getContext("2d");
    if (!cb || !cf) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const moon = moonSprite();
    let strike: Strike | null = null;
    let glow = 0;
    let next = 0;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let unit = 0;
    let behind: Mass[] = [];
    let ahead: Mass[] = [];
    let belts: Mass[] = [];
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      for (const c of [cb, cf]) {
        w = c.canvas.clientWidth;
        h = c.canvas.clientHeight;
        c.canvas.width = Math.round(w * dpr);
        c.canvas.height = Math.round(h * dpr);
      }
      unit = Math.min(130, Math.max(58, Math.min(w * 0.17, h * 0.15)));
      behind = BACK.map((b) => buildBank(b, w, h, unit));
      ahead = FRONT.map((b) => buildBank(b, w, h, unit));
      belts = BELTS.map((b) => buildBelt(b, w, h, unit));
    };

    /** `hidden`: franja que otra nube más cercana tapa por completo. */
    const paint = (c: CanvasRenderingContext2D, m: Mass, y: number, t: number, hidden: [number, number] = [0, 0]) => {
      if (y + m.top > h || y + m.bottom < 0) return;
      const shift = Math.sin(t * 0.22 + m.sway) * unit * 0.14;
      const base = () => c.setTransform(dpr, 0, 0, dpr, shift * dpr, y * dpr);
      if (m.body) {
        base();
        c.fillStyle = COLORS[m.color].base;
        c.fill(m.body);
      }
      for (const p of m.puffs) {
        if (y + p.y + p.r < -4 || y + p.y - p.r > h + 4) continue;
        if (y + p.y - p.r > hidden[0] && y + p.y + p.r < hidden[1]) continue;
        const r = p.r * (1 + 0.03 * Math.sin(t * 0.6 + p.phase));
        const a = p.volute ? p.turn - t * (m.body ? 0.26 : 0.16) : p.turn + 0.1 * Math.sin(t * 0.4 + p.phase);
        const cos = Math.cos(a) * dpr;
        const sin = Math.sin(a) * dpr;
        c.setTransform(cos, sin, -sin, cos, (p.x + shift) * dpr, (y + p.y + Math.cos(t * 0.5 + p.phase * 2) * unit * 0.03) * dpr);
        const kind = p.volute ? "volute" : "scale";
        c.drawImage(sprite(COLORS[p.color].base)[kind], -r, -r, r * 2, r * 2);
        const lit = glow > 0.02 && strike ? litOf(p.color) : null;
        if (lit && strike) {
          // El morado se enciende en violeta y el tinto en rojo, más cuanto más cerca del relámpago.
          const far = Math.hypot(p.x - strike.x, (y + p.y - strike.y) * 0.8) / (Math.min(w, h) * strike.reach);
          const a = Math.min(1, glow * 1.35 * Math.exp(-far * far));
          if (a > 0.03) {
            c.globalAlpha = a;
            c.drawImage(sprite(lit)[kind], -r, -r, r * 2, r * 2);
            c.globalAlpha = 1;
          }
        }
      }
      if (m.body) {
        // Volumen: cada banco se hunde en la tinta hacia abajo.
        base();
        const shade = c.createLinearGradient(0, m.top * 0.6, 0, unit * 2.2);
        shade.addColorStop(0, "rgba(16,5,24,0)");
        shade.addColorStop(1, `rgba(16,5,24,${0.82 - 0.5 * glow})`);
        c.fillStyle = shade;
        c.fill(m.body);
      }
    };

    const draw = (s: number, speed: number, t: number, only?: CanvasRenderingContext2D) => {
      const left = DEPTH - s;
      for (const c of only ? [only] : [cb, cf]) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1;
        c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      }
      if (only !== cf && s > 1.9) drawBack(left, t);
      if (only !== cb) drawFront(s, left, speed, t);
    };
    /** Los primeros avisos llegan al bajar; después, uno cada tanto. */
    const weather = (s: number, t: number) => {
      if (s < 1.7) return;
      if (!next) next = t;
      if (t >= next) {
        const falling = s < DEPTH - 0.05;
        strike = makeStrike(t, w, h);
        next = t + (falling ? 1.3 : 3.2 + Math.random() * 4);
      }
      glow = strike ? glowAt(t - strike.at) * strike.power : 0;
    };
    const drawBack = (left: number, t: number) => {
      const storm = Math.max(0, 1 - left / 1.5);
      // El cielo se cierra conforme se entra a la tormenta.
      const gloom = cb.createLinearGradient(0, 0, 0, h * dpr);
      gloom.addColorStop(0, `rgba(9,4,20,${0.72 * storm})`);
      gloom.addColorStop(1, `rgba(22,4,22,${0.5 * storm})`);
      cb.fillStyle = gloom;
      cb.fillRect(0, 0, cb.canvas.width, cb.canvas.height);
      if (glow > 0.02 && strike) {
        cb.setTransform(dpr, 0, 0, dpr, 0, 0);
        const sky = cb.createRadialGradient(strike.x, h * 0.5, 0, strike.x, h * 0.5, h * 0.65);
        sky.addColorStop(0, `rgba(150,92,240,${0.42 * glow})`);
        sky.addColorStop(1, "rgba(120,40,160,0)");
        cb.fillStyle = sky;
        cb.fillRect(0, 0, w, h);
      }
      // La luna, con un halo de trazos finos que gira despacio.
      // En vertical va más alta, para que el guía no le tape los cuernos.
      const tall = h > w;
      const R = tall ? Math.min(w * 0.44, h * 0.24) : h * 0.3;
      const my = h * ((tall ? 0.275 : 0.35) + left * 0.3);
      if (my - R * 1.5 < h) {
        cb.setTransform(dpr, 0, 0, dpr, (w / 2) * dpr, my * dpr);
        cb.strokeStyle = "#d9b8ff";
        for (let ring = 0; ring < 3; ring++) {
          cb.globalAlpha = 0.34 - ring * 0.09;
          cb.lineWidth = 1.3 - ring * 0.25;
          const n = 9 + ring * 4;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + t * 0.025 * (ring % 2 ? -1 : 1);
            cb.beginPath();
            cb.arc(0, 0, R * (1.1 + ring * 0.075), a, a + (TAU / n) * (0.45 + 0.3 * ((i * 0.618) % 1)));
            cb.stroke();
          }
        }
        cb.globalAlpha = 1;
        const size = R / MOON;
        cb.drawImage(moon, -size / 2, -size / 2, size, size);
      }
      behind.forEach((m) => {
        paint(cb, m, m.y + left * h * m.depth, t);
        // Bruma entre banco y banco: lo lejano se apaga y el guía resalta.
        cb.setTransform(1, 0, 0, 1, 0, 0);
        cb.globalCompositeOperation = "source-atop";
        const y = (m.y + left * h * m.depth) * dpr;
        const haze = cb.createLinearGradient(0, y - h * 0.3 * dpr, 0, y + h * 0.25 * dpr);
        haze.addColorStop(0, "rgba(24,6,40,0)");
        haze.addColorStop(1, `rgba(24,6,40,${0.62 - 0.45 * glow})`);
        cb.fillStyle = haze;
        cb.fillRect(0, 0, cb.canvas.width, cb.canvas.height);
        cb.globalCompositeOperation = "source-over";
      });
    };
    const drawFront = (s: number, left: number, speed: number, t: number) => {
      for (const m of ahead) paint(cf, m, m.y + left * h * m.depth, t);
      if (left > 0.001) {
        const at = belts.map((m, i) => m.y + (BELTS[i].at - s) * h * m.depth);
        belts.forEach((m, i) => {
          const half = (BELTS[i + 1]?.thick * h) / 2 - unit * 0.5;
          paint(cf, m, at[i], t, i + 1 < belts.length ? [at[i + 1] - half, at[i + 1] + half] : undefined);
        });
      }
      // Líneas de aire mientras se cae rápido.
      if (speed > 0.9) {
        cf.setTransform(dpr, 0, 0, dpr, 0, 0);
        cf.lineCap = "round";
        cf.strokeStyle = "#ffe9cf";
        for (let i = 0; i < 22; i++) {
          const k = (i * 0.618) % 1;
          const long = h * (0.1 + 0.16 * ((i * 0.37) % 1)) * Math.min(1.5, speed);
          const trip = (s * (2.1 + k) + k * 7) % 1;
          const x = w * ((i + k * 0.8) / 22);
          const y = h + long - trip * (h + long * 2);
          cf.globalAlpha = Math.min(0.5, (speed - 0.9) * 0.45) * (0.4 + 0.6 * k);
          cf.lineWidth = 1 + 1.6 * ((i * 0.83) % 1);
          cf.beginPath();
          cf.moveTo(x, y);
          cf.lineTo(x, y + long);
          cf.stroke();
        }
        cf.globalAlpha = 1;
      }
    };

    let k = still ? 1 : from === "sky" ? 0 : 0.6;
    let before = DEPTH * ease(k);
    let arrived = false;
    let turn = false;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (arrived) {
        // Ya abajo todo es lento: se redibuja un lienzo a la vez, sin prisa.
        if (now - last < 26) return;
        last = now;
        turn = !turn;
        const was = glow;
        weather(DEPTH, now / 1000);
        // Durante un relámpago, los dos a la vez.
        draw(DEPTH, 0, now / 1000, glow > 0 || was > 0 ? undefined : turn ? cb : cf);
        return;
      }
      const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000));
      last = now;
      k = Math.min(1, k + dt / SECONDS);
      const s = DEPTH * ease(k);
      weather(s, now / 1000);
      draw(s, (s - before) / dt, now / 1000);
      before = s;
      onTravel(s, DEPTH - s);
      if (k >= 1) {
        arrived = true;
        onArrive();
      }
    };
    const observer = new ResizeObserver(() => {
      if (cb.canvas.clientWidth === w && cb.canvas.clientHeight === h) return;
      resize();
      draw(DEPTH * ease(k), 0, still ? 12 : performance.now() / 1000);
    });
    resize();
    draw(before, 0, still ? 12 : last / 1000);
    onTravel(before, DEPTH - before);
    if (still) onArrive();
    else {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    observer.observe(cb.canvas);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [from, onTravel, onArrive]);

  const layer = "pointer-events-none absolute inset-0 h-full w-full";
  return (
    <>
      <canvas ref={back} aria-hidden className={layer} />
      {children}
      <canvas ref={front} aria-hidden className={layer} />
    </>
  );
}
