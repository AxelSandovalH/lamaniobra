"use client";

import { useEffect, useRef } from "react";
import { seeded } from "./clouds";
import { disc, glow, ink, star } from "./Estampa";

/*
 * El mundo dentro de la pintura: mar morado al ocaso, la paralela a la deriva y el dragón que
 * salta del agua. Todo sale de un solo reloj, así dragón, ola y paralela nunca se estorban:
 *   1. El dragón sale por la derecha y arquea por encima de la paralela, que ya llegó a la izquierda.
 *   2. Al clavarse por la izquierda levanta una ola que regresa la paralela al fondo.
 *   3. Pasan 30 segundos, la corriente la trae de vuelta, y el dragón sale otra vez.
 */
const PASS = 9.5;
const CYCLE = PASS + 30;
const FIRST = 3.2;
const TAU = Math.PI * 2;
/** Medidas de las pinturas del dragón en tools/arte/ocaso.py; `axis` es la altura del espinazo. */
const BODY = { w: 2900, h: 520, axis: 270 };
const HEAD = { w: 800, h: 620 };
const LEG = { w: 440, h: 480 };

const FAR = ["#8a4fc0", "#9d5cc6", "#7440b4", "#b06cc2", "#6a34a6"];
const MID = ["#5a1fa0", "#7a35c4", "#4a1a8a", "#6a2ab2", "#3c1277", "#8a4ad0"];
const NEAR = ["#2a0b56", "#3c1277", "#331066", "#4a1a8a", "#25094a", "#5a1fa0"];
const GLINT = ["#d7709f", "#b8559f", "#ee939a"];
const FOAM = ["#eadcff", "#cdb2f4", "#b78ce6"];

const FILES = {
  sky: "ocaso/cielo",
  sun: "ocaso/sol",
  body: "ocaso/dragon-cuerpo",
  head: "ocaso/dragon-cabeza",
  leg: "ocaso/dragon-pata",
  rear: "menu/paralela-atras",
  bar: "menu/paralela-barra",
  front: "menu/paralela-frente",
};
type Art = Record<keyof typeof FILES, HTMLImageElement>;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const bell = (x: number) => Math.exp(-x * x);
const mod = (a: number, n: number) => ((a % n) + n) % n;

interface Puff {
  x: number;
  y: number;
  r: number;
  /** 0 en el horizonte, 1 en la orilla de abajo. */
  depth: number;
  color: string;
  swirl: boolean;
  spin: number;
  phase: number;
}

/**
 * Reduce una pintura por mitades hasta el tamaño en que se va a ver. Encogerla de un solo golpe
 * en cada cuadro haría que las escamas parpadearan.
 */
function fit(img: HTMLImageElement, width: number): HTMLImageElement | HTMLCanvasElement {
  let out: HTMLImageElement | HTMLCanvasElement = img;
  let [w, h] = [img.naturalWidth, img.naturalHeight];
  while (w / 2 >= width) {
    const half = Object.assign(document.createElement("canvas"), { width: Math.round(w / 2), height: Math.round(h / 2) });
    half.getContext("2d")!.drawImage(out, 0, 0, half.width, half.height);
    out = half;
    [w, h] = [half.width, half.height];
  }
  return out;
}

/** Todo se calcula en píxeles de pantalla para una medida fija; al cambiar la ventana se arma otra. */
function scene(W: number, H: number, art: Art, dpr: number) {
  const tall = H > W;
  const horizon = H * (tall ? 0.79 : H < 520 ? 0.76 : 0.75);
  const S = H - horizon;
  const rnd = seeded(23);
  const sunR = Math.min(W * 0.21, H * 0.15);
  const sunX = W * 0.5;

  // ---------- Mar ----------
  const small = Math.max(8, S * 0.068);
  const big = Math.max(19, S * 0.18);
  const rows: Puff[][] = [];
  for (let y = horizon + 2; y < H + S * 0.5; ) {
    const depth = clamp((y - horizon) / S);
    const r0 = mix(small, big, depth);
    const row: Puff[] = [];
    for (let x = -r0 * 2 * rnd(); x < W + r0 * 2; x += r0 * 1.3) {
      const lit = Math.abs(x - sunX) < sunR * (0.55 + depth * 0.5) && rnd() < 0.62 * (1 - depth * 0.95);
      const colors = lit ? GLINT : rnd() < 1 - depth * 2.4 ? FAR : rnd() < 1.5 - depth * 1.5 ? MID : NEAR;
      row.push({
        x: x + (rnd() - 0.5) * r0 * 0.3,
        y: y + (rnd() - 0.5) * r0 * 0.4,
        r: r0 * (0.84 + rnd() * 0.36),
        depth,
        color: colors[Math.floor(rnd() * colors.length)],
        swirl: rnd() < 0.45,
        spin: (rnd() < 0.5 ? -1 : 1) * (0.22 + rnd() * 0.3),
        phase: rnd() * TAU,
      });
    }
    rows.push(row);
    y += r0 * 0.68;
  }
  const foam = Array.from({ length: 26 }, (_, i) => ({ x: rnd() * 2 - 1, y: rnd(), r: 0.55 + rnd() * 0.6, color: FOAM[i % 3], phase: rnd() * TAU }));

  // ---------- Vuelo del dragón ----------
  // Largo y delgado: el cuerpo mide casi 15 veces su grueso.
  const length = Math.min(W * 0.84, H * 0.82);
  const size = length / BODY.w;
  const skin = fit(art.body, length * dpr * 1.1);
  const face = fit(art.head, HEAD.w * size * dpr * 1.1);
  const paw = fit(art.leg, LEG.w * size * dpr * 1.1);
  const reach = Math.min(W * 0.38, length * 0.72);
  const centre = W * 0.485;
  const water = horizon + S * 0.26;
  const rise = Math.min(reach * 0.72, H * (tall ? 0.112 : 0.135)) + S * 0.26;
  // Arco del salto, medido por su largo para que avance parejo.
  const N = 400;
  const SPAN = 3.4;
  const track = Array.from({ length: N + 1 }, (_, i) => {
    const u = (i / N) * 2 * SPAN - SPAN;
    return { x: centre - u * reach, y: water - rise * (1 - u * u), s: 0, u };
  });
  for (let i = 1; i <= N; i++) track[i].s = track[i - 1].s + Math.hypot(track[i].x - track[i - 1].x, track[i].y - track[i - 1].y);
  const along = (u: number) => track.reduce((a, p) => (p.u <= u ? p : a)).s;
  const head = 520 * size;
  const from = along(-1) - head * 0.3;
  const dive = along(1);
  const to = dive + length + head;
  const ENTER = ((dive - from) / (to - from)) * PASS;
  const at = (s: number) => {
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (track[m].s <= s) lo = m;
      else hi = m;
    }
    const [a, b] = [track[lo], track[hi]];
    const k = (s - a.s) / (b.s - a.s || 1);
    const [dx, dy] = [(b.x - a.x) / (b.s - a.s || 1), (b.y - a.y) / (b.s - a.s || 1)];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx, dy };
  };

  const gear = Math.min(W * 0.4, H * 0.3) / 900;

  return (c: CanvasRenderingContext2D, t: number) => {
    const base = () => c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const beat = mod(t - FIRST, CYCLE);
    const flying = t >= FIRST && beat < PASS;
    /** Segundos desde el último clavado. */
    const since = mod(beat - ENTER, CYCLE);

    // ---------- Olas ----------
    const early = since > CYCLE - 1.2 ? since - CYCLE : since;
    const surge = { x: W * (-0.15 + ((early + 1.2) / 6) * 1.4), power: smooth((early + 1.2) / 1.2) * (1 - smooth((early - 4) / 1.6)) };
    const lap = mod(t + 5, 12.5) / 8;
    const roll = { x: W * (1.2 - lap * 1.45), power: Math.sin(Math.PI * clamp(lap)) * 0.5 * (1 - surge.power) };
    const width = Math.max(58, Math.min(W * 0.17, S * 0.9));
    const lift = (x: number, depth: number) =>
      (0.22 + depth) *
      (S * 0.035 * Math.sin(t * 1.15 - x * 0.013 + depth * 4) +
        S * 0.02 * Math.sin(t * 0.8 + x * 0.027 + depth * 9) +
        S * 0.36 * (surge.power * bell((x - surge.x - depth * width * 0.5) / width) + roll.power * bell((x - roll.x + depth * width * 0.5) / width)));

    const puff = (p: { x: number; y: number; r: number; color: string; phase: number }, swirl: boolean, turn: number, x = p.x, y = p.y, r = p.r) => {
      c.setTransform(dpr, 0, 0, dpr, x * dpr, y * dpr);
      c.drawImage(disc(p.color), -r, -r, r * 2, r * 2);
      const [cos, sin] = [Math.cos(turn) * dpr, Math.sin(turn) * dpr];
      c.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
      c.drawImage(ink(swirl), -r, -r, r * 2, r * 2);
    };
    /** Espuma alrededor de un punto. */
    const froth = (x: number, y: number, w: number, r: number, count: number, shift = 0, slope = 0) => {
      for (let i = 0; i < count; i++) {
        const f = foam[(i + shift) % foam.length];
        const k = count > 1 ? (i / (count - 1)) * 2 - 1 : 0;
        puff(f, i % 3 === 0, Math.sin(t * 1.3 + f.phase) * 0.5, x + k * w, y + k * w * slope + Math.sin(t * 1.9 + f.phase) * r * 0.25, r * f.r);
      }
    };

    // ---------- Paralela ----------
    // Va con la corriente hacia la izquierda y al frente; la ola del clavado la devuelve.
    const PUSH = 1;
    const RIDE = 3;
    const g = since < PUSH ? 1 : since < PUSH + RIDE ? 1 - smooth((since - PUSH) / RIDE) : Math.min(1, (since - PUSH - RIDE) / (CYCLE - PUSH - RIDE - 3));
    const px = mix(W * 0.73, W * 0.36, g) + Math.sin(t * 0.5) * W * 0.008;
    const pDepth = mix(0.2, 0.6, g);
    const ps = gear * mix(0.74, 1.04, g);
    const pRise = lift(px, pDepth);
    const tilt = (lift(px - 24, pDepth) - lift(px + 24, pDepth)) / 48;
    // (425, 345) es el centro del dibujo; la tapa de enfrente se hunde a los 570 y la de atrás a los 390.
    const py = horizon + S * pDepth - 225 * ps - pRise;
    const board = (img: HTMLImageElement) => {
      base();
      c.translate(px, py + Math.sin(t * 1.1) * 2);
      c.rotate(clamp(Math.abs(tilt)) * Math.sign(tilt) * 0.55 + Math.sin(t * 0.8 + 1) * 0.028);
      c.drawImage(img, -425 * ps, -345 * ps, 900 * ps, 680 * ps);
    };

    // ---------- Dragón ----------
    const lead = mix(from, to, beat / PASS);
    const spine = (b: number) => {
      const p = at(Math.max(0, Math.min(track[N].s, lead - b)));
      const sway = length * 0.034 * Math.sin((b / length) * TAU * 2.2 - t * 2.8) * (0.3 + (0.7 * b) / length);
      return { x: p.x - p.dy * sway, y: p.y + p.dx * sway };
    };
    const dragon = () => {
      const steps = 120;
      const points = Array.from({ length: steps + 2 }, (_, i) => spine((i / steps) * length));
      const pose = (i: number) => {
        const [a, b] = [points[i], points[i + 1]];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return { x: a.x, y: a.y, cos: (b.x - a.x) / d, sin: (b.y - a.y) / d, d };
      };
      const stand = (p: { x: number; y: number; cos: number; sin: number }) => c.setTransform(p.cos * dpr, p.sin * dpr, -p.sin * dpr, p.cos * dpr, p.x * dpr, p.y * dpr);
      const leg = (k: number, swing: number, far: boolean) => {
        stand(pose(Math.round(k * steps)));
        c.translate(far ? -46 * size : 0, (far ? 26 : 34) * size);
        c.rotate(0.25 + Math.sin(t * 2.6 + swing) * 0.24);
        const z = size * (far ? 0.86 : 0.98);
        if (far) c.filter = "brightness(0.6)";
        c.drawImage(paw, -240 * z, -70 * z, LEG.w * z, LEG.h * z);
        c.filter = "none";
      };
      leg(0.24, 1.5, true);
      leg(0.64, 4, true);
      const cut = skin.width / steps;
      for (let i = steps - 1; i >= 0; i--) {
        const p = pose(i);
        stand(p);
        c.drawImage(skin, i * cut, 0, Math.min(cut * 1.04, skin.width - i * cut), skin.height, 0, -BODY.axis * size, p.d + 0.8, BODY.h * size);
      }
      leg(0.2, 0, false);
      leg(0.6, 2.4, false);
      stand(pose(0));
      c.rotate(Math.sin(t * 2.2) * 0.05);
      c.scale(size, size);
      c.drawImage(face, -548, -340, HEAD.w, HEAD.h);
      // Bigotes largos que flotan con el viento.
      c.lineCap = "round";
      for (const [x, y, side] of [[-428, -86, -1], [-404, -62, 1]]) {
        c.beginPath();
        c.moveTo(x, y);
        for (let i = 1; i <= 16; i++) {
          const k = i / 16;
          c.lineTo(x - 70 * Math.sin(k * 2.4) + k * k * 420, y + side * 120 * Math.sin(k * 2.2) + Math.sin(k * 7 - t * 4 + side) * 34 * k);
        }
        c.strokeStyle = "#120a10";
        c.lineWidth = 13;
        c.stroke();
        c.strokeStyle = "#dca63a";
        c.lineWidth = 6.5;
        c.stroke();
      }
    };
    /** Salpicadura: gotas que suben y caen mientras el cuerpo cruza el agua. */
    const splash = (x: number, power: number) => {
      if (power < 0.02) return;
      const y = water - lift(x, 0.26);
      const r = Math.max(10, 100 * size);
      base();
      for (let i = 0; i < 26; i++) {
        const f = foam[i];
        const k = mod(t * 1.15 + i * 0.137, 1);
        const d = r * 0.46 * f.r * (1 - k * 0.65) * power;
        c.drawImage(disc(f.color), x + f.x * (0.5 + k) * r * 3.4 - d, y - (k * 4.6 - k * k * 4.9) * r * 2.1 * (0.6 + f.y * 0.9) - d, d * 2, d * 2);
      }
      froth(x, y - r * 0.1, r * 2.2, r * 0.8 * power, 9, 3);
      froth(x, y + r * 0.45, r * 2.9, r * 1.05 * power, 11, 8);
    };
    const crossing = (a: number, b: number) => (flying ? smooth((beat - a) / 0.35) * (1 - smooth((beat - b) / 0.7)) : 0);

    // ---------- De atrás hacia adelante ----------
    base();
    c.drawImage(art.sky, 0, 0, W, horizon + 30);
    const sunY = horizon - sunR * 0.5;
    c.globalCompositeOperation = "lighter";
    glow(c, sunX, sunY, sunR * 3.1, "255,130,110", 0.42 + 0.04 * Math.sin(t * 0.7));
    c.globalCompositeOperation = "source-over";
    c.drawImage(art.sun, sunX - sunR * 1.5, sunY - sunR * 1.5, sunR * 3, sunR * 3);

    const marks: [number, () => void][] = [
      [py + 45 * ps + pRise, () => board(art.rear)],
      [
        horizon + S * pDepth,
        () => {
          froth(px + 138 * ps, py + 58 * ps, 205 * ps, 33 * ps, 10, 0, 0.2);
          board(art.bar);
          board(art.front);
        },
      ],
      [horizon + S * (pDepth + 0.04), () => froth(px - 125 * ps, py + 232 * ps, 235 * ps, 42 * ps, 12, 5, 0.24)],
      [water, () => flying && dragon()],
      [
        water + S * 0.09,
        () => {
          splash(centre + reach * 0.98, crossing(0.1, PASS * ((along(-1) - from + length + head * 0.3) / (to - from))));
          splash(centre - reach * 0.98, crossing(ENTER - 0.1, PASS - 0.5));
        },
      ],
    ];
    marks.sort((a, b) => a[0] - b[0]);
    let next = 0;
    let crest = false;
    for (const row of rows) {
      const { y, depth } = row[0];
      while (next < marks.length && marks[next][0] <= y) marks[next++][1]();
      for (const p of row) {
        const up = p.y - lift(p.x, p.depth);
        if (up - p.r > H) continue;
        const wave = t * 1.05 - p.x * 0.0085 + p.phase * 0.18;
        puff(p, p.swirl, p.swirl ? t * p.spin * 1.5 + p.phase : Math.sin(t * 0.7 + p.phase) * 0.42, p.x + Math.cos(wave) * p.r * 0.14, up);
      }
      // La cresta blanca de las olas grandes.
      if (!crest && depth > 0.42) {
        crest = true;
        for (const [w, side] of [[surge, 1], [roll, -1]] as const) {
          if (w.power < 0.05) continue;
          for (let i = 0; i < 13; i++) {
            const f = foam[i + 6];
            const x = w.x + side * depth * width * 0.5 + (i / 12 - 0.5) * width * 1.9;
            puff(f, i % 2 === 0, side * t * 1.6 + f.phase, x, y - lift(x, depth) - big * (0.95 - Math.abs(i / 6 - 1) * 0.4), big * 0.56 * f.r * w.power * (1 - Math.abs(i / 6 - 1) * 0.55));
          }
        }
      }
    }
    while (next < marks.length) marks[next++][1]();

    // ---------- Luz ----------
    base();
    c.globalCompositeOperation = "lighter";
    c.save();
    c.translate(sunX, horizon);
    c.scale(1, 0.5);
    glow(c, 0, 0, sunR * 2.3, "255,110,120", 0.34);
    c.restore();
    for (let i = 0; i < 7; i++) {
      const k = Math.sin(Math.PI * mod(t * 0.28 + i * 0.37, 1)) ** 6;
      const f = foam[i];
      if (k > 0.05) star(c, sunX + f.x * sunR * 1.2, horizon + S * (0.06 + f.y * 0.4), sunR * 0.13 * k, t * 0.2, `rgba(255,214,200,${k * 0.85})`);
    }
    c.globalCompositeOperation = "source-over";
    const shade = c.createLinearGradient(0, horizon + S * 0.25, 0, H);
    shade.addColorStop(0, "rgba(20,4,48,0)");
    shade.addColorStop(1, "rgba(20,4,48,0.62)");
    c.fillStyle = shade;
    c.fillRect(0, horizon, W, S);
    return flying || surge.power > 0.02;
  };
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `/arte/${src}.webp`;
  });
let pending: Promise<Art> | null = null;
/** Se pide desde el menú, para que el mar ya esté listo al entrar a la pintura. */
export function warmOcaso() {
  pending ??= Promise.all(Object.entries(FILES).map(async ([key, src]) => [key, await load(src)])).then(
    (all) => Object.fromEntries(all) as Art,
    (error) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

export function Ocaso() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let draw: ReturnType<typeof scene> | null = null;
    let art: Art | null = null;
    let raf = 0;
    let last = 0;
    // Con movimiento reducido se ve una sola estampa: el dragón a medio salto.
    let clock = still ? FIRST + PASS * 0.5 : 0;
    let busy = false;
    let gone = false;

    const paint = () => {
      if (draw) busy = draw(ctx, clock);
    };
    const resize = () => {
      const [w, h] = [canvas.offsetWidth, canvas.offsetHeight];
      if (!art || !w || !h) return;
      // En pantallas grandes no hace falta el doble de puntos: son pinceladas.
      const dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, Math.sqrt(2.1e6 / (w * h))));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw = scene(w, h, art, dpr);
      paint();
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // Sin dragón bastan 30 cuadros: cuida la batería.
      if (!busy && now - last < 30) return;
      // Si la pestaña estuvo oculta, el tiempo no salta.
      clock += Math.min(0.1, last ? (now - last) / 1000 : 0);
      last = now;
      paint();
    };
    const observer = new ResizeObserver(resize);
    warmOcaso().then(
      (all) => {
        if (gone) return;
        art = all;
        observer.observe(canvas);
        resize();
        if (!still) raf = requestAnimationFrame(frame);
      },
      () => {},
    );
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="ocaso" />;
}
