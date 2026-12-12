"use client";

import { useEffect, useRef } from "react";
import { auraLights, auraTime, TONES, type AuraLight, type Tone } from "@/components/brand/aura";
import { drawing, type Line } from "./engravings";

const TAU = Math.PI * 2;
const INK = "#0c0c11";
/** Las dos nubes que siempre están (hueso y pizarra en la landing) van después de las 7 de color. */
const PALE = 7;
const DEEP = 8;
const fills = (tone: Tone) =>
  [...TONES[tone].lights, ...TONES[tone].drift].map((c) => `rgb(${c.map((v) => Math.round(Math.min(1, v * 0.9 + 0.02) * 255)).join(" ")})`);
/** Color de las líneas: el del chakra, aclarado para que se lea sobre lo oscuro. */
const strokes = (tone: Tone) => TONES[tone].lights.map((c) => `rgb(${c.map((v) => Math.round((v * 0.78 + 0.2) * 255)).join(" ")})`);

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
/** Azar repetible: la misma semilla da siempre la misma nube. */
function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Nubes ----------

interface Puff {
  x: number;
  y: number;
  r: number;
  /** Las volutas giran; las escamas solo se inclinan. */
  volute: boolean;
  turn: number;
  phase: number;
}
interface Tail {
  y: number;
  length: number;
  width: number;
  amp: number;
  phase: number;
}
interface Cloud {
  puffs: Puff[];
  tails: Tail[];
}

/** Medidas con la mitad del ancho de la nube = 1; la cola siempre sale hacia la derecha. */
function makeCloud(seed: number): Cloud {
  const rnd = seeded(seed);
  const puffs: Puff[] = [];
  const add = (x: number, y: number, r: number, volute: boolean) =>
    puffs.push({ x, y, r, volute, turn: volute ? rnd() * TAU : x * 0.7 + (rnd() - 0.5) * 0.5, phase: rnd() * TAU });
  const peak = -0.35 + rnd() * 0.5;
  const tall = 0.42 + rnd() * 0.2;
  const dome = (x: number) => -tall * Math.exp(-(((x - peak) / 0.55) ** 2));
  const top = 8 + Math.floor(rnd() * 3);
  for (let i = 0; i < top; i++) {
    const x = -0.82 + (1.64 * (i + rnd() * 0.5)) / top;
    add(x, dome(x) + 0.02, 0.17 + rnd() * 0.09, rnd() < 0.2);
  }
  for (let i = 0; i < 6; i++) {
    const x = -0.72 + i * 0.28 + rnd() * 0.08;
    add(x, dome(x) * 0.45 + 0.1, 0.19 + rnd() * 0.07, i % 3 === 1);
  }
  add(peak + 0.02, -0.06, 0.34 + rnd() * 0.06, true);
  add(peak + 0.56, 0.12, 0.23 + rnd() * 0.05, true);
  add(peak - 0.48, 0.14, 0.21 + rnd() * 0.05, true);
  const tails = Array.from({ length: 4 }, (_, i) => ({
    y: -0.12 + i * 0.15,
    length: 1.5 + rnd() * 0.75,
    width: 0.13 + rnd() * 0.08,
    amp: 0.1 + rnd() * 0.12,
    phase: rnd() * TAU,
  }));
  return { puffs, tails };
}

/** Disco de color con su grabado: espiral (voluta) o círculos anidados (escama). */
function puffSprite(fill: string, volute: boolean) {
  const size = 256;
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  const c = canvas.getContext("2d")!;
  c.translate(size / 2, size / 2);
  const R = size / 2 - 4;
  c.fillStyle = fill;
  c.strokeStyle = INK;
  c.lineCap = "round";
  c.beginPath();
  c.arc(0, 0, R, 0, TAU);
  c.fill();
  c.lineWidth = R * 0.05;
  c.stroke();
  if (volute) {
    const spiral = (from: number, to: number, shift: number, w: number) => {
      const turns = 3.3;
      const steps = 220;
      for (let i = Math.floor(from * steps); i < to * steps; i++) {
        const at = (k: number) => {
          const a = k * turns * TAU + shift;
          // Pulso de mano: la curva respira un poco.
          const r = R * (1 - k) ** 0.8 * (1 + 0.035 * Math.sin(a * 1.7 + 1) * Math.min(1, k * 6));
          return [Math.cos(a) * r, Math.sin(a) * r] as const;
        };
        const s = i / steps;
        c.lineWidth = R * w * (0.5 + 0.9 * Math.sin(Math.PI * Math.min(1, s * 1.3)));
        c.beginPath();
        c.moveTo(...at(s));
        c.lineTo(...at((i + 1) / steps));
        c.stroke();
      }
    };
    spiral(0, 0.96, 0, 0.062);
    spiral(0.03, 0.66, Math.PI, 0.034);
    spiral(0.05, 0.34, Math.PI * 0.5, 0.02);
    spiral(0.1, 0.45, Math.PI * 1.5, 0.02);
  } else {
    for (let k = 1; k < 7; k++) {
      c.lineWidth = R * (0.042 - k * 0.003);
      c.beginPath();
      c.arc(0, R * k * 0.135, R * (1 - k * 0.135), 0, TAU);
      c.stroke();
    }
  }
  return canvas;
}

// ---------- Dibujos de línea ----------

interface Engraving {
  lines: Line[];
  color: string;
  x: number;
  y: number;
  size: number;
  flip: number;
  tilt: number;
  age: number;
}
const DRAW = 4.5; // segundos dibujándose
const LIFE = 13; // y hasta desvanecerse

/**
 * El cielo de la landing, al estilo de un grabado: nubes con volutas que entran con el color
 * de cada chakra, y líneas de ese mismo color que se dibujan solas y se desvanecen.
 */
export function EngravedSky({ tone = "chakras" }: { tone?: Tone }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const scratch = document.createElement("canvas");
    const sc = scratch.getContext("2d");
    if (!canvas || !ctx || !sc) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const FILLS = fills(tone);
    const STROKES = strokes(tone);
    const sprites = FILLS.map((f) => ({ volute: puffSprite(f, true), scale: puffSprite(f, false) }));
    const clouds = new Map<number, Cloud>();
    const cloud = (seed: number) => {
      let c = clouds.get(seed);
      if (!c) {
        if (clouds.size > 60) clouds.clear();
        clouds.set(seed, (c = makeCloud(seed)));
      }
      return c;
    };

    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };

    /** Compone una nube aparte (para atenuarla entera) y la estampa en el cielo. */
    const paintCloud = (seed: number, color: number, x: number, y: number, unit: number, side: number, alpha: number, light: number, t: number) => {
      if (alpha < 0.01) return;
      const u = unit * dpr;
      const left = 1.25;
      const up = 1.0;
      const sw = Math.ceil(u * 3.8);
      const sh = Math.ceil(u * 1.9);
      const px = x * dpr;
      if (px < -3 * u || px > w * dpr + 3 * u) return;
      if (scratch.width < sw || scratch.height < sh) {
        scratch.width = Math.max(scratch.width, sw);
        scratch.height = Math.max(scratch.height, sh);
      }
      const { puffs, tails } = cloud(seed);
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.globalCompositeOperation = "source-over";
      sc.clearRect(0, 0, scratch.width, scratch.height);
      sc.setTransform(u, 0, 0, u, left * u, up * u);

      // Cola: corrientes peinadas que se afinan.
      sc.strokeStyle = INK;
      sc.fillStyle = FILLS[color];
      for (const q of tails) {
        const at = (s: number, k: number): [number, number] => [
          -0.55 + (q.length + 0.55) * s,
          q.y + q.amp * Math.sin(s * 3.4 + q.phase - t * 0.35) * s + k * q.width * (1 - s) ** 0.8 * (0.8 + 0.4 * Math.sin(s * 5 + q.phase)),
        ];
        sc.beginPath();
        for (let i = 0; i <= 24; i++) sc.lineTo(...at(i / 24, -1));
        for (let i = 24; i >= 0; i--) sc.lineTo(...at(i / 24, 1));
        sc.closePath();
        sc.fill();
        for (let k = -1; k <= 1.01; k += 0.5) {
          sc.lineWidth = Math.abs(k) === 1 ? 0.014 : 0.009;
          sc.beginPath();
          for (let i = 0; i <= 24; i++) sc.lineTo(...at(i / 24, k));
          sc.stroke();
        }
      }
      for (const p of puffs) {
        const r = p.r * (1 + 0.035 * Math.sin(t * 0.6 + p.phase));
        sc.save();
        sc.translate(p.x + 0.018 * Math.sin(t * 0.43 + p.phase), p.y + 0.022 * Math.cos(t * 0.5 + p.phase * 2));
        sc.rotate(p.volute ? p.turn - t * 0.16 : p.turn + 0.12 * Math.sin(t * 0.4 + p.phase));
        sc.drawImage(p.volute ? sprites[color].volute : sprites[color].scale, -r, -r, r * 2, r * 2);
        sc.restore();
      }

      // Volumen: la luz viene de arriba; abajo se hunde en la tinta y se disuelve.
      sc.setTransform(1, 0, 0, 1, 0, 0);
      sc.globalCompositeOperation = "source-atop";
      const shade = sc.createLinearGradient(0, 0.75 * u, 0, 1.6 * u);
      shade.addColorStop(0, `rgba(12,12,17,${0.5 * (1 - light)})`);
      shade.addColorStop(1, `rgba(12,12,17,${0.85 - 0.3 * light})`);
      sc.fillStyle = shade;
      sc.fillRect(0, 0, sw, sh);
      sc.globalCompositeOperation = "destination-in";
      const fade = sc.createLinearGradient(0, 1.12 * u, 0, 1.6 * u);
      fade.addColorStop(0, "#000");
      fade.addColorStop(1, "transparent");
      sc.fillStyle = fade;
      sc.fillRect(0, 0, scratch.width, scratch.height);

      ctx.setTransform(side, 0, 0, 1, px, y * dpr);
      ctx.globalAlpha = alpha;
      ctx.drawImage(scratch, 0, 0, sw, sh, -left * u, -up * u, sw, sh);
    };

    let engravings: Engraving[] = [];
    let next = 0.4;
    let count = Math.floor(Math.random() * 12);
    const engrave = (lights: AuraLight[]) => {
      // El color que domina en ese momento, y cerca de donde está su luz.
      const i = lights.reduce((best, l, k) => (l.power > lights[best].power ? k : best), 0);
      const size = Math.min(120, Math.max(56, Math.min(w, h) * 0.13)) * (0.8 + Math.random() * 0.6);
      const side = Math.random() < 0.6 ? Math.sign(lights[i].x) : -Math.sign(lights[i].x);
      engravings.push({
        lines: drawing(count++),
        color: STROKES[i],
        x: w * (0.5 + side * (0.2 + Math.random() * 0.27)),
        y: h * (0.1 + Math.random() * 0.8),
        size,
        flip: Math.random() < 0.5 ? -1 : 1,
        tilt: (Math.random() - 0.5) * 0.35,
        age: 0,
      });
    };
    const paintEngraving = (e: Engraving) => {
      const alpha = 0.72 * (1 - smooth(DRAW + 0.5, LIFE, e.age));
      const s = e.size * dpr;
      ctx.setTransform(Math.cos(e.tilt) * s * e.flip, Math.sin(e.tilt) * s, -Math.sin(e.tilt) * s * e.flip, Math.cos(e.tilt) * s, e.x * dpr, (e.y - e.age * 1.6) * dpr);
      ctx.strokeStyle = e.color;
      ctx.fillStyle = "#fff6e0";
      ctx.lineCap = ctx.lineJoin = "round";
      const n = e.lines.length;
      e.lines.forEach((line, i) => {
        // Los trazos arrancan uno tras otro.
        const k = smooth(0, 1, (e.age / DRAW - (i / n) * 0.5) / 0.5);
        if (k <= 0) return;
        const end = k * (line.length - 1);
        const last = Math.floor(end);
        ctx.globalAlpha = alpha * (0.6 + 0.4 * ((i * 0.618) % 1));
        ctx.lineWidth = (i % 3 ? 1.1 : 1.8) / e.size;
        ctx.beginPath();
        ctx.moveTo(...line[0]);
        for (let j = 1; j <= last; j++) ctx.lineTo(...line[j]);
        let tip = line[last];
        if (last < line.length - 1) {
          const f = end - last;
          tip = [tip[0] + (line[last + 1][0] - tip[0]) * f, tip[1] + (line[last + 1][1] - tip[1]) * f];
          ctx.lineTo(...tip);
        }
        ctx.stroke();
        if (k < 1) {
          // Destello en la punta que dibuja.
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.arc(tip[0], tip[1], 1.7 / e.size, 0, TAU);
          ctx.fill();
        }
      });
    };

    const draw = (t: number, dt: number) => {
      const lights = auraLights(t);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      next -= dt;
      if (next <= 0) {
        engrave(lights);
        next = 1.5 + Math.random() * 1.3;
      }
      for (const e of engravings) {
        e.age += dt;
        paintEngraving(e);
      }
      engravings = engravings.filter((e) => e.age < LIFE);

      const unit = Math.min(190, Math.max(84, Math.min(w * 0.24, h * 0.2)));
      // Al fondo, nubes tenues que cruzan sin parar.
      for (let i = 0; i < 5; i++) {
        const size = unit * (0.5 + 0.13 * i);
        const way = i % 2 ? 1 : -1;
        const span = w + size * 6;
        const trip = (((t * (4 + i * 1.6)) / span + i * 0.37) % 1 + 1) % 1;
        const x = -size * 3 + span * (way > 0 ? trip : 1 - trip);
        paintCloud(901 + i, i % 2 ? PALE : DEEP, x, h * (0.16 + ((i * 0.39) % 0.8)), size, -way, i % 2 ? 0.7 : 0.85, i % 2 ? 0.45 : 0.6, t);
      }
      // Delante, las del chakra: entran desde su lado, se asientan y se van.
      lights.forEach((l, i) => {
        if (l.power <= 0) return;
        const side = Math.sign(l.x) || 1;
        for (const [k, size, way, delay] of [[0, 0.68, -side, 0.1], [1, 1, side, 0]]) {
          const age = clamp(l.age - delay);
          const rest = w * (k ? 0.31 : 0.36);
          const enter = 1 - (1 - clamp(age / 0.55)) ** 3;
          const off = w * 0.5 + unit * size * 1.6;
          const x = w / 2 + way * (off + (rest - off) * enter - w * 0.07 * age);
          const y = h * (0.52 - l.y * 0.42 + (k ? 0 : 0.17 * (i % 2 ? 1 : -1))) + Math.sin(t * 0.3 + i) * 6;
          paintCloud(i * 31 + l.lap * 7 + k * 101, i, x, y, unit * size, way, smooth(0, 0.35, l.power) * smooth(0, 0.12, age + (k ? 0.12 : 0)), 0.35 + 0.65 * l.power, t);
        }
      });

      // Se abren al centro, para que respiren la moneda y los textos.
      ctx.setTransform(canvas.width * 0.42, 0, 0, canvas.height * 0.62, canvas.width / 2, canvas.height * 0.52);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "destination-out";
      const clear = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
      clear.addColorStop(0, "rgba(0,0,0,0.72)");
      clear.addColorStop(1, "transparent");
      ctx.fillStyle = clear;
      ctx.fillRect(-1, -1, 2, 2);
    };

    let raf = 0;
    let last = auraTime();
    const frame = () => {
      const t = auraTime();
      draw(t, Math.min(0.05, t - last));
      last = t;
      raf = requestAnimationFrame(frame);
    };
    const observer = new ResizeObserver(() => {
      resize();
      if (still) {
        engravings = [];
        draw(20, 5);
      }
    });
    resize();
    observer.observe(canvas);
    if (!still) raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [tone]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
