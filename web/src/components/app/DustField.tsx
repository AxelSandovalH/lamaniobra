"use client";

import { useEffect, useRef } from "react";

/** Turquesa, dorado del logo, violeta y rojo. */
const COLORS = ["72,209,192", "236,194,104", "168,96,240", "240,66,66"];

interface Mote {
  x: number;
  y: number;
  r: number;
  age: number;
  life: number;
  color: number;
}
/** Una estela: una cabeza invisible que va soltando polvo a su paso. */
interface Wisp {
  x: number;
  y: number;
  angle: number;
  speed: number;
  age: number;
  life: number;
  color: number;
  drop: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Polvo suspendido: motas que aparecen y se apagan, y de vez en cuando una estela que cruza. */
export function DustField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Cada color se dibuja una vez como mota suave y luego se estampa.
    const sprites = COLORS.map((c) => {
      const s = document.createElement("canvas");
      s.width = s.height = 48;
      const g = s.getContext("2d")!;
      const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      grad.addColorStop(0, `rgba(${c},1)`);
      grad.addColorStop(0.16, `rgba(${c},0.75)`);
      grad.addColorStop(0.4, `rgba(${c},0.16)`);
      grad.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 48, 48);
      return s;
    });

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const pick = () => Math.floor(Math.random() * COLORS.length);
    const mote = (first = false): Mote => {
      const life = rnd(4, 10);
      return {
        x: rnd(0, w),
        y: rnd(0, h),
        r: Math.random() < 0.12 ? rnd(5, 9) : rnd(1.8, 4.2),
        life,
        age: first ? rnd(0, life) : -rnd(0, 4),
        color: pick(),
      };
    };
    const motes = Array.from({ length: Math.round(Math.min(90, 26 + (w * h) / 14000)) }, () => mote(true));
    let trail: Mote[] = [];
    let wisps: Wisp[] = [];
    let nextWisp = 1.5;

    const flow = (x: number, y: number, t: number) =>
      Math.sin(x * 0.0042 + t * 0.11) * 1.7 + Math.cos(y * 0.0051 - t * 0.09) * 1.7;

    const paint = (m: Mote, strength: number) => {
      if (m.age <= 0) return;
      const a = Math.sin((Math.PI * m.age) / m.life);
      ctx.globalAlpha = Math.max(0, a * strength);
      const d = m.r * 2;
      ctx.drawImage(sprites[m.color], m.x - d, m.y - d, d * 2, d * 2);
    };

    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      const t = now / 1000;
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.age += dt;
        const a = flow(m.x, m.y, t);
        m.x += Math.cos(a) * 7 * dt;
        m.y += (Math.sin(a) * 7 + 2.5) * dt;
        if (m.age >= m.life) motes[i] = mote();
        paint(m, 0.8);
      }

      nextWisp -= dt;
      if (nextWisp <= 0 && wisps.length < 3) {
        const left = Math.random() < 0.5;
        wisps.push({
          x: left ? rnd(-20, w * 0.3) : rnd(w * 0.7, w + 20),
          y: rnd(h * 0.1, h * 0.9),
          angle: left ? rnd(-0.5, 0.5) : Math.PI + rnd(-0.5, 0.5),
          speed: rnd(55, 100),
          age: 0,
          life: rnd(4, 7),
          color: pick(),
          drop: 0,
        });
        nextWisp = rnd(3, 7);
      }
      for (const s of wisps) {
        s.age += dt;
        s.angle += flow(s.x, s.y, t) * 0.32 * dt;
        s.x += Math.cos(s.angle) * s.speed * dt;
        s.y += Math.sin(s.angle) * s.speed * dt;
        s.drop += dt * 70 * Math.sin((Math.PI * s.age) / s.life);
        while (s.drop > 1) {
          s.drop--;
          const spread = (Math.random() + Math.random() - 1) * 13;
          trail.push({
            x: s.x - Math.sin(s.angle) * spread,
            y: s.y + Math.cos(s.angle) * spread,
            r: rnd(0.9, 2.9),
            age: 0.01,
            life: rnd(1.4, 4),
            color: Math.random() < 0.9 ? s.color : pick(),
          });
        }
      }
      wisps = wisps.filter((s) => s.age < s.life);
      for (const m of trail) {
        m.age += dt;
        const a = flow(m.x, m.y, t);
        m.x += Math.cos(a) * 6 * dt;
        m.y += (Math.sin(a) * 6 + 4) * dt;
        paint(m, 0.7);
      }
      trail = trail.filter((m) => m.age < m.life);

      ctx.globalAlpha = 1;
      if (!reduceMotion) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
