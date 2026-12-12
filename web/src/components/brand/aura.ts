/**
 * Las 7 luces del fondo, una por chakra, de la raíz (rojo, abajo) a la corona (violeta, arriba).
 * Es una función pura del tiempo: el fondo, la moneda y la gema la consultan por separado
 * y siempre ven la misma luz en el mismo lugar.
 */

export interface AuraLight {
  /** Posición en pantalla, de -1 a 1 (la y crece hacia arriba). */
  x: number;
  y: number;
  /** Profundidad respecto a la moneda: 1 enfrente, -1 detrás. */
  z: number;
  /** 0 apagada, 1 plena. */
  power: number;
  /** Avance de la luz dentro de su aparición: 0 llega, 1 se va (más de 1: apagada). */
  age: number;
  /** Cuántas vueltas ha dado el ciclo: cambia en cada aparición. */
  lap: number;
}

/** Colores en sRGB (0..1). */
export const CHAKRAS: readonly (readonly [number, number, number])[] = [
  [0.88, 0.1, 0.14], // rojo
  [0.95, 0.43, 0.1], // naranja
  [0.95, 0.78, 0.14], // amarillo
  [0.16, 0.68, 0.34], // verde
  [0.3, 0.72, 0.95], // azul cielo
  [0.11, 0.22, 0.75], // azul oscuro
  [0.54, 0.18, 0.86], // violeta
];

/** Ambientes del fondo: los chakras de la landing, o solo tinto y morado para el login. */
export type Tone = "chakras" | "vino";
type Rgb = readonly [number, number, number];
export const TONES: Record<Tone, {
  /** Color de cada una de las 7 luces. */
  lights: readonly Rgb[];
  /** Las dos nubes que siempre cruzan al fondo. */
  drift: readonly [Rgb, Rgb];
  /** Oscuridad de base, de la esquina superior izquierda a la inferior derecha. */
  dark: readonly [Rgb, Rgb];
}> = {
  chakras: {
    lights: CHAKRAS,
    drift: [[0.88, 0.82, 0.68], [0.24, 0.31, 0.37]],
    dark: [[0.072, 0.071, 0.074], [0.072, 0.071, 0.074]],
  },
  vino: {
    lights: [[0.66, 0.03, 0.1], [0.44, 0.1, 0.68], [0.74, 0.07, 0.17], [0.34, 0.08, 0.6], [0.58, 0.03, 0.2], [0.56, 0.18, 0.82], [0.46, 0.06, 0.34]],
    drift: [[0.46, 0.08, 0.2], [0.27, 0.1, 0.44]],
    dark: [[0.084, 0.014, 0.14], [0.16, 0.004, 0.022]],
  },
};

/** Segundos que tarda la luz en recorrer los 7 colores. */
const CYCLE = 35;
/** Fracción del ciclo que cada luz está encendida: siempre hay 2 o 3 a la vez. */
const SPAN = 0.38;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Reloj compartido, en segundos. */
export const auraTime = () => performance.now() / 1000;

export function auraLights(t: number): AuraLight[] {
  return CHAKRAS.map((_, i) => {
    const turn = t / CYCLE - i / 7 + 1.3;
    const lap = Math.floor(turn);
    const p = (turn - lap) / SPAN;
    const power = p < 1 ? Math.sin(Math.PI * p) ** 2 : 0;
    const seed = i * 13 + lap * 7;
    return {
      // Alternan de lado para que los colores vecinos no se enturbien entre sí.
      x: (i % 2 ? 1 : -1) * (0.25 + 0.6 * hash(seed)) + 0.12 * Math.sin(t * 0.17 + i),
      y: -0.85 + (i * 1.7) / 6 + 0.1 * Math.sin(t * 0.13 + i * 2),
      z: hash(seed + 3) < 0.5 ? -1 : 1,
      power,
      age: p,
      lap,
    };
  });
}

/** Color que resulta de mezclar las luces encendidas, para teñir los textos. */
export function auraTint(lights: AuraLight[], tone: Tone = "chakras"): string {
  const sum = [0, 0, 0];
  let total = 0.001;
  lights.forEach((l, i) => {
    total += l.power;
    TONES[tone].lights[i].forEach((c, k) => (sum[k] += c * l.power));
  });
  return `rgb(${sum.map((c) => Math.round((c / total) * 255)).join(" ")})`;
}
