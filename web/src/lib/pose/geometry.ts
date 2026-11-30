import type { Landmark } from "./landmarks";

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Convierte un punto normalizado a píxeles. Es necesario antes de medir
 * ángulos: en coordenadas normalizadas X e Y tienen escalas distintas
 * cuando el video no es cuadrado.
 */
export function toPx(p: Landmark, width: number, height: number): Vec2 {
  return { x: p.x * width, y: p.y * height };
}

/** Ángulo ABC en grados (vértice en B), entre 0 y 180. */
export function angleDeg(a: Vec2, b: Vec2, c: Vec2): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const mag = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (mag === 0) return 180;
  const cos = Math.min(1, Math.max(-1, dot / mag));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Inclinación de la recta AB respecto a la horizontal, 0–90 grados. */
export function tiltFromHorizontalDeg(a: Vec2, b: Vec2): number {
  const deg = (Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI;
  return deg;
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Suavizado exponencial para quitar el temblor de los puntos. */
export class Ema {
  private value: number | null = null;
  constructor(private readonly alpha: number) {}
  next(v: number): number {
    this.value = this.value === null ? v : this.alpha * v + (1 - this.alpha) * this.value;
    return this.value;
  }
  reset() {
    this.value = null;
  }
}
