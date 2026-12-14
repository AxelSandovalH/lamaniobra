"use client";

import { useEffect, useRef, type RefObject } from "react";
import { INK, seeded } from "./clouds";

/*
 * Las tres pinturas vivas del menú: capas pintadas (tools/arte) que aquí flotan, giran y brillan.
 * Cada tabla es vertical y se mide en un lienzo de 700 de alto. La mitad de arriba es la pintura;
 * la de abajo queda en calma para el texto.
 */
export type Scene = "ojo" | "paralela" | "pergamino";
const H = 700;
/** Tamaño del collar según el ancho de la tabla, y altura de su ojo. */
const necklaceScale = (w: number) => Math.min(0.42, w / 640);
const eyeAt = (w: number) => 2 + 622 * necklaceScale(w);
/** Altura del sol de la paralela. */
const SUN = 165;
/** Punto por donde se entra a cada pintura, como fracción del alto de una tabla de ancho `w`: el sol o el rubí. */
export const entrance = (scene: DiveScene, w: number) => (scene === "paralela" ? SUN : eyeAt(w)) / H;
/** Las pinturas a las que ya se puede entrar. */
export type DiveScene = Exclude<Scene, "pergamino">;
/** Viaje hacia adentro de una pintura: cuál y cuánto se ha avanzado (0 a 1). */
export interface Dive {
  scene: Scene | null;
  k: number;
}
const TAU = Math.PI * 2;
const FILES: Record<Scene, string[]> = {
  ojo: ["fondo-ojo", "collar"],
  paralela: ["fondo-paralela", "paralela-atras", "paralela-barra", "paralela-frente"],
  pergamino: ["fondo-pergamino", "pergamino-rollo", "pergamino-vela"],
};

const SEA = ["#1f8b84", "#14326f", "#45197a", "#1a6570", "#79122c", "#1f4583", "#371063", "#14326f"];
const FOAM = ["#bfe3dc", "#8fcac6"];
export const VIOLET = ["#5a1fa0", "#3c1277", "#7a35c4", "#2a0b56", "#4a1a8a", "#9250dc", "#331066"];

// ---------- Nubes y olas ----------

const SPRITE = 168;
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(key: string, paint: (c: CanvasRenderingContext2D, r: number) => void) {
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = Object.assign(document.createElement("canvas"), { width: SPRITE, height: SPRITE });
    const c = canvas.getContext("2d")!;
    c.translate(SPRITE / 2, SPRITE / 2);
    paint(c, SPRITE / 2 - 3);
    sprites.set(key, canvas);
  }
  return canvas;
}
/** El color no gira: la luz siempre viene de arriba. */
export const disc = (fill: string) =>
  sprite(fill, (c, r) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, "rgba(255,255,255,0.22)");
    g.addColorStop(0.4, "rgba(255,255,255,0)");
    g.addColorStop(1, "rgba(5,0,20,0.46)");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = r * 0.05;
    c.stroke();
  });
/** La línea de tinta sí gira: remolino o escamas anidadas. */
export const ink = (swirl: boolean) =>
  sprite(swirl ? "remolino" : "escamas", (c, r) => {
    c.strokeStyle = INK;
    c.lineCap = "round";
    if (!swirl) {
      for (let k = 1; k < 7; k++) {
        c.lineWidth = r * (0.044 - k * 0.003);
        c.beginPath();
        c.arc(0, r * k * 0.135, r * (1 - k * 0.135), 0, TAU);
        c.stroke();
      }
      return;
    }
    for (const [from, to, shift, w] of [[0, 0.95, 0, 0.066], [0.03, 0.68, Math.PI, 0.036]]) {
      for (let i = Math.floor(from * 160); i < to * 160; i++) {
        const at = (k: number) => {
          const a = k * 3.1 * TAU + shift;
          const q = r * (1 - k) ** 0.8;
          return [Math.cos(a) * q, Math.sin(a) * q] as const;
        };
        c.lineWidth = r * w * (0.5 + 0.9 * Math.sin(Math.PI * Math.min(1, (i / 160) * 1.3)));
        c.beginPath();
        c.moveTo(...at(i / 160));
        c.lineTo(...at((i + 1) / 160));
        c.stroke();
      }
    }
  });

export interface Puff {
  x: number;
  y: number;
  r: number;
  color: string;
  swirl: boolean;
  /** Sentido y velocidad del giro. */
  spin: number;
  phase: number;
}
export function puff(rnd: () => number, x: number, y: number, r: number, colors: string[], swirls: number): Puff {
  return { x, y, r, color: colors[Math.floor(rnd() * colors.length)], swirl: rnd() < swirls, spin: (rnd() < 0.5 ? -1 : 1) * (0.22 + rnd() * 0.3), phase: rnd() * TAU };
}
/** Dibuja las nubes meciéndose: una ola recorre la tabla de lado a lado. */
export function drawPuffs(c: CanvasRenderingContext2D, puffs: Puff[], t: number, lift: number) {
  for (const p of puffs) {
    const wave = t * 1.05 - p.x * 0.0085 + p.phase * 0.18;
    const x = p.x + Math.cos(wave) * lift * 0.7;
    const y = p.y + Math.sin(wave) * lift;
    c.drawImage(disc(p.color), x - p.r, y - p.r, p.r * 2, p.r * 2);
    c.save();
    c.translate(x, y);
    // Las escamas se balancean; los remolinos dan la vuelta entera.
    c.rotate(p.swirl ? t * p.spin * 1.5 + p.phase : Math.sin(t * 0.7 + p.phase) * 0.42);
    c.drawImage(ink(p.swirl), -p.r, -p.r, p.r * 2, p.r * 2);
    c.restore();
  }
}

// ---------- Luz ----------

export function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, power: number) {
  if (power <= 0.003) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${power})`);
  g.addColorStop(0.35, `rgba(${rgb},${power * 0.42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
/** Estrella de destello, de puntas finas. */
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, color: string, points = 4) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU + turn;
    const q = i % 2 ? r * 0.07 : i % 4 ? r * 0.62 : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.fill();
}
/** Pulso suave: 0 casi siempre y sube a 1 una vez por ciclo. */
const pulse = (t: number, every: number, width: number, at = 0) => {
  const k = (((t - at) % every) + every) % every;
  return k < width ? Math.sin((k / width) * Math.PI) ** 2 : 0;
};

// ---------- Escenas ----------

type Images = HTMLImageElement[];
/** `dive` va de 0 a 1 al entrar a la pintura. */
type Draw = (c: CanvasRenderingContext2D, t: number, dive: number) => void;

/** Los fondos miden 460 × 700, con el objeto centrado. */
function backdrop(c: CanvasRenderingContext2D, img: HTMLImageElement, w: number) {
  const k = Math.max(1, w / 460);
  c.drawImage(img, w / 2 - 230 * k, 0, 460 * k, H * k);
}

/** Al entrar, lo cercano crece más rápido que el punto de entrada y se aparta de él. */
function closer(c: CanvasRenderingContext2D, x: number, y: number, k: number, paint: () => void) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.translate(-x, -y);
  paint();
  c.restore();
}

/** Entrenamiento: la paralela flota bajo el sol; sus dos tapas se hunden en el mar. */
function parallette(w: number, [back, rear, bar, front]: Images): Draw {
  const s = Math.min(0.43, w / 775);
  const ox = w / 2;
  const oy = 258;
  const X = (x: number) => ox + (x - 425) * s;
  const Y = (y: number) => oy + (y - 345) * s;
  // Línea donde cada tapa entra al agua, en x de pantalla.
  const line = (x0: number, y0: number, x1: number, y1: number) => (x: number) => Y(y0) + (Y(y1) - Y(y0)) * Math.min(1.1, Math.max(-0.1, (x - X(x0)) / (X(x1) - X(x0))));
  const rearLine = line(371, 345, 770, 435);
  const frontLine = line(80, 512, 520, 628);
  const rnd = seeded(5);
  const layers: [Puff[], Puff[], Puff[]] = [[], [], []];
  const horizon = oy - 14;
  for (let y = horizon; y < H + 40; y += 14) {
    const r0 = 15 + (y - horizon) * 0.062;
    for (let x = -r0 + rnd() * r0; x < w + r0; x += r0 * 1.2) {
      const p = puff(rnd, x, y + (rnd() - 0.5) * 7, r0 * (0.8 + rnd() * 0.42), SEA, 0.55);
      const top = p.y - p.r * 0.72;
      const inRear = x > X(340) && x < X(800);
      const inFront = x > X(50) && x < X(550);
      layers[inFront && top > frontLine(x) ? 2 : inRear && top > rearLine(x) ? 1 : inFront || inRear ? 0 : 2].push(p);
    }
  }
  // Espuma donde la madera rompe el agua.
  for (let i = 0; i < 17; i++) {
    const a = X(66 + i * 29);
    layers[2].push(puff(rnd, a, frontLine(a) + (24 + rnd() * 10) * s, (15 + rnd() * 12) * s, FOAM, 0.5));
    if (i < 14) {
      const b = X(362 + i * 31);
      layers[1].push(puff(rnd, b, rearLine(b) + (20 + rnd() * 8) * s, (12 + rnd() * 10) * s, FOAM, 0.5));
    }
  }
  return (c, t, dive) => {
    backdrop(c, back, w);
    const near = (depth: number, paint: () => void) => closer(c, ox, SUN, 1 + dive * depth, paint);
    const float = (img: HTMLImageElement) => {
      c.save();
      c.translate(ox, oy + Math.sin(t * 0.95) * 5);
      c.rotate(Math.sin(t * 0.7 + 1) * 0.024);
      c.drawImage(img, -425 * s, -345 * s, 900 * s, 680 * s);
      c.restore();
    };
    near(0.25, () => drawPuffs(c, layers[0], t, 5));
    near(0.6, () => {
      float(rear);
      drawPuffs(c, layers[1], t, 5);
    });
    near(0.85, () => float(bar));
    near(1.1, () => {
      float(front);
      drawPuffs(c, layers[2], t, 5.5);
    });
  };
}

/** Análisis: el collar cuelga entre nubes moradas y el rubí se enciende por momentos. */
function necklace(w: number, [back, collar]: Images): Draw {
  const s = necklaceScale(w);
  const ox = w / 2;
  const top = 2;
  const eye = eyeAt(w);
  const rnd = seeded(9);
  const behind: Puff[] = [];
  const ahead: Puff[] = [];
  // Nubes que suben por los lados, detrás del medallón, y un banco que lo acuna por delante.
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const k = i / 16;
    behind.push(puff(rnd, ox + side * (w * 0.5 - 8 + rnd() * 22), 120 + k * 260, 26 + rnd() * 22, VIOLET, 0.6));
  }
  const bank = eye + 205 * s;
  for (let row = 0; row < 9; row++) {
    const r0 = 24 + row * 3.4;
    for (let x = -r0 * rnd(); x < w + r0; x += r0 * 1.18) {
      const side = Math.abs(x - ox) / (w / 2);
      const y = bank + 34 - side ** 1.6 * 78 + row * 31 + (rnd() - 0.5) * 12;
      ahead.push(puff(rnd, x, y, r0 * (0.78 + rnd() * 0.45), VIOLET, 0.5));
    }
  }
  const glints: [number, number, number][] = [[-196, -118, 0.4], [150, -168, 2.1], [228, 60, 3.4], [-120, 178, 4.6], [-300, -420, 1.3], [300, -390, 5.2]];
  return (c, t, dive) => {
    const near = (depth: number, paint: () => void) => closer(c, ox, eye, 1 + dive * depth, paint);
    // Un latido doble y luego calma; al entrar, el rubí se enciende y ya no se apaga.
    const beat = Math.min(1, pulse(t, 5.2, 0.9, 1) + 0.75 * pulse(t, 5.2, 1.5, 1.75) + dive * 1.6);
    backdrop(c, back, w);
    near(0.25, () => drawPuffs(c, behind, t * 0.75, 5));
    c.globalCompositeOperation = "lighter";
    glow(c, ox, eye, 230, "255,196,90", 0.22 + 0.1 * Math.sin(t * 0.9) + 0.14 * beat);
    c.globalCompositeOperation = "source-over";
    c.save();
    c.translate(ox, eye);
    c.scale(1 + dive * 0.55, 1 + dive * 0.55);
    c.translate(0, top - eye);
    // Deja de mecerse mientras se entra, para que el ojo quede al centro.
    c.rotate(Math.sin(t * 0.75) * 0.026 * Math.max(0, 1 - dive * 2.5));
    c.drawImage(collar, -550 * s, 0, 1100 * s, 900 * s);
    c.globalCompositeOperation = "lighter";
    const y = 622 * s;
    glow(c, 0, y, 78 * s, "255,40,70", 0.2 + 0.75 * beat);
    glow(c, 0, y, 340 * s, "255,30,70", 0.1 + 0.5 * beat);
    if (beat > 0.02) {
      star(c, 0, y, 330 * s * beat, t * 0.12, `rgba(255,150,150,${0.6 * beat})`, 8);
      star(c, -18 * s, y - 22 * s, 120 * s * beat, 0.4, `rgba(255,240,230,${0.95 * beat})`);
    }
    for (const [gx, gy, at] of glints) {
      const k = pulse(t, 6.1, 0.8, at);
      if (k > 0.02) star(c, gx * s, y + gy * s, 60 * s * k, at + t * 0.5, `rgba(255,246,205,${k})`);
    }
    c.restore();
    near(1.1, () => drawPuffs(c, ahead, t * 0.75, 5));
    c.globalCompositeOperation = "lighter";
    glow(c, ox, eye, 290, "255,40,90", 0.2 * beat);
    c.globalCompositeOperation = "source-over";
  };
}

/** Los signos que escapan del pergamino: llama, agua, montaña, ojo y espiral. */
const SIGNS = [
  "M0 16 C-16 8 -12 -6 -3 -20 C0 -8 14 -6 11 6 C10 13 5 16 0 16 M0 10 C-5 6 -3 0 1 -5",
  "M-20 -6 C-12 -16 -8 4 0 -6 S12 4 20 -6 M-20 6 C-12 -4 -8 16 0 6 S12 16 20 6",
  "M-20 14 L-5 -14 L3 0 L8 -7 L20 14 Z M-10 -4 L-5 1 L0 -5",
  "M-20 0 C-10 -14 10 -14 20 0 C10 14 -10 14 -20 0 M5 0 A5 5 0 1 1 -5 0 A5 5 0 1 1 5 0 M0 -16 V-22 M-11 -14 L-14 -19 M11 -14 L14 -19",
  "M0 0 C3 -4 8 0 5 5 C0 11 -10 6 -9 -3 C-7 -14 8 -16 14 -5 C19 6 10 18 -2 17",
];

/** Información: el pergamino sellado, en diagonal, a la luz de una vela. */
function scroll(w: number, [back, art, candle]: Images): Draw {
  const s = Math.min(0.41, w / 800);
  const ox = w / 2;
  const oy = 276;
  const TILT = -0.16;
  const v = 0.36;
  const [fx, fy] = [ox, 88];
  const signs = SIGNS.map((d) => new Path2D(d));
  const flame = (c: CanvasRenderingContext2D, t: number, k: number, fill: string, line: boolean) => {
    const lean = (Math.sin(t * 2.3) * 5 + Math.sin(t * 5.1) * 3) * k;
    const tall = (92 + Math.sin(t * 7.3) * 7 + Math.sin(t * 3.1) * 6) * k;
    const wide = 22 * k;
    c.beginPath();
    c.moveTo(0, 6 * k);
    c.bezierCurveTo(-wide * 1.5, 0, -wide * 1.25, -tall * 0.42, -wide * 0.3 + lean * 0.4, -tall * 0.62);
    c.quadraticCurveTo(lean * 0.2, -tall * 0.82, lean * 1.5, -tall);
    c.quadraticCurveTo(wide * 0.7 + lean, -tall * 0.72, wide * 0.95 + lean * 0.4, -tall * 0.42);
    c.bezierCurveTo(wide * 1.5, -tall * 0.14, wide * 1.1, 4 * k, 0, 6 * k);
    c.fillStyle = fill;
    c.fill();
    if (line) {
      c.strokeStyle = INK;
      c.lineWidth = 3.6;
      c.stroke();
    }
  };
  return (c, t) => {
    const flicker = 0.82 + 0.1 * Math.sin(t * 8.7) + 0.08 * Math.sin(t * 13.1 + 1) + 0.06 * Math.sin(t * 3.3);
    const breath = 0.5 + 0.5 * Math.sin(t * 0.9);
    backdrop(c, back, w);
    c.globalCompositeOperation = "lighter";
    glow(c, fx, fy - 14, 240, "255,150,60", 0.34 * flicker);
    c.globalCompositeOperation = "source-over";
    // La mecha está en (150, 70) de un dibujo de 340 × 400.
    c.drawImage(candle, fx - 150 * v, fy - 70 * v, 340 * v, 400 * v);
    c.save();
    c.translate(ox, oy);
    c.rotate(TILT);
    c.drawImage(art, -450 * s, -352 * s, 900 * s, 700 * s);
    c.globalCompositeOperation = "lighter";
    // La luz que se cuela entre los dos rollos.
    c.rotate((-12 * Math.PI) / 180);
    c.scale(1, 0.22);
    glow(c, 0, 0, 340 * s, "255,200,90", 0.25 + 0.45 * breath);
    c.restore();
    c.globalCompositeOperation = "lighter";
    glow(c, fx, fy - 14, 72, "255,210,120", 0.6 * flicker);
    c.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const k = (t / 8.5 + i / 7) % 1;
      const lap = Math.floor(t / 8.5 + i / 7);
      const along = ((i * 0.37 + lap * 0.23) % 1) * 2 - 1;
      const a = Math.sin(Math.PI * k) ** 1.3;
      c.save();
      c.translate(ox + along * 235 * s + Math.sin(t * 0.8 + i * 2) * 7, oy - along * 88 * s - k * 150);
      c.rotate(Math.sin(t * 0.5 + i) * 0.22);
      c.scale(0.5 + k * 0.4, 0.5 + k * 0.4);
      const sign = signs[(i + lap) % signs.length];
      c.strokeStyle = `rgba(255,150,50,${0.35 * a})`;
      c.lineWidth = 8;
      c.stroke(sign);
      c.strokeStyle = `rgba(255,226,140,${0.95 * a})`;
      c.lineWidth = 2.6;
      c.stroke(sign);
      c.restore();
    }
    c.globalCompositeOperation = "source-over";
    c.save();
    c.translate(fx, fy - 2);
    c.scale(v * 1.15, v * 1.15);
    flame(c, t, 1, "#e8541f", true);
    flame(c, t + 0.07, 0.74, "#ffae2e", false);
    flame(c, t + 0.14, 0.44, "#fff3bd", false);
    c.restore();
  };
}

const SCENES = { ojo: necklace, paralela: parallette, pergamino: scroll };

const load = (name: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `/arte/menu/${name}.webp`;
  });

export function Estampa({ scene, dive }: { scene: Scene; dive: RefObject<Dive> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let images: Images | null = null;
    let draw: Draw | null = null;
    let raf = 0;
    let last = 0;
    let gone = false;
    let sharp = false;

    const paint = (now: number) => {
      if (!draw) return;
      const k = canvas.height / H;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      draw(ctx, still ? 1.55 : now / 1000, dive.current.scene === scene ? dive.current.k : 0);
    };
    const resize = () => {
      // offsetWidth no incluye el giro 3D de la hoja.
      const [w, h] = [canvas.offsetWidth, canvas.offsetHeight];
      if (!images || !w || !h) return;
      const plain = Math.min(3, window.devicePixelRatio || 1);
      // Al acercarse se pinta con más detalle, sin pasar del tamaño de los dibujos originales.
      const dpr = sharp ? Math.max(plain, 1500 / h) : plain;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw = SCENES[scene]((H * w) / h, images);
      paint(performance.now());
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const target = dive.current.scene;
      // Mientras se entra a una pintura, las demás descansan.
      if (target && target !== scene) return;
      if (target && !sharp) {
        sharp = true;
        resize();
      }
      // 30 cuadros bastan para un vaivén lento y cuidan la batería.
      if (!target && now - last < 30) return;
      last = now;
      paint(now);
    };
    const observer = new ResizeObserver(resize);
    Promise.all(FILES[scene].map(load)).then(
      (all) => {
        if (gone) return;
        images = all;
        observer.observe(canvas);
        resize();
        canvas.style.opacity = "1";
        if (!still) raf = requestAnimationFrame(frame);
      },
      () => {},
    );
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [scene, dive]);

  return <canvas ref={ref} aria-hidden className="pintura" style={{ opacity: 0 }} />;
}
