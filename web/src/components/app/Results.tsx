"use client";

import { useEffect, useState } from "react";
import { MEDAL_INFO, type Medal, type NewRecord, type SessionSummary } from "@/lib/training/game";
import { renderStory, shareStory, type StoryData } from "@/lib/training/share";

export interface Results {
  summary: SessionSummary;
  records: NewRecord[];
  previous: SessionSummary | null;
  challenge: string | null;
  totalXp: number;
  story: StoryData;
}

const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Stat({ value, label, d }: { value: string | number; label: string; d?: number | null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl bg-zinc-900 py-3">
      <div className="text-4xl font-black tabular-nums">{value}</div>
      <div className="text-xs text-zinc-400">{label}</div>
      {d !== null && d !== undefined && d !== 0 && (
        <div className={d > 0 ? "text-sm font-bold text-emerald-400" : "text-sm font-bold text-red-400"}>{sign(d)}</div>
      )}
    </div>
  );
}

export function ResultsScreen({ r, onAgain, onHome }: { r: Results; onAgain: () => void; onHome: () => void }) {
  const s = r.summary;
  const p = r.previous;
  const delta = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  const dReps = p ? delta(s.reps, p.reps) : null;
  const dScore = p ? delta(s.avgScore, p.avgScore) : null;
  const pages = ["resumen", ...(r.records.length || r.challenge ? ["logros"] : []), "compartir"] as const;
  const [page, setPage] = useState(0);
  const current = pages[page];
  const lastPage = page === pages.length - 1;

  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-4 overflow-hidden px-4 py-4 sm:px-6">
      <header className="flex items-center gap-3">
        {page > 0 ? (
          <button onClick={() => setPage(page - 1)} className="rounded-full border border-white/15 px-3 py-1 text-lg" aria-label="Regresar">
            ←
          </button>
        ) : (
          <span className="w-10" />
        )}
        <div className="flex flex-1 justify-center gap-2">
          {pages.map((x, i) => (
            <span key={x} className={`h-2 rounded-full transition-all ${i === page ? "w-8 bg-lime-400" : "w-2 bg-zinc-700"}`} />
          ))}
        </div>
        <span className="rounded-full bg-zinc-900 px-3 py-1 text-sm text-zinc-300">⚡ {r.totalXp}</span>
      </header>

      {current === "resumen" && (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-4">
          <div className="text-center">
            <p className="text-7xl">{s.completed ? "🏆" : "💪"}</p>
            <h1 className="mt-1 text-4xl font-black tracking-tight">{s.completed ? "¡Rutina completa!" : "¡Buen trabajo!"}</h1>
            <p className="mt-2 text-7xl font-black text-lime-400">+{s.xp}</p>
            <p className="text-lg font-bold text-lime-400">XP</p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            {(["oro", "plata", "bronce"] as Medal[]).map((m) => (
              <div key={m} className="rounded-3xl bg-zinc-900 py-3">
                <div className="text-5xl">{MEDAL_INFO[m].emoji}</div>
                <div className="text-2xl font-black">×{s.medals[m]}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <Stat value={s.reps} label="repeticiones" d={dReps} />
            <Stat value={s.avgScore ?? "—"} label="técnica" d={dScore} />
            <Stat value={`🔥${s.maxCombo}`} label="mejor combo" />
          </div>
        </div>
      )}

      {current === "logros" && (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-4">
          {r.records.length > 0 ? (
            <div className="rounded-3xl border border-amber-400/40 bg-amber-400/10 p-5">
              <p className="text-center text-6xl">🎉</p>
              <h2 className="mb-3 text-center text-2xl font-black">¡Nuevos récords!</h2>
              <ul className="space-y-2">
                {r.records.slice(0, 4).map((x) => (
                  <li key={`${x.name}-${x.what}`} className="flex items-center justify-between gap-3 text-base">
                    <span className="min-w-0 truncate">
                      {x.name}: {x.what.toLowerCase()}
                    </span>
                    <span className="shrink-0 tabular-nums text-zinc-300">
                      {x.before} → <b className="text-xl text-amber-300">{x.now}</b>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {r.challenge && (
            <div className="rounded-3xl border border-lime-400/40 bg-lime-400/10 p-5 text-center">
              <p className="text-6xl">🎯</p>
              <h2 className="text-2xl font-black">Tu reto para la próxima</h2>
              <p className="mt-2 text-lg text-zinc-200">{r.challenge}</p>
            </div>
          )}
        </div>
      )}

      {current === "compartir" && <SharePanel story={r.story} />}

      {lastPage ? (
        <div className="grid grid-cols-2 gap-3">
          <button onClick={onHome} className="flex flex-col items-center rounded-2xl border border-white/15 py-3 hover:bg-white/5">
            <span className="text-2xl">🏠</span>
            <span className="font-bold">Otro</span>
          </button>
          <button onClick={onAgain} className="flex flex-col items-center rounded-2xl bg-lime-400 py-3 text-black hover:bg-lime-300">
            <span className="text-2xl">🔁</span>
            <span className="font-bold">Repetir este</span>
          </button>
        </div>
      ) : (
        <button
          onClick={() => setPage(page + 1)}
          className="rounded-2xl bg-lime-400 py-4 text-2xl font-black text-black hover:bg-lime-300"
        >
          Siguiente →
        </button>
      )}
    </main>
  );
}

/** Vista previa de la tarjeta para stories y botones para compartir o descargar. */
function SharePanel({ story }: { story: StoryData }) {
  const [transparent, setTransparent] = useState(false);
  const [cards, setCards] = useState<{ solid: Blob; clear: Blob } | null>(null);
  const [urls, setUrls] = useState<{ solid: string; clear: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let made: { solid: string; clear: string } | null = null;
    Promise.all([renderStory(story, false), renderStory(story, true)])
      .then(([solid, clear]) => {
        if (cancelled) return;
        made = { solid: URL.createObjectURL(solid), clear: URL.createObjectURL(clear) };
        setCards({ solid, clear });
        setUrls(made);
      })
      .catch(() => !cancelled && setStatus("No se pudo crear la tarjeta en este navegador"));
    return () => {
      cancelled = true;
      if (made) {
        URL.revokeObjectURL(made.solid);
        URL.revokeObjectURL(made.clear);
      }
    };
  }, [story]);

  const share = async () => {
    if (!cards) return;
    const res = await shareStory(transparent ? cards.clear : cards.solid, transparent);
    setStatus(
      res === "downloaded"
        ? "Imagen descargada: súbela a tu historia de Instagram"
        : res === "shared"
          ? "¡Listo!"
          : null,
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3">
      <h2 className="text-2xl font-black">📸 Comparte en tu historia</h2>
      <div
        className="aspect-[9/16] min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/10"
        style={
          transparent
            ? { background: "repeating-conic-gradient(#3f3f46 0% 25%, #27272a 0% 50%) 50% / 16px 16px" }
            : undefined
        }
      >
        {urls && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={transparent ? urls.clear : urls.solid} alt="Tarjeta para historia" className="h-full w-full" />
        )}
      </div>
      <div className="grid w-full grid-cols-[auto_auto_1fr] gap-2">
        <button
          onClick={() => setTransparent(false)}
          aria-pressed={!transparent}
          aria-label="Con fondo"
          title="Con fondo"
          className={`rounded-2xl border-2 px-4 text-2xl ${!transparent ? "border-lime-400 bg-lime-400/15" : "border-white/15"}`}
        >
          🖼️
        </button>
        <button
          onClick={() => setTransparent(true)}
          aria-pressed={transparent}
          aria-label="Transparente, para poner sobre tu foto"
          title="Transparente, para poner sobre tu foto"
          className={`rounded-2xl border-2 px-4 text-2xl ${transparent ? "border-lime-400 bg-lime-400/15" : "border-white/15"}`}
        >
          ✨
        </button>
        <button
          onClick={share}
          disabled={!cards}
          className="rounded-2xl bg-gradient-to-r from-fuchsia-500 via-rose-500 to-amber-400 py-3 text-lg font-black text-white disabled:opacity-40"
        >
          Compartir en stories
        </button>
      </div>
      <p className="text-xs text-zinc-400">
        {status ?? (transparent ? "✨ Transparente: ponla sobre tu foto o video" : "🖼️ Con fondo: lista para publicar")}
      </p>
    </div>
  );
}

/** Resultados de ejemplo para revisar la pantalla y la tarjeta sin cámara (solo desarrollo). */
export function demoResults(): Results {
  // Lagartija abajo, de perfil: hombro, codo, muñeca, cadera, rodilla, tobillo (izquierdo).
  const pts: Record<number, [number, number]> = {
    11: [0.36, 0.62], 13: [0.4, 0.74], 15: [0.36, 0.84], 23: [0.58, 0.64], 25: [0.72, 0.67], 27: [0.86, 0.72],
    31: [0.88, 0.76], 29: [0.85, 0.74],
  };
  const landmarks = Array.from({ length: 33 }, (_, i) =>
    pts[i] ? { x: pts[i][0], y: pts[i][1], z: 0, visibility: 0.95 } : { x: 0.5, y: 0.5, z: 0, visibility: 0 },
  );
  const summary: SessionSummary = {
    focus: "push",
    dateIso: new Date().toISOString(),
    xp: 1240,
    reps: 64,
    holdMs: 0,
    avgScore: 87,
    medals: { oro: 3, plata: 4, bronce: 1 },
    maxCombo: 12,
    completed: true,
  };
  return {
    summary,
    records: [{ name: "Lagartijas", what: "Más repeticiones", before: "12", now: "15" }],
    previous: { ...summary, reps: 58, avgScore: 81 },
    challenge: "Cuerpo en línea: aprieta abdomen y glúteos",
    totalXp: 5320,
    story: {
      title: "Empuje",
      emoji: "💪",
      dateIso: summary.dateIso,
      xp: summary.xp,
      avgScore: summary.avgScore,
      reps: summary.reps,
      holdMs: 0,
      maxCombo: summary.maxCombo,
      medals: summary.medals,
      completed: true,
      pose: { landmarks, width: 1280, height: 720, mirrored: false, name: "Lagartijas", score: 96 },
    },
  };
}
