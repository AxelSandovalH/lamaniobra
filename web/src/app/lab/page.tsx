"use client";

import Link from "next/link";
import { useState } from "react";
import Trainer from "@/components/Trainer";
import { EXERCISE_REGISTRY, type ExerciseId } from "@/lib/exercises/registry";

const COMING_SOON = ["L-sit"];

export default function Home() {
  const [exerciseId, setExerciseId] = useState<ExerciseId>("circuit");

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-turquesa">La Maniobra · Laboratorio del coach</p>
          <h1 className="text-3xl font-bold tracking-tight">Entrenador IA de calistenia</h1>
          <Link
            href="/"
            className="mt-3 inline-block rounded-full bg-turquesa px-4 py-2 text-sm font-bold text-grafito hover:bg-turquesa-claro"
          >
            ← Ir a la app
          </Link>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">
            Detecta tu postura, cuenta repeticiones, te corrige en vivo y califica cada repetición. Todo corre en tu
            navegador: el video no sale de tu dispositivo.
          </p>
        </div>
        <nav className="flex flex-wrap gap-2" aria-label="Ejercicios">
          {Object.entries(EXERCISE_REGISTRY).map(([id, exercise]) => (
            <button
              key={id}
              type="button"
              onClick={() => setExerciseId(id as ExerciseId)}
              className={
                id === exerciseId
                  ? "rounded-full bg-turquesa px-3 py-1 text-sm font-semibold text-grafito"
                  : "rounded-full border border-white/10 px-3 py-1 text-sm text-zinc-400 transition hover:bg-white/5"
              }
            >
              {exercise.name}
            </button>
          ))}
          {COMING_SOON.map((name) => (
            <span
              key={name}
              className="rounded-full border border-white/10 px-3 py-1 text-sm text-zinc-500"
              title="Próximamente"
            >
              {name}
            </span>
          ))}
        </nav>
      </header>

      <Trainer exerciseId={exerciseId} />

      <section className="grid gap-3 rounded-2xl border border-white/10 bg-zinc-900/40 p-4 text-sm text-zinc-300 sm:grid-cols-3">
        <div>
          <h3 className="font-semibold text-white">1. Cámara de lado</h3>
          <p className="text-zinc-400">A 2–3 m, viendo tu perfil: al nivel del piso para ejercicios en suelo, a la cintura para los de pie.</p>
        </div>
        <div>
          <h3 className="font-semibold text-white">2. Cuerpo completo</h3>
          <p className="text-zinc-400">Que se vea de la cabeza a los pies. Buena luz, fondo despejado.</p>
        </div>
        <div>
          <h3 className="font-semibold text-white">3. Posición inicial</h3>
          <p className="text-zinc-400">{EXERCISE_REGISTRY[exerciseId].start}</p>
        </div>
      </section>
    </main>
  );
}
