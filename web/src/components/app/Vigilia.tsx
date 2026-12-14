"use client";

import { seeded } from "./clouds";
import { drawPuffs, glow, puff, star, VIOLET, type Puff } from "./Estampa";
import { artLoader, clamp, fit, Lienzo, mix, mod, smooth, TAU, type Art } from "./Lienzo";

/*
 * El mundo dentro de la pintura de Análisis: el amuleto, como una deidad que todo lo ve, en lo
 * alto de una noche de tinta roja, y una escalera de energía que sube hacia él desde las nubes.
 * La escalera no termina: al elegir se suben escalones y el ojo queda más cerca.
 */
const FILES = {
  night: "vigilia/noche",
  halo: "vigilia/halo",
  amulet: "vigilia/amuleto",
  ruby: "vigilia/rubi",
  moon: "vigilia/luna",
  stepA: "vigilia/escalon-1",
  stepB: "vigilia/escalon-2",
};
/** Medidas en tools/arte: el amuleto (centrado en su ojo), el rubí y la losa dentro de su imagen. */
const AMULET = { w: 660, h: 556, lidW: 157, lidH: 79, ruby: 180 };
const SLAB = { w: 1120, h: 320, slab: 1000, front: 132 };
/** Qué tan rápido se encoge la escalera con la distancia: menor = más picada. */
const DEPTH = 3.2;
const STEPS = 9;

// Lo que el menú le pide a la escena. Solo hay una a la vez.
let goal = 0;
let climbed = 0;
let target: { x: number; y: number } | null = null;
/** Sube (o baja) hasta ese escalón. `jump` llega sin animar. */
export function climbTo(step: number, jump = false) {
  goal = step;
  if (jump) climbed = step;
}
/** El ojo mira a ese punto de la pantalla; con null vuelve a vigilar por su cuenta. */
export function lookAt(point: { x: number; y: number } | null) {
  target = point;
}

function scene(W: number, H: number, art: Art<keyof typeof FILES>, dpr: number) {
  const tall = H > W;
  const low = !tall && H < 520;
  const rnd = seeded(31);

  // ---------- Medidas ----------
  const eyeW = tall ? Math.min(W * 0.6, H * 0.3) : H * (low ? 0.43 : 0.36);
  const eyeX = W / 2;
  const eyeY = (low ? 48 : tall ? 114 : 116) + (eyeW * AMULET.h) / AMULET.w / 2;
  const unit = eyeW / AMULET.w;
  const nearY = H * (low ? 0.85 : 0.82);
  const nearW = tall ? W * 0.68 : Math.min(W * 0.34, H * 0.6);
  /** Grueso de las losas: en pantallas bajas se adelgazan para que entre una y otra se vea la noche. */
  const thick = tall ? 1 : low ? 0.6 : 0.66;
  const moonR = Math.min(W * 0.115, H * (low ? 0.12 : 0.085));
  const [moonX, moonY] = tall ? [W * 0.86, eyeY - eyeW * 0.22] : [W * (low ? 0.73 : 0.71), H * (low ? 0.25 : 0.17)];

  const pictures = {
    halo: fit(art.halo, eyeW * 1.75 * dpr),
    amulet: fit(art.amulet, eyeW * 1.15 * dpr),
    ruby: fit(art.ruby, AMULET.ruby * unit * 1.15 * dpr),
    moon: fit(art.moon, moonR * 2 * dpr),
  };
  // Cada losa en tres tamaños, para que las del fondo no parpadeen.
  const slabs = [art.stepA, art.stepB].map((img) => [1.4, 0.7, 0.35].map((k) => fit(img, ((nearW * SLAB.w) / SLAB.slab) * k * dpr)));

  const lid = new Path2D();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * 2;
    const x = a <= 1 ? mix(-1, 1, a) : mix(1, -1, a - 1);
    const y = Math.max(0, 1 - Math.abs(x) ** 2.1) ** 1.12 * AMULET.lidH * (a <= 1 ? -1 : 1);
    lid.lineTo(x * AMULET.lidW, y);
  }
  lid.closePath();

  // ---------- Cosas sueltas ----------
  const stars = Array.from({ length: tall ? 20 : 30 }, (_, i) => ({ x: rnd() * W, y: 30 + rnd() * H * (tall ? 0.42 : 0.6), r: (i % 4 ? 4 : 10) + rnd() * 5, phase: rnd() * 9, pace: 0.5 + rnd() })).filter(
    (s) => Math.hypot(s.x - eyeX, s.y - eyeY) > eyeW * 0.66 && Math.hypot(s.x - moonX, s.y - moonY) > moonR * 1.4,
  );
  const motes = Array.from({ length: 90 }, () => ({ x: (rnd() + rnd() + rnd()) / 3, y: rnd(), r: 0.7 + rnd() ** 4 * 2.6, pace: 0.02 + rnd() * 0.05, phase: rnd() * TAU }));
  const currents = Array.from({ length: 9 }, (_, i) => ({ y: (i + rnd()) / 9, long: 0.5 + rnd() * 0.6, pace: 0.05 + rnd() * 0.07, at: rnd() * 2, bend: 0.02 + rnd() * 0.04, w: 1.4 + rnd() * 2.6, phase: rnd() * TAU, ahead: i % 3 === 0 }));

  // Banco de nubes: se abre al centro, donde nace la escalera, y sube por los lados.
  const bank: Puff[] = [];
  const size = Math.max(0.72, Math.min(1.5, Math.min(W, H) / 430));
  for (let row = 0; row < 9; row++) {
    const r0 = (19 + row * 3.6) * size;
    for (let x = -r0 * rnd(); x < W + r0; x += r0 * 1.16) {
      const side = Math.abs(x - W / 2) / (W / 2);
      const y = H * 0.9 - side ** 2.4 * H * (low ? 0.14 : 0.17) + row * 19 * size + (rnd() - 0.5) * 9;
      if (y - r0 < H) bank.push(puff(rnd, x, y, r0 * (0.8 + rnd() * 0.42), VIOLET, 0.5));
    }
  }

  let before = -1;
  const gaze = { x: 0, y: 0 };

  return (c: CanvasRenderingContext2D, t: number) => {
    const dt = before < 0 ? 0 : Math.min(0.1, t - before);
    before = t;
    const gap = goal - climbed;
    climbed = Math.abs(gap) < 0.002 ? goal : climbed + gap * (1 - Math.exp(-dt * 3.6));
    const moving = clamp(Math.abs(gap));

    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // ---------- Noche ----------
    const cover = Math.max(W, H);
    c.drawImage(art.night, (W - cover) / 2, tall ? 0 : (H - cover) * 0.55, cover, cover);
    for (const s of stars) {
      const k = 0.55 + 0.45 * Math.sin(t * s.pace + s.phase);
      star(c, s.x, s.y, s.r * (0.75 + 0.25 * k), 0, `rgba(20,4,10,${0.6 * k})`);
      star(c, s.x, s.y, s.r * (0.62 + 0.25 * k), 0, `rgba(255,232,196,${0.35 + 0.6 * k})`);
    }

    // ---------- El ojo ----------
    const beat = Math.max(Math.sin(t * 1.15) ** 8, moving);
    const zoom = 1 + climbed * 0.022;
    const floatY = eyeY + Math.sin(t * 0.8) * 3;
    c.globalCompositeOperation = "lighter";
    glow(c, eyeX, floatY, eyeW * 1.15, "255,120,50", 0.3 + 0.12 * beat);
    c.globalCompositeOperation = "source-over";
    c.drawImage(pictures.moon, moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);
    c.save();
    c.translate(eyeX, floatY);
    c.scale(zoom, zoom);
    c.save();
    c.rotate(t * 0.035);
    const ring = eyeW * 0.74 * (1 + 0.012 * Math.sin(t * 1.3));
    c.drawImage(pictures.halo, -ring, -ring, ring * 2, ring * 2);
    c.restore();
    c.scale(unit, unit);
    c.drawImage(pictures.amulet, -AMULET.w / 2, -AMULET.h / 2, AMULET.w, AMULET.h);
    // Vigila de un lado a otro, con pausas; si alguien se acerca a una opción, la mira.
    const beatOf = Math.floor(t / 2.7);
    const roam = { x: Math.sin(beatOf * 2.4) * 0.8, y: beatOf % 3 ? 0.9 : 0.1 };
    const aim = target ? { x: (target.x - eyeX) / (W * 0.4), y: (target.y - eyeY) / (H * 0.4) } : roam;
    const pull = 1 - Math.exp(-dt * 9);
    gaze.x += (Math.max(-1, Math.min(1, aim.x)) - gaze.x) * pull;
    gaze.y += (Math.max(-1, Math.min(1, aim.y)) - gaze.y) * pull;
    c.save();
    c.clip(lid);
    const [gx, gy] = [gaze.x * 50, gaze.y * 13];
    c.drawImage(pictures.ruby, gx - AMULET.ruby / 2, gy - AMULET.ruby / 2, AMULET.ruby, AMULET.ruby);
    const shade = c.createLinearGradient(0, -AMULET.lidH, 0, AMULET.lidH * 0.4);
    shade.addColorStop(0, "rgba(50,14,0,0.62)");
    shade.addColorStop(1, "rgba(50,14,0,0)");
    c.fillStyle = shade;
    c.fillRect(-AMULET.lidW, -AMULET.lidH, AMULET.lidW * 2, AMULET.lidH * 2);
    c.restore();
    c.strokeStyle = "#140c12";
    c.lineWidth = 5;
    c.stroke(lid);
    c.globalCompositeOperation = "lighter";
    glow(c, gx, gy, 96, "255,40,70", 0.22 + 0.6 * beat);
    glow(c, gx, gy, 330, "255,30,60", 0.12 + 0.38 * beat);
    if (beat > 0.02) star(c, gx, gy, 250 * beat, t * 0.15, `rgba(255,170,160,${0.6 * beat})`, 8);
    c.restore();

    // La pregunta va arriba: ahí los rayos se pierden en la noche.
    const veil = c.createLinearGradient(0, 0, 0, eyeY - eyeW * 0.36);
    veil.addColorStop(0, "rgba(23,5,15,0.95)");
    veil.addColorStop(0.6, "rgba(23,5,15,0.82)");
    veil.addColorStop(1, "rgba(23,5,15,0)");
    c.fillStyle = veil;
    c.fillRect(0, 0, W, eyeY);

    // ---------- Corrientes y polvo de energía ----------
    const top = eyeY + eyeW * 0.42;
    const span = H * 0.9 - top;
    c.lineCap = "round";
    const flow = (ahead: boolean) => {
      c.globalCompositeOperation = "lighter";
      for (const f of currents) {
        if (f.ahead !== ahead) continue;
        const head = mod(f.at - t * f.pace * (1 + moving * 3), 1 + f.long + 0.3) - f.long - 0.15;
        const y0 = top + span * f.y;
        const at = (k: number) => [(head + k * f.long) * W, y0 + H * f.bend * Math.sin(k * 3.4 + f.phase + t * 0.35) + H * 0.012 * Math.sin(k * 11 + t)] as const;
        const broad = f.w * size * (0.6 + f.y * 0.8);
        for (const [color, w] of [["54,120,255", 4.2], ["120,236,255", 1]] as const) {
          for (let i = 0; i < 20; i++) {
            const k = (i + 0.5) / 20;
            const body = Math.sin(Math.PI * k) ** 0.8;
            c.strokeStyle = `rgba(${color},${(w > 2 ? 0.16 : 0.75) * body})`;
            c.lineWidth = broad * w * body;
            c.beginPath();
            c.moveTo(...at(i / 20));
            c.lineTo(...at((i + 1) / 20));
            c.stroke();
          }
        }
      }
      c.globalCompositeOperation = "source-over";
    };
    c.globalCompositeOperation = "lighter";
    glow(c, eyeX, mix(top, nearY, 0.62), Math.max(W, H) * 0.42, "40,90,255", 0.34);
    c.globalCompositeOperation = "source-over";
    flow(false);

    // ---------- Escalera ----------
    const first = Math.ceil(climbed - 0.9);
    for (let n = first + STEPS + 1; n >= first; n--) {
      const z = n - climbed;
      const s = DEPTH / (DEPTH + z);
      // Al llegar se encienden uno por uno, del más cercano al más lejano.
      const lit = smooth((t - 0.35 - z * 0.14) / 0.55) * smooth((STEPS - z) / 1.6);
      if (lit <= 0.01) continue;
      const w = nearW * s;
      const x = eyeX + Math.sin(t * 0.6 + n * 1.7) * 2.2 * s;
      const y = eyeY + (nearY - eyeY) * s + (1 - lit) * 24 + Math.sin(t * 0.9 + n * 1.1) * 3 * s;
      if (y - w * 0.1 > H) continue;
      const k = w / SLAB.slab;
      const picture = slabs[mod(n, 2)][s > 0.7 ? 0 : s > 0.35 ? 1 : 2];
      const draw = () => c.drawImage(picture, x - (SLAB.w / 2) * k, y - SLAB.front * k * thick, SLAB.w * k, SLAB.h * k * thick);
      c.globalCompositeOperation = "lighter";
      c.save();
      c.translate(x, y + w * 0.1);
      c.scale(1, 0.36);
      glow(c, 0, 0, w * 0.78, "30,190,235", 0.42 * lit);
      c.restore();
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = lit;
      draw();
      // Una onda de luz recorre la escalera hacia el ojo.
      const wave = Math.max(0, Math.sin(t * 1.5 - z * 0.75)) ** 6 * 0.42 + moving * 0.3;
      if (wave > 0.02) {
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = wave * lit;
        draw();
        c.globalCompositeOperation = "source-over";
      }
      c.globalAlpha = 1;
    }
    flow(true);
    c.globalCompositeOperation = "lighter";
    for (const m of motes) {
      const k = mod(m.y - t * m.pace, 1);
      const spread = mix(0.5, 1.25, k);
      const x = eyeX + (m.x - 0.5) * W * 1.5 * spread + Math.sin(t * 0.7 + m.phase) * 6;
      const a = Math.sin(Math.PI * k) * (0.55 + 0.45 * Math.sin(t * 2.3 + m.phase));
      const r = m.r * size * (0.6 + k * 0.6);
      c.fillStyle = `rgba(130,232,255,${a * 0.9})`;
      c.beginPath();
      c.arc(x, top + span * k, r, 0, TAU);
      c.fill();
    }
    c.globalCompositeOperation = "source-over";

    // ---------- Nubes ----------
    drawPuffs(c, bank, t * 0.75, 4.5);
    c.globalCompositeOperation = "lighter";
    c.save();
    c.translate(eyeX, H * 0.9);
    c.scale(1, 0.3);
    glow(c, 0, 0, nearW * 1.05, "40,170,255", 0.42);
    c.restore();
    c.globalCompositeOperation = "source-over";
    const dusk = c.createLinearGradient(0, H * 0.86, 0, H);
    dusk.addColorStop(0, "rgba(14,2,30,0)");
    dusk.addColorStop(1, "rgba(14,2,30,0.6)");
    c.fillStyle = dusk;
    c.fillRect(0, H * 0.86, W, H * 0.14);
    return moving > 0.01 || t < 2.4;
  };
}

export const warmVigilia = artLoader(FILES);

export const Vigilia = () => <Lienzo art={warmVigilia} scene={scene} still={4} />;
