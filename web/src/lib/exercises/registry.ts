import { AutoAnalyzer } from "./auto";
import { CircuitAnalyzer, PUSH_ROUTINE } from "./circuit";
import { HandstandAnalyzer } from "./handstand";
import { LeverAnalyzer } from "./lever";
import { PlankAnalyzer } from "./plank";
import { PushupAnalyzer } from "./pushup";
import { RepAnalyzer } from "./rep-analyzer";
import { DIP, LUNGE, MUSCLE_UP, PIKE_PUSHUP, PISTOL, PULLUP, ROW, SITUP, SQUAT, SUMO_SQUAT } from "./specs";
import { HangAnalyzer } from "./hang";
import type { ExerciseAnalyzer } from "./types";

interface Entry {
  name: string;
  /** Cómo colocarse para empezar. */
  start: string;
  create: () => ExerciseAnalyzer;
}

const entry = (name: string, start: string, create: () => ExerciseAnalyzer): Entry => ({ name, start, create });

export const EXERCISE_REGISTRY = {
  circuit: entry("Circuito", "Sigue la voz: te dice el ejercicio, cuenta las repeticiones y controla los descansos.", () => new CircuitAnalyzer()),
  push: entry("Rutina de empuje", "Sigue la voz: 4 bloques (empuje, pecho, hombro, tríceps) de 4 series con descansos.", () => new CircuitAnalyzer(PUSH_ROUTINE)),
  auto: entry("Automático", "Haz cualquier ejercicio de la lista; lo reconoce y lo cuenta solo.", () => new AutoAnalyzer()),
  pushup: entry("Lagartijas", "Inicia en plancha con brazos extendidos; el conteo arranca solo.", () => new PushupAnalyzer()),
  squat: entry(SQUAT.name, "Inicia de pie, con las piernas estiradas.", () => new RepAnalyzer(SQUAT)),
  lunge: entry(LUNGE.name, "Inicia de pie y da el paso hacia adelante o hacia atrás.", () => new RepAnalyzer(LUNGE)),
  pullup: entry(PULLUP.name, "Inicia colgado con brazos extendidos; que se vea la barra.", () => new RepAnalyzer(PULLUP)),
  dip: entry(DIP.name, "Inicia arriba, con brazos extendidos, en barras o banca.", () => new RepAnalyzer(DIP)),
  situp: entry(SITUP.name, "Inicia acostado boca arriba con las rodillas dobladas.", () => new RepAnalyzer(SITUP)),
  plank: entry("Plancha", "Aguanta al menos 5 s; se califica al terminar.", () => new PlankAnalyzer()),
  pike: entry(PIKE_PUSHUP.name, "Manos y pies en el piso, cadera arriba formando un triángulo.", () => new RepAnalyzer(PIKE_PUSHUP)),
  sumo: entry(SUMO_SQUAT.name, "De pie, pies abiertos y puntas hacia afuera.", () => new RepAnalyzer(SUMO_SQUAT)),
  hang: entry("Colgado en barra", "Cuélgate con brazos extendidos; se califica al bajar.", () => new HangAnalyzer()),
  handstand: entry("Parada de manos", "Sube a vertical; se califica al bajar.", () => new HandstandAnalyzer()),
  row: entry(ROW.name, "Cuélgate de una barra baja, con el cuerpo recto y los talones en el piso.", () => new RepAnalyzer(ROW)),
  pistol: entry(PISTOL.name, "Inicia de pie; baja en una pierna con la otra estirada al frente.", () => new RepAnalyzer(PISTOL)),
  "muscle-up": entry(MUSCLE_UP.name, "Inicia colgado con brazos extendidos; cuenta al volver a colgarte.", () => new RepAnalyzer(MUSCLE_UP)),
  "front-lever": entry("Front lever", "Cuélgate y sube el cuerpo hasta quedar horizontal; se califica al bajar.", () => new LeverAnalyzer("front-lever")),
  planche: entry("Planche", "Manos apoyadas y cuerpo horizontal en el aire; se califica al bajar.", () => new LeverAnalyzer("planche")),
};

export type ExerciseId = keyof typeof EXERCISE_REGISTRY;
