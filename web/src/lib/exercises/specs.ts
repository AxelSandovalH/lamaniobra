import { LM } from "../pose/landmarks";
import type { Body } from "./body";
import type { Check, RepSpec } from "./rep-analyzer";

/**
 * Criterios de los ejercicios básicos. Como en las lagartijas, son el "criterio del
 * instructor": ajústalos con él después de probar con alumnos reales.
 * Los pesos de cada ejercicio suman 100.
 */

const deg = (v: number) => `${Math.round(v)}°`;

const tempo = (weight: number, good = 1000, bad = 500): Check => ({
  key: "tempo",
  weight,
  metric: "duracion",
  good,
  bad,
  fault: () => "Muy rápido, controla el movimiento",
});

/** Separación de tobillos (en largos de pierna) que distingue zancada de sentadilla. */
const SPLIT_STANCE = 0.4;

/** Medidas de piernas comunes a sentadilla y zancada. */
function legs(b: Body) {
  if (!b.sees("shoulder", "hip", "knee", "ankle")) {
    return { reject: "Colócate de lado: que se vean hombro, cadera, rodilla y tobillo" };
  }
  if (b.above("hip", "ankle") < 0.2 || b.torsoTilt < 30 || b.above("shoulder", "hip") < 0) {
    return { reject: "Ponte de pie" };
  }
  const near = b.angle("hip", "knee", "ankle");
  const both = b.seesFar("hip", "knee", "ankle");
  const far = both ? b.angleFar("hip", "knee", "ankle") : near;
  const [h, k, a] = [b.at("hip"), b.at("knee"), b.at("ankle")];
  const leg = Math.hypot(h.x - k.x, h.y - k.y) + Math.hypot(k.x - a.x, k.y - a.y);
  const split = both ? Math.abs(a.x - b.atFar("ankle").x) / Math.max(1e-6, leg) : 0;
  return { near, far, split, lean: 90 - b.torsoTilt, ankle: a };
}

export const SQUAT: RepSpec = {
  id: "squat",
  name: "Sentadillas",
  cycle: { rest: 155, start: 145, count: 120 },
  shallow: "Baja más: esa no cuenta",
  segments: [
    ["shoulder", "hip"],
    ["hip", "knee"],
    ["knee", "ankle"],
  ],
  measure(b) {
    const l = legs(b);
    if ("reject" in l) return { reject: l.reject! };
    return {
      signal: l.near,
      metrics: { torso: l.lean, separacion: l.split, rodillaLejana: l.far },
      angles: { rodilla: l.near, torso: l.lean },
      anchor: l.ankle,
    };
  },
  // Las dos rodillas doblan y los pies no se separan: descarta caminar y zancadas.
  accept: (m) => m.separacion < SPLIT_STANCE && m.rodillaLejana < 140,
  checks: [
    { key: "profundidad", weight: 45, metric: "profundidad", good: 95, bad: 120, fault: (v) => `Poca profundidad (rodilla a ${deg(v)})` },
    { key: "torso", weight: 30, metric: "torso", agg: "max", good: 45, bad: 65, fault: (v) => `Torso muy inclinado (${deg(v)})`, cue: "Levanta el pecho" },
    { key: "extension", weight: 15, metric: "extension", good: 165, bad: 150, fault: () => "No extiende completo arriba" },
    tempo(10),
  ],
};

/** Sentadilla sumo profunda: pies abiertos (de perfil se enciman), cadera por debajo de la rodilla. */
export const SUMO_SQUAT: RepSpec = {
  ...SQUAT,
  id: "sumo-squat",
  name: "Sentadilla sumo profunda",
  cycle: { rest: 155, start: 145, count: 110 },
  shallow: "Baja más: cadera debajo de la rodilla",
  checks: [
    { key: "profundidad", weight: 50, metric: "profundidad", good: 80, bad: 105, fault: (v) => `Poca profundidad (rodilla a ${deg(v)})` },
    { key: "torso", weight: 25, metric: "torso", agg: "max", good: 35, bad: 55, fault: (v) => `Torso muy inclinado (${deg(v)})`, cue: "Pecho arriba, torso vertical" },
    { key: "extension", weight: 15, metric: "extension", good: 165, bad: 150, fault: () => "No extiende completo arriba" },
    tempo(10),
  ],
};

export const LUNGE: RepSpec = {
  id: "lunge",
  name: "Zancadas",
  cycle: { rest: 150, start: 140, count: 115 },
  shallow: "Baja más la rodilla de atrás",
  segments: SQUAT.segments,
  measure(b) {
    const l = legs(b);
    if ("reject" in l) return { reject: l.reject! };
    return {
      signal: Math.min(l.near, l.far),
      metrics: { torso: l.lean, separacion: l.split, otraRodilla: Math.max(l.near, l.far) },
      angles: { rodilla: Math.min(l.near, l.far), torso: l.lean },
    };
  },
  // Pies separados y ambas rodillas dobladas: al caminar la pierna de apoyo va casi recta.
  accept: (m) => m.separacion >= SPLIT_STANCE && m.otraRodilla < 135,
  checks: [
    { key: "profundidad", weight: 45, metric: "profundidad", good: 98, bad: 115, fault: (v) => `Poca profundidad (rodilla a ${deg(v)})` },
    { key: "torso", weight: 35, metric: "torso", agg: "max", good: 20, bad: 40, fault: (v) => `Torso inclinado (${deg(v)})`, cue: "Mantén el torso vertical" },
    { key: "extension", weight: 10, metric: "extension", good: 160, bad: 145, fault: () => "No extiende completo arriba" },
    tempo(10),
  ],
};

export const PULLUP: RepSpec = {
  id: "pullup",
  name: "Dominadas",
  cycle: { rest: 145, start: 135, count: 100 },
  shallow: "Sube más: esa no cuenta",
  segments: [
    ["shoulder", "elbow"],
    ["elbow", "wrist"],
    ["shoulder", "hip"],
  ],
  measure(b) {
    if (!b.sees("shoulder", "elbow", "wrist", "hip")) return { reject: "Que se vean manos, brazos y cadera" };
    // Arriba del todo las manos pueden quedar a la altura del hombro.
    if (b.above("wrist", "shoulder") < -0.1 || b.torsoTilt < 45 || b.above("shoulder", "hip") < 0) {
      return { reject: "Cuélgate de la barra" };
    }
    const near = b.angle("shoulder", "elbow", "wrist");
    const elbow = b.seesFar("shoulder", "elbow", "wrist") ? (near + b.angleFar("shoulder", "elbow", "wrist")) / 2 : near;
    const metrics: Record<string, number> = { balanceo: 90 - b.torsoTilt };
    const nose = b.point(LM.NOSE);
    if (nose) metrics.barbilla = (b.at("wrist").y - nose.y) / b.torso;
    return { signal: elbow, metrics, angles: { codo: elbow, balanceo: metrics.balanceo }, anchor: b.at("wrist") };
  },
  checks: [
    { key: "altura", weight: 25, metric: "profundidad", good: 70, bad: 100, fault: (v) => `No sube completo (codo a ${deg(v)})` },
    { key: "barbilla", weight: 25, metric: "barbilla", agg: "max", good: 0, bad: -0.3, fault: () => "La barbilla no pasa la barra" },
    { key: "balanceo", weight: 25, metric: "balanceo", agg: "max", good: 20, bad: 40, fault: (v) => `Balanceo del cuerpo (${deg(v)})`, cue: "Sin balanceo: aprieta abdomen" },
    { key: "extension", weight: 15, metric: "extension", good: 160, bad: 140, fault: () => "No extiende completo abajo" },
    tempo(10),
  ],
};

export const DIP: RepSpec = {
  id: "dip",
  name: "Fondos",
  cycle: { rest: 150, start: 140, count: 115 },
  shallow: "Baja más: esa no cuenta",
  segments: [
    ["shoulder", "elbow"],
    ["elbow", "wrist"],
    ["shoulder", "hip"],
  ],
  measure(b) {
    if (!b.sees("shoulder", "elbow", "wrist", "hip")) return { reject: "Colócate de lado: que se vean brazo y cadera" };
    if (b.torsoTilt < 55 || b.above("shoulder", "hip") < 0) return { reject: "Apóyate con el torso vertical" };
    // Apoyo: la mano queda debajo del codo todo el tiempo.
    if (b.above("elbow", "wrist") < 0.15) return { reject: "Apoya las manos en las barras o la banca" };
    const elbow = b.angle("shoulder", "elbow", "wrist");
    return {
      signal: elbow,
      metrics: { torso: 90 - b.torsoTilt },
      angles: { codo: elbow, torso: 90 - b.torsoTilt },
      anchor: b.at("wrist"),
    };
  },
  checks: [
    { key: "profundidad", weight: 50, metric: "profundidad", good: 92, bad: 115, fault: (v) => `Poca profundidad (codo a ${deg(v)})` },
    { key: "torso", weight: 20, metric: "torso", agg: "max", good: 25, bad: 35, fault: (v) => `Torso muy inclinado (${deg(v)})`, cue: "Torso más vertical" },
    { key: "extension", weight: 20, metric: "extension", good: 165, bad: 148, fault: () => "No extiende completo arriba" },
    tempo(10),
  ],
};

/** Fondos con isometría abajo en la última repetición: la repetición puede durar más. */
export const DIP_HOLD: RepSpec = { ...DIP, maxRepMs: 30_000 };

/**
 * Lagartija pike: manos y pies en el piso, cadera arriba formando un triángulo.
 * Baja la cabeza hacia adelante hasta 90° de codo; carga en hombros.
 */
export const PIKE_PUSHUP: RepSpec = {
  id: "pike-pushup",
  name: "Lagartija pike",
  cycle: { rest: 150, start: 140, count: 115 },
  shallow: "Baja más: codo a 90°",
  segments: [
    ["shoulder", "elbow"],
    ["elbow", "wrist"],
    ["shoulder", "hip"],
    ["hip", "knee"],
    ["knee", "ankle"],
  ],
  measure(b) {
    if (!b.sees("shoulder", "elbow", "wrist", "hip", "knee", "ankle")) {
      return { reject: "Colócate de lado: que se vea el cuerpo completo" };
    }
    const hip = b.angle("shoulder", "hip", "ankle");
    if (b.above("hip", "shoulder") < 0.3 || b.above("hip", "ankle") < 0.3 || b.above("shoulder", "wrist") < 0.1 || hip > 140) {
      return { reject: "Sube la cadera: forma un triángulo con manos y pies en el piso" };
    }
    const elbow = b.angle("shoulder", "elbow", "wrist");
    const knee = b.angle("hip", "knee", "ankle");
    return {
      signal: elbow,
      metrics: { cadera: hip, rodilla: knee },
      angles: { codo: elbow, cadera: hip, rodilla: knee },
      anchor: b.at("wrist"),
    };
  },
  checks: [
    { key: "profundidad", weight: 40, metric: "profundidad", good: 95, bad: 120, fault: (v) => `Poca profundidad (codo a ${deg(v)})` },
    { key: "cadera", weight: 20, metric: "cadera", agg: "max", good: 100, bad: 130, fault: (v) => `Cadera baja (${deg(v)})`, cue: "Sube más la cadera" },
    { key: "piernas", weight: 20, metric: "rodilla", agg: "min", good: 165, bad: 145, fault: (v) => `Rodillas dobladas (${deg(v)})`, cue: "Estira las piernas" },
    { key: "extension", weight: 10, metric: "extension", good: 160, bad: 145, fault: () => "No extiende completo arriba" },
    tempo(10),
  ],
};

export const SITUP: RepSpec = {
  id: "situp",
  name: "Abdominales",
  // Señal: grados que le faltan al torso para estar vertical (90 = acostado).
  cycle: { rest: 65, start: 55, count: 45 },
  shallow: "Sube más el torso",
  segments: [
    ["shoulder", "hip"],
    ["hip", "knee"],
  ],
  measure(b) {
    if (!b.sees("shoulder", "hip", "knee", "ankle")) return { reject: "Colócate de lado: que se vea el cuerpo completo" };
    if (Math.abs(b.above("hip", "ankle")) > 0.4 || b.above("knee", "hip") < 0.15 || b.above("shoulder", "hip") < -0.15) {
      return { reject: "Acuéstate boca arriba con rodillas dobladas" };
    }
    const signal = 90 - b.torsoTilt;
    return { signal, metrics: {}, angles: { torso: b.torsoTilt }, anchor: b.at("ankle") };
  },
  checks: [
    { key: "recorrido", weight: 60, metric: "profundidad", good: 20, bad: 45, fault: () => "No sube completo" },
    { key: "extension", weight: 20, metric: "extension", good: 78, bad: 63, fault: () => "No baja completo la espalda" },
    tempo(20, 1200, 600),
  ],
};

/** Remo en barra baja (australiano): el cuerpo cuelga recto e inclinado y el pecho sube a la barra. */
export const ROW: RepSpec = {
  id: "row",
  name: "Remos",
  cycle: { rest: 145, start: 135, count: 105 },
  shallow: "Jala más: lleva el pecho a la barra",
  segments: [
    ["shoulder", "elbow"],
    ["elbow", "wrist"],
    ["shoulder", "hip"],
    ["hip", "ankle"],
  ],
  measure(b) {
    if (!b.sees("shoulder", "elbow", "wrist", "hip", "ankle")) return { reject: "Colócate de lado: que se vea el cuerpo completo" };
    // Arriba del todo las manos quedan casi a la altura del hombro.
    if (b.above("wrist", "shoulder") < -0.15 || b.torsoTilt > 60 || b.above("shoulder", "ankle") < -0.5) {
      return { reject: "Cuélgate de la barra baja, con el cuerpo recto e inclinado" };
    }
    const elbow = b.angle("shoulder", "elbow", "wrist");
    const line = 180 - b.angle("shoulder", "hip", "ankle");
    return { signal: elbow, metrics: { cadera: line }, angles: { codo: elbow, cadera: line }, anchor: b.at("wrist") };
  },
  checks: [
    { key: "altura", weight: 40, metric: "profundidad", good: 75, bad: 105, fault: (v) => `No sube completo (codo a ${deg(v)})` },
    { key: "lineaCorporal", weight: 35, metric: "cadera", agg: "max", good: 14, bad: 35, fault: (v) => `Cadera doblada (${deg(v)})`, cue: "Cuerpo recto: aprieta abdomen y glúteos" },
    { key: "extension", weight: 15, metric: "extension", good: 160, bad: 140, fault: () => "No extiende completo abajo" },
    tempo(10),
  ],
};

/** Sentadilla a una pierna: la otra va estirada al frente, sin tocar el piso. */
export const PISTOL: RepSpec = {
  id: "pistol",
  name: "Pistol squat",
  cycle: { rest: 155, start: 145, count: 110 },
  shallow: "Baja más: esa no cuenta",
  segments: SQUAT.segments,
  measure(b) {
    if (!b.sees("shoulder", "hip", "knee", "ankle") || !b.seesFar("hip", "knee", "ankle")) {
      return { reject: "Colócate de lado: que se vean el torso y las dos piernas" };
    }
    if (b.torsoTilt < 20 || b.above("shoulder", "hip") < 0) return { reject: "Ponte de pie" };
    const near = b.angle("hip", "knee", "ankle");
    const far = b.angleFar("hip", "knee", "ankle");
    const [bent, free] = near <= far ? [b.at("ankle"), b.atFar("ankle")] : [b.atFar("ankle"), b.at("ankle")];
    const lean = 90 - b.torsoTilt;
    return {
      signal: Math.min(near, far),
      metrics: { torso: lean, piernaLibre: Math.max(near, far), apoyo: (bent.y - free.y) / b.torso },
      angles: { rodilla: Math.min(near, far), torso: lean },
    };
  },
  // La pierna doblada es la que carga y la libre va en el aire: descarta sentadilla, zancada y caminar.
  accept: (m) => m.piernaLibre > 130 && m.apoyo > 0.12,
  checks: [
    { key: "profundidad", weight: 45, metric: "profundidad", good: 80, bad: 110, fault: (v) => `Poca profundidad (rodilla a ${deg(v)})` },
    { key: "piernaLibre", weight: 20, metric: "piernaLibre", agg: "min", good: 155, bad: 130, fault: (v) => `Pierna de enfrente doblada (${deg(v)})`, cue: "Estira la pierna de enfrente" },
    { key: "torso", weight: 15, metric: "torso", agg: "max", good: 50, bad: 70, fault: (v) => `Torso muy inclinado (${deg(v)})`, cue: "Levanta el pecho" },
    { key: "extension", weight: 10, metric: "extension", good: 165, bad: 150, fault: () => "No extiende completo arriba" },
    tempo(10),
  ],
};

/**
 * Muscle up. La señal es la inclinación de la línea hombro–mano: 90 = colgado de la barra,
 * 0 = la barra a la altura del hombro, -90 = encima de la barra con brazos estirados.
 */
export const MUSCLE_UP: RepSpec = {
  id: "muscle-up",
  name: "Muscle up",
  cycle: { rest: 55, start: 40, count: -35 },
  shallow: "Pasa el pecho por encima de la barra",
  segments: [
    ["shoulder", "elbow"],
    ["elbow", "wrist"],
    ["shoulder", "hip"],
  ],
  measure(b) {
    if (!b.sees("shoulder", "elbow", "wrist", "hip")) return { reject: "Que se vean manos, brazos y cadera" };
    if (b.torsoTilt < 25 || b.above("shoulder", "hip") < 0) return { reject: "Cuélgate de la barra" };
    const [s, w] = [b.at("shoulder"), b.at("wrist")];
    const signal = (Math.atan2(s.y - w.y, Math.abs(s.x - w.x)) * 180) / Math.PI;
    const elbow = b.angle("shoulder", "elbow", "wrist");
    const metrics: Record<string, number> = { balanceo: 90 - b.torsoTilt };
    if (signal < -35) metrics.bloqueo = elbow;
    if (b.sees("knee", "ankle")) metrics.rodilla = b.angle("hip", "knee", "ankle");
    return { signal, metrics, angles: { codo: elbow, balanceo: metrics.balanceo }, anchor: w };
  },
  checks: [
    { key: "altura", weight: 30, metric: "profundidad", good: -60, bad: -35, fault: () => "No sube completo sobre la barra" },
    { key: "bloqueo", weight: 25, metric: "bloqueo", agg: "max", good: 158, bad: 130, fault: (v) => `No estira los brazos arriba (codo a ${deg(v)})` },
    { key: "balanceo", weight: 20, metric: "balanceo", agg: "max", good: 35, bad: 60, fault: (v) => `Demasiado balanceo (${deg(v)})`, cue: "Controla el balanceo" },
    { key: "piernas", weight: 15, metric: "rodilla", agg: "min", good: 150, bad: 105, fault: () => "Se ayuda con las rodillas", cue: "Piernas estiradas" },
    { key: "extension", weight: 10, metric: "extension", good: 72, bad: 55, fault: () => "No cuelga completo abajo" },
  ],
};
