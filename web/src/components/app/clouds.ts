/** Piezas de las nubes grabadas, compartidas por el cielo y el mar de nubes. */
export const INK = "#0c0c11";
const TAU = Math.PI * 2;

/** Azar repetible: la misma semilla da siempre la misma nube. */
export function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Disco de color con su grabado: espiral (voluta) o círculos anidados (escama). */
export function puffSprite(fill: string, volute: boolean, size = 256) {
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
