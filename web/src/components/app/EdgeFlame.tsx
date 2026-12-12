"use client";

import { useEffect, useRef } from "react";

/** Zona que cubre el fuego alrededor del campo, en las unidades de su dibujo (460 × 130). */
const AREA = { x: -104, y: -128, w: 584, h: 272 };
const INK = "#0c0810";

/** Colores del fuego, de afuera hacia el corazón. */
export interface FlamePaint {
  glow: string;
  layers: readonly [string, string, string, string];
}

/** Azul cielo para el correo, el tinto encendido para la contraseña y dorado para el nombre. */
export const SKY: FlamePaint = { glow: "#2f9bff", layers: ["#1458cf", "#2fa2f5", "#93deff", "#f3fcff"] };
export const EMBER: FlamePaint = { glow: "#ff1f3d", layers: ["#9c0720", "#dd1b36", "#ff5f5f", "#ffe0d0"] };
export const GOLD: FlamePaint = { glow: "#ffb21f", layers: ["#a3560a", "#e6a000", "#ffd94f", "#fffbe2"] };

// Contorno donde nace: sube por la izquierda y corre por arriba.
const FOOT = [10, 122] as const;
const CORNER = [86, 10] as const;
const END = [450, 10] as const;
const RISE = Math.hypot(CORNER[0] - FOOT[0], CORNER[1] - FOOT[1]);
const TOTAL = RISE + END[0] - CORNER[0];
const BEND = RISE / TOTAL;
const edge = (s: number): [number, number] => {
  const k = s / BEND;
  if (k < 1) return [FOOT[0] + (CORNER[0] - FOOT[0]) * k, FOOT[1] + (CORNER[1] - FOOT[1]) * k];
  return [CORNER[0] + (END[0] - CORNER[0]) * ((s - BEND) / (1 - BEND)), CORNER[1]];
};

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  return hash(i) + (hash(i + 1) - hash(i)) * f * f * (3 - 2 * f);
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Viento: rachas que recorren el campo de derecha a izquierda. 0 calma, 1 ráfaga. */
const wind = (x: number, t: number) => clamp(noise(t * 0.7 + x * 0.0035) * 1.45 - 0.1);

interface Tongue {
  s: number;
  length: number;
  width: number;
  curl: number;
  seed: number;
}

/** Lenguas repartidas por el contorno; en la esquina, donde el aire las amontona, son mayores. */
const makeLayer = (count: number, length: number, width: number, salt: number): Tongue[] =>
  Array.from({ length: count }, (_, i) => {
    const seed = i * 3.1 + salt;
    const s = clamp((i + 0.2 + hash(seed) * 0.6) / count);
    const corner = Math.exp(-(((s - BEND) / 0.07) ** 2));
    const onRise = s < BEND ? 1.12 : 1;
    const tips = 0.55 + 0.45 * clamp(Math.min(s / 0.06, (1 - s) / 0.05));
    return {
      s,
      length: length * (0.78 + hash(seed + 1) * 0.4) * (1 + corner * 0.22) * onRise * tips,
      width: width * (0.75 + hash(seed + 2) * 0.5),
      curl: hash(seed + 4) < 0.7 ? 1.7 + hash(seed + 5) * 2.2 : 0.5,
      seed,
    };
  });

const STEPS = 14;

/** Añade una lengua al trazado: nace ancha, sube, se dobla con el viento y enrosca la punta. */
function addTongue(path: Path2D, lines: Path2D | null, k: Tongue, t: number, strength: number) {
  const [x0, y0] = edge(k.s);
  const gust = wind(x0, t);
  const flicker = 0.55 + 0.7 * noise(t * 2.5 + k.seed * 5.3);
  const length = k.length * flicker * strength * (1 + gust * 0.25);
  if (length < 2) return;
  // Nunca pasa de la horizontal: aun con ráfaga, el fuego sigue subiendo.
  const lean = 0.55 + 0.8 * gust;
  const step = length / STEPS;
  let x = x0;
  let y = y0;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const spine: [number, number][] = [];
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS;
    const tip = clamp((u - 0.5) / 0.5);
    const a =
      -Math.PI / 2 -
      lean * Math.min(1, u * 2.1) +
      0.32 * Math.sin(u * 4.2 - t * 6.2 + k.seed * 2) * u * (1 - tip) +
      k.curl * tip * tip;
    const w = k.width * strength * (1 - u) ** 0.75 * (0.82 + 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.5)));
    const nx = -Math.sin(a) * w;
    const ny = Math.cos(a) * w;
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
    spine.push([x, y]);
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
  }
  path.moveTo(...left[0]);
  for (const p of left) path.lineTo(...p);
  for (let i = STEPS; i >= 0; i--) path.lineTo(...right[i]);
  path.closePath();
  if (lines && length > 12) {
    // Líneas de grabado que siguen la forma, como en las nubes.
    const mix = (i: number, side: [number, number][], q: number): [number, number] => [
      spine[i][0] + (side[i][0] - spine[i][0]) * q,
      spine[i][1] + (side[i][1] - spine[i][1]) * q,
    ];
    for (const [side, q, from] of [[left, 0.45, 1], [right, 0.25, 4]] as const) {
      lines.moveTo(...mix(from, side, q));
      for (let i = from + 1; i <= STEPS; i++) lines.lineTo(...mix(i, side, q));
    }
  }
}

/** Cuerpo continuo pegado al contorno, del que salen las lenguas. */
function addBody(path: Path2D, t: number, height: number, lit: (s: number) => number) {
  const n = 60;
  path.moveTo(FOOT[0] + 8, FOOT[1]);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const [x, y] = edge(s);
    const h = height * (0.45 + 0.9 * noise(s * 26 + t * 3.4)) * lit(s);
    const out = s < BEND ? 0.8 : 0.15;
    path.lineTo(x - h * out, y - h);
  }
  path.lineTo(END[0], END[1] + 6);
  path.lineTo(CORNER[0] + 6, CORNER[1] + 6);
  path.closePath();
}

/**
 * Fuego de tinta detrás del contorno de un campo: prende por abajo a la izquierda, corre por el
 * borde y se queda vivo mientras `active`, empujado hacia la izquierda por rachas de viento.
 * Está dibujado como las nubes del fondo: capas planas de color con línea de tinta.
 */
export function EdgeFlame({ active, paint }: { active: boolean; paint: FlamePaint }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const setActive = useRef<(on: boolean) => void>(() => {});

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const layers = [makeLayer(17, 56, 14.5, 1), makeLayer(19, 42, 12, 200), makeLayer(21, 29, 8.5, 400), makeLayer(22, 14, 5.5, 600)];
    const bodies = [13, 9, 6, 3];
    // Virutas que se desprenden y se van con el aire.
    const flecks = Array.from({ length: 14 }, (_, i) => ({ seed: i * 7.7, period: 0.9 + hash(i) * 0.9 }));

    // El resplandor se difumina una sola vez; luego solo se estampa.
    const halo = Object.assign(document.createElement("canvas"), { width: AREA.w / 2, height: AREA.h / 2 });
    const hc = halo.getContext("2d");
    if (hc) {
      hc.setTransform(0.5, 0, 0, 0.5, -AREA.x / 2, -AREA.y / 2);
      hc.lineCap = hc.lineJoin = "round";
      hc.strokeStyle = paint.glow;
      hc.globalAlpha = 0.045;
      for (let width = 84; width > 8; width -= 6) {
        hc.lineWidth = width;
        hc.beginPath();
        hc.moveTo(FOOT[0] - 8, FOOT[1] - 8);
        hc.lineTo(CORNER[0] - 10, CORNER[1] - 14);
        hc.lineTo(END[0] - 12, END[1] - 10);
        hc.stroke();
      }
    }

    let on = false;
    let front = 0;
    let level = 0;
    let raf = 0;
    let last = 0;

    const paintFrame = (t: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const unit = w / AREA.w;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      if (level <= 0) return;
      c.setTransform(unit, 0, 0, unit, -AREA.x * unit, -AREA.y * unit);
      c.lineJoin = c.lineCap = "round";
      // El frente enciende cada punto con un estallido antes de asentarse.
      const lit = (s: number) => {
        const k = clamp((front - s) / 0.08);
        return k * (1 + 0.7 * Math.exp(-(((front - s - 0.1) / 0.1) ** 2))) * level;
      };
      c.globalAlpha = level * Math.min(1, front) * (0.8 + 0.2 * noise(t * 5));
      c.drawImage(halo, AREA.x, AREA.y, AREA.w, AREA.h);
      c.globalAlpha = 1;
      layers.forEach((tongues, n) => {
        const shape = new Path2D();
        const lines = n === 1 || n === 2 ? new Path2D() : null;
        addBody(shape, t + n * 3, bodies[n], lit);
        for (const k of tongues) addTongue(shape, lines, k, t, lit(k.s));
        // Primero la tinta y encima el color: solo queda la línea de la silueta.
        c.strokeStyle = INK;
        c.lineWidth = [4.2, 2.6, 1.8, 0][n];
        if (n < 3) c.stroke(shape);
        c.fillStyle = paint.layers[n];
        c.fill(shape);
        if (lines) {
          c.lineWidth = n === 1 ? 0.95 : 0.7;
          c.stroke(lines);
        }
      });
      for (const f of flecks) {
        const turn = t / f.period + f.seed;
        const age = turn % 1;
        const seed = f.seed + Math.floor(turn) * 1.9;
        const s = hash(seed);
        const [x0, y0] = edge(s);
        const gust = 0.25 + wind(x0, t);
        const x = x0 - (12 + 48 * gust) * age - 4;
        const y = y0 - 16 - 46 * age;
        const r = (2.2 + 2.6 * hash(seed + 2)) * Math.sin(Math.PI * age) * Math.min(1, lit(s));
        if (r < 0.4) continue;
        // Media luna, como las del cielo.
        c.save();
        c.translate(x, y);
        c.rotate(-0.8 - gust + age * 2.4);
        c.beginPath();
        c.arc(0, 0, r, -0.4, Math.PI + 0.4);
        c.quadraticCurveTo(0, r * 0.75, r * 0.92, -r * 0.39);
        c.closePath();
        c.strokeStyle = INK;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = paint.layers[hash(seed + 5) < 0.5 ? 1 : 2];
        c.fill();
        c.restore();
      }
    };

    const draw = (now: number) => {
      // Como la animación a mano, se redibuja a unos 30 cuadros por segundo.
      if (now - last < 26 && level > 0) {
        raf = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (on) {
        level = still ? 1 : Math.min(1, level + dt * 6);
        front = still ? 2 : Math.min(2, front + dt * 2.2);
      } else {
        level = still ? 0 : Math.max(0, level - dt * 3);
        if (!level) front = 0;
      }
      paintFrame(still ? 2 : now / 1000);
      raf = (on || level > 0) && !still ? requestAnimationFrame(draw) : 0;
    };
    setActive.current = (next) => {
      if (next === on) return;
      on = next;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(draw);
      }
    };
    return () => {
      cancelAnimationFrame(raf);
      setActive.current = () => {};
    };
  }, [paint]);

  useEffect(() => setActive.current(active), [active, paint]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute max-w-none"
      style={{ left: `${(AREA.x / 460) * 100}%`, top: `${(AREA.y / 130) * 100}%`, width: `${(AREA.w / 460) * 100}%`, height: `${(AREA.h / 130) * 100}%` }}
    />
  );
}
