"use client";

import { useEffect, useRef } from "react";

/*
 * Lo que comparten los mundos dentro de las pinturas (Ocaso.tsx y Vigilia.tsx): cargar sus
 * imágenes una sola vez y mover un lienzo a pantalla completa con un reloj que no salta.
 */
export type Art<K extends string> = Record<K, HTMLImageElement>;
/** Dibuja un instante. Devuelve true si hay algo rápido en escena y conviene ir a todos los cuadros. */
export type Frame = (c: CanvasRenderingContext2D, t: number) => boolean;

export const TAU = Math.PI * 2;
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mod = (a: number, n: number) => ((a % n) + n) % n;

/**
 * Reduce una pintura por mitades hasta el tamaño en que se va a ver. Encogerla de un solo golpe
 * en cada cuadro haría que el detalle fino parpadeara.
 */
export function fit(img: HTMLImageElement, width: number): HTMLImageElement | HTMLCanvasElement {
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

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `/arte/${src}.webp`;
  });

/** Carga un juego de pinturas una sola vez; se pide desde el menú para que el mundo ya esté listo al entrar. */
export function artLoader<K extends string>(files: Record<K, string>) {
  let pending: Promise<Art<K>> | null = null;
  return () => {
    pending ??= Promise.all((Object.entries(files) as [K, string][]).map(async ([key, src]) => [key, await load(src)] as const)).then(
      (all) => Object.fromEntries(all) as Art<K>,
      (error) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };
}

/** `art`, `scene` deben ser estables: se leen al montar. `still` es el instante que se ve con movimiento reducido. */
export function Lienzo<K extends string>({ art: warm, scene, still: pause }: { art: () => Promise<Art<K>>; scene: (W: number, H: number, art: Art<K>, dpr: number) => Frame; still: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let draw: Frame | null = null;
    let art: Art<K> | null = null;
    let raf = 0;
    let last = 0;
    let clock = still ? pause : 0;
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
      // En calma bastan 30 cuadros: cuida la batería.
      if (!busy && now - last < 30) return;
      // Si la pestaña estuvo oculta, el tiempo no salta.
      clock += Math.min(0.1, last ? (now - last) / 1000 : 0);
      last = now;
      paint();
    };
    const observer = new ResizeObserver(resize);
    warm().then(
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
  }, [warm, scene, pause]);

  return <canvas ref={ref} aria-hidden className="mundo" />;
}
