/**
 * Dibujos de una sola línea para el cielo de la landing: olas, caracolas, ondas y las
 * cuatro partes de La Maniobra (flama, agua, montaña, ojo) más el loto del logo.
 * Cada dibujo es una lista de trazos; las medidas van en unidades, 1 ≈ medio dibujo.
 */

export type Line = [number, number][];
type Random = () => number;

const TAU = Math.PI * 2;
const curve = (n: number, f: (s: number) => [number, number]): Line => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const arc = (x: number, y: number, r: number, a0: number, a1: number, n = 36): Line =>
  curve(n, (s) => {
    const a = a0 + (a1 - a0) * s;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

/** Corriente de líneas paralelas que termina enroscada. */
function stream(rnd: Random): Line[] {
  const bend = 0.2 + rnd() * 0.25;
  const phase = rnd() * 2;
  return Array.from({ length: 7 }, (_, j) => {
    const r0 = 0.5 - j * 0.055;
    const y = (x: number) => Math.sin(x * 1.7 + phase) * bend;
    const end = 0.7;
    const line = curve(34, (s) => {
      const x = -1.9 + j * 0.09 * s + (end + 1.9) * s;
      return [x, y(x) - r0 + 0.5 - (1 - s) * j * 0.03];
    });
    const [ex, ey] = line[line.length - 1];
    const turns = 1.35 - j * 0.1;
    return line.concat(
      curve(44, (s) => {
        const r = r0 * (1 - 0.72 * s);
        const a = -Math.PI / 2 + s * turns * TAU;
        return [ex + Math.cos(a) * r, ey + r0 + Math.sin(a) * r];
      }).slice(1),
    );
  });
}

/** Caracola: dos espirales entrelazadas con rizos alrededor. */
function shell(rnd: Random): Line[] {
  const out: Line[] = [0, 1].map((k) =>
    curve(110, (s) => {
      const r = 0.06 + 0.64 * s;
      const a = s * 3.1 * TAU + k * Math.PI;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }),
  );
  const n = 9;
  const tilt = rnd();
  for (let i = 0; i < n; i++) {
    const a = ((i + tilt) / n) * TAU;
    for (const r of [0.26, 0.17, 0.08]) out.push(arc(Math.cos(a) * 0.82, Math.sin(a) * 0.82, r, a - 1.9, a + 1.9, 18));
  }
  return out;
}

/** Ondas alrededor de un vacío. */
function ripple(rnd: Random): Line[] {
  return Array.from({ length: 9 }, (_, i) => {
    const a = rnd() * TAU;
    const r = 0.36 + i * 0.075;
    return curve(60, (s) => {
      const t = a + s * (3.6 + rnd() * 0.001 + (i % 3) * 0.9);
      return [Math.cos(t) * r * 1.12, Math.sin(t) * r * 0.94];
    });
  });
}

/** Escamas de agua, como en los grabados japoneses. */
function scales(): Line[] {
  const out: Line[] = [];
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 5 - (row % 2); i++)
      for (const r of [0.28, 0.19, 0.1]) out.push(arc(-1.12 + (row % 2) * 0.28 + i * 0.56, 0.45 - row * 0.28, r, Math.PI, TAU, 16));
  return out;
}

function flame(): Line[] {
  return [1, 0.74, 0.5, 0.27].map((k) =>
    curve(60, (s) => {
      const a = s * TAU;
      const h = (1 - Math.cos(a)) / 2; // 0 en la base, 1 en la punta
      return [(Math.sin(a) * 0.62 * Math.pow(1 - h, 0.55) * (0.75 + h) + 0.2 * Math.sin(h * 4.2) * h) * k, 0.8 - h * 1.75 * k];
    }),
  );
}

function eye(): Line[] {
  const lid = (up: number, w: number) => curve(36, (s) => [(s * 2 - 1) * w, up * Math.sin(Math.PI * s) * 0.5 * w]);
  const out = [lid(-1, 1), lid(1, 1), lid(-1, 1.18), arc(0, 0, 0.4, 0, TAU), arc(0, 0, 0.3, 0, TAU), arc(0, 0, 0.14, 0, TAU)];
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + ((i + 0.5) / 11) * Math.PI;
    out.push([[Math.cos(a) * 1.05, Math.sin(a) * 0.72], [Math.cos(a) * 1.3, Math.sin(a) * (0.9 + (i % 2) * 0.16)]]);
  }
  return out;
}

function mountain(): Line[] {
  const out: Line[] = [arc(0.42, -0.5, 0.24, 0, TAU), arc(0.42, -0.5, 0.16, 0, TAU)];
  for (const [x, h, w] of [[-0.25, 1.2, 0.95], [0.6, 0.75, 0.7]])
    for (let k = 0; k < 5; k++) {
      const q = 1 - k * 0.2;
      out.push(curve(30, (s) => [x + (s * 2 - 1) * w * q, 0.7 - h * q * Math.pow(1 - Math.abs(s * 2 - 1), 1.35)]));
    }
  return out;
}

function lotus(): Line[] {
  const out: Line[] = [];
  for (let i = -3; i <= 3; i++)
    for (const k of [1, 0.68]) {
      const a = i * 0.42;
      out.push(
        curve(40, (s) => {
          const u = s < 0.5 ? s * 2 : 2 - s * 2;
          const x = (s < 0.5 ? -1 : 1) * Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.24 * k;
          const y = -u * 1.15 * k;
          return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a) + 0.6];
        }),
      );
    }
  return out;
}

/** Las corrientes salen más seguido: son las que tejen el fondo. */
const MOTIFS: readonly ((rnd: Random) => Line[])[] = [stream, shell, stream, flame, ripple, stream, eye, scales, stream, mountain, shell, lotus];

export const drawing = (n: number, rnd: Random = Math.random) => MOTIFS[n % MOTIFS.length](rnd);
