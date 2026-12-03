"use client";

import { useState } from "react";
import { MOVEMENTS, type MovementId } from "./catalog";
import type { RoutineOption } from "@/lib/training/builder";

export type AppMode = "analysis" | "routine" | "info";

const MODES: [AppMode, string, string][] = [
  ["analysis", "🔍", "Análisis"],
  ["routine", "🏋️", "Rutina"],
  ["info", "📊", "Info"],
];

/**
 * Mini selector que vive en la cámara: cambia de movimiento o de rutina sin cerrarla,
 * o salta a otro modo.
 */
export function CameraSwitcher({
  mode,
  label,
  emoji,
  movement,
  routines,
  routineId,
  onMovement,
  onRoutine,
  onMode,
}: {
  mode: "analysis" | "routine";
  label: string;
  emoji: string;
  movement?: MovementId;
  routines: RoutineOption[];
  routineId?: string;
  onMovement: (id: MovementId) => void;
  onRoutine: (o: RoutineOption) => void;
  onMode: (m: AppMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"analysis" | "routine">(mode);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTab(mode);
          setOpen(true);
        }}
        className="flex h-11 max-w-[45vw] shrink-0 items-center gap-1 rounded-full bg-black/60 px-3 text-sm font-bold backdrop-blur"
        aria-label="Cambiar modo o movimiento"
      >
        <span className="text-lg">{emoji}</span>
        <span className="truncate">{label}</span>
        <span>▾</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex flex-col justify-end bg-black/60" onClick={() => setOpen(false)}>
          <div
            className="flex max-h-[85dvh] flex-col gap-3 rounded-t-3xl border-t border-white/10 bg-zinc-950 p-4 pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1.5 w-12 rounded-full bg-zinc-700" />
            <div className="grid grid-cols-3 gap-2">
              {MODES.map(([m, icon, name]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    if (m === "info") onMode("info");
                    else if (m === "routine" && routines.length === 0) onMode("routine");
                    else setTab(m);
                  }}
                  className={`flex flex-col items-center rounded-2xl border-2 py-2 ${
                    tab === m ? "border-lime-400 bg-lime-400/15" : "border-white/10 bg-zinc-900"
                  }`}
                >
                  <span className="text-2xl">{icon}</span>
                  <span className="text-sm font-bold">{name}</span>
                </button>
              ))}
            </div>

            {tab === "analysis" ? (
              <div className="grid grid-cols-4 gap-2">
                {MOVEMENTS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onMovement(m.id);
                      setOpen(false);
                    }}
                    className={`flex flex-col items-center gap-0.5 rounded-2xl border-2 px-1 py-2 ${
                      mode === "analysis" && movement === m.id ? "border-lime-400 bg-lime-400/15" : "border-white/10 bg-zinc-900"
                    }`}
                  >
                    <span className="text-2xl">{m.emoji}</span>
                    <span className="text-[11px] font-semibold leading-tight">{m.short}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {routines.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onRoutine(o);
                      setOpen(false);
                    }}
                    className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left ${
                      mode === "routine" && routineId === o.id ? "border-lime-400 bg-lime-400/15" : "border-white/10 bg-zinc-900"
                    }`}
                  >
                    <span className="text-3xl">{o.emoji}</span>
                    <span className="flex-1">
                      <span className="block font-black">{o.name}</span>
                      <span className="block text-xs text-zinc-400">
                        ~{o.minutes} min · {o.hint}
                      </span>
                    </span>
                  </button>
                ))}
                <button type="button" onClick={() => onMode("routine")} className="py-2 text-sm text-zinc-400 underline">
                  Elegir otro enfoque
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
