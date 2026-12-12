"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { seeded } from "./clouds";

const PINKS = ["#ee94b9", "#ffcadb", "#cc5c93", "#f7dfe6"];

/** Nubes que cruzan: dibujo, altura (% de la pantalla), ancho (rem), duración y arranque (s). */
const CLOUDS: [number, number, number, number, number][] = [
  [1, 24, 17, 190, -62],
  [2, 15, 11, 150, -118],
  [3, 31, 8, 120, -20],
  [2, 35, 13, 170, -150],
  [3, 10, 7, 135, -88],
];

/**
 * El paisaje del menú, por capas para que se acomode a cualquier pantalla sin cortar la luna:
 * cielo, luna con el volcán nevado, nubes que pasan, pinos, suelo y los árboles de enfrente.
 */
export function Grove() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rnd = seeded(17);
    const petals = Array.from({ length: 30 }, () => ({ x: rnd(), y: rnd(), size: 3 + rnd() * 4.2, fall: 0.022 + rnd() * 0.03, turn: rnd() * 6.3, color: PINKS[Math.floor(rnd() * PINKS.length)] }));
    const petal = new Path2D("M0 -1 C0.75 -0.75 0.8 0.35 0.16 1 L0 0.72 L-0.16 1 C-0.8 0.35 -0.75 -0.75 0 -1 Z");
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.offsetWidth * dpr);
      canvas.height = Math.round(canvas.offsetHeight * dpr);
    };
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 30) return;
      last = now;
      const t = now / 1000;
      const { width: w, height: h } = canvas;
      const k = w / (canvas.offsetWidth || 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        const y = (p.y + t * p.fall) % 1.08;
        // Caen en vaivén y los lleva una brisa.
        const x = (((p.x + t * 0.008 + Math.sin(t * 0.7 + p.turn) * 0.022) % 1.1) + 1.1) % 1.1;
        ctx.setTransform(1, 0, 0, 1, (x - 0.05) * w, (y - 0.04) * h);
        ctx.rotate(p.turn + t * 0.8);
        ctx.scale(p.size * k * (0.35 + 0.65 * Math.abs(Math.cos(t * 1.3 + p.turn))), p.size * k);
        ctx.fillStyle = p.color;
        ctx.fill(petal);
        ctx.strokeStyle = "rgba(74,16,52,0.75)";
        ctx.lineWidth = 0.2;
        ctx.stroke(petal);
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);

  const layer = (name: string, className: string, style?: CSSProperties) => (
    // eslint-disable-next-line @next/next/no-img-element -- capas decorativas ya optimizadas
    <img key={`${className}${style?.top ?? ""}`} src={`/arte/menu/${name}.webp`} alt="" draggable={false} className={className} style={style} />
  );
  return (
    <div aria-hidden className="paisaje">
      {layer("cielo", "cielo")}
      <span className="halo" />
      {layer("cumbre", "cumbre")}
      {CLOUDS.map(([n, top, width, time, delay]) => layer(`nube-${n}`, "nube", { top: `${top}%`, width: `min(${width}rem, ${width * 2.1}vw)`, animationDuration: `${time}s`, animationDelay: `${delay}s` }))}
      {layer("pinos", "pinos")}
      {layer("suelo", "suelo")}
      {layer("arboles-izquierda", "arboles izquierda")}
      {layer("arboles-derecha", "arboles derecha")}
      <canvas ref={ref} />
    </div>
  );
}
