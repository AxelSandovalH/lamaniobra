"use client";

import type { ReactNode } from "react";
import { MEDAL_INFO, type Medal, type Progress } from "@/lib/training/game";
import { Screen, TopBar } from "./ui";

const WEEK_MS = 7 * 24 * 3600 * 1000;

function scoreColor(s: number) {
  if (s >= 85) return "bg-turquesa";
  if (s >= 65) return "bg-dorado";
  return "bg-rojo";
}

/** Tablero de progreso: todo lo guardado en este dispositivo, en una sola pantalla. */
export function InfoBoard({ progress, onBack, onTrain, tools }: { progress: Progress; onBack: () => void; onTrain: () => void; tools?: ReactNode }) {
  const history = progress.history ?? [];
  // eslint-disable-next-line react-hooks/purity -- la ventana de "esta semana" se calcula al pintar
  const now = Date.now();
  const week = history.filter((s) => now - new Date(s.dateIso).getTime() < WEEK_MS).length;
  const scored = history.filter((s) => s.avgScore !== null);
  const recent = scored.slice(-10);
  const avg = recent.length ? Math.round(recent.reduce((a, s) => a + (s.avgScore ?? 0), 0) / recent.length) : null;
  const medals: Record<Medal, number> = { oro: 0, plata: 0, bronce: 0 };
  for (const s of history) for (const m of Object.keys(medals) as Medal[]) medals[m] += s.medals?.[m] ?? 0;
  const records = Object.values(progress.records)
    .filter((r) => r.bestScore > 0 || r.maxHoldMs > 0)
    .sort((a, b) => b.bestScore - a.bestScore)
    .slice(0, 4);

  const tiles: [string, string | number, string][] = [
    ["⚡", progress.totalXp, "XP total"],
    ["🏋️", progress.sessions, "sesiones"],
    ["📅", week, "esta semana"],
    ["🎯", avg ?? "—", "técnica (últimas 10)"],
  ];

  return (
    <Screen>
      <TopBar onBack={onBack} />
      <h1 className="text-center text-3xl font-black">📊 Tu progreso</h1>

      <div className="grid grid-cols-4 gap-2">
        {tiles.map(([icon, value, label]) => (
          <div key={label} className="flex flex-col items-center rounded-2xl bg-zinc-900/60 px-1 py-2 text-center">
            <span className="text-xl">{icon}</span>
            <span className="text-2xl font-black tabular-nums">{value}</span>
            <span className="text-[10px] leading-tight text-zinc-400">{label}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(["oro", "plata", "bronce"] as Medal[]).map((m) => (
          <div key={m} className="flex items-center justify-center gap-2 rounded-2xl bg-zinc-900/60 py-2">
            <span className="text-3xl">{MEDAL_INFO[m].emoji}</span>
            <span className="text-2xl font-black">×{medals[m]}</span>
          </div>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col rounded-2xl bg-zinc-900/60 p-3">
        <div className="mb-2 text-sm font-bold text-zinc-300">Técnica por sesión</div>
        {recent.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">Aún no hay sesiones</div>
        ) : (
          <div className="flex min-h-0 flex-1 items-end gap-1.5">
            {recent.map((s, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] tabular-nums text-zinc-400">{s.avgScore}</span>
                <div className={`w-full rounded-t-md ${scoreColor(s.avgScore!)}`} style={{ height: `${Math.max(4, s.avgScore!)}%` }} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-zinc-900/60 p-3">
        <div className="mb-1 text-sm font-bold text-zinc-300">🏅 Récords</div>
        {records.length === 0 ? (
          <p className="text-sm text-zinc-500">Entrena para registrar tus récords.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {records.map((r) => (
              <li key={r.name} className="flex justify-between gap-2">
                <span className="truncate">{r.name}</span>
                <span className="shrink-0 tabular-nums text-zinc-300">
                  {r.maxReps > 0 && `${r.maxReps} reps · `}
                  {r.maxHoldMs > 0 && `${Math.round(r.maxHoldMs / 1000)} s · `}
                  <b className="text-turquesa">{r.bestScore}</b>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button onClick={onTrain} className="rounded-2xl bg-turquesa py-4 text-xl font-black text-grafito hover:bg-turquesa-claro">
        🏋️ Entrenar
      </button>
      {tools && <div className="flex justify-center gap-2 text-sm text-zinc-400">{tools}</div>}
    </Screen>
  );
}
