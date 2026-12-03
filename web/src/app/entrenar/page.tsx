"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { renderStory, shareStory, type StoryData } from "@/lib/training/share";
import Trainer, { type TrainerResult } from "@/components/Trainer";
import type { Routine } from "@/lib/exercises/circuit";
import {
  buildRoutine,
  estimateMinutes,
  FOCUS_INFO,
  LEVEL_QUESTION,
  type Energy,
  type Equipment,
  type Focus,
  type Level,
  type Minutes,
  type Prefs,
} from "@/lib/training/builder";
import {
  applySession,
  MEDAL_INFO,
  nextChallenge,
  parseProgress,
  PROGRESS_EVENT,
  readProgressRaw,
  saveProgress,
  summarize,
  type Medal,
  type NewRecord,
  type SessionSummary,
} from "@/lib/training/game";

const LAST_PREFS_KEY = "lamaniobra:last-prefs:v1";

type Screen = "focus" | "equipment" | "minutes" | "level" | "energy" | "summary" | "training" | "results";
const STEPS: Screen[] = ["focus", "equipment", "minutes", "level", "energy", "summary"];

interface Results {
  summary: SessionSummary;
  records: NewRecord[];
  previous: SessionSummary | null;
  challenge: string | null;
  totalXp: number;
  story: StoryData;
}

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(PROGRESS_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PROGRESS_EVENT, cb);
  };
};

function readLastPrefs(): Prefs | null {
  try {
    const raw = window.localStorage.getItem(LAST_PREFS_KEY);
    return raw ? (JSON.parse(raw) as Prefs) : null;
  } catch {
    return null;
  }
}

/** Botón grande de opción: ocupa el espacio disponible. */
function Option({
  title,
  hint,
  emoji,
  selected,
  onClick,
}: {
  title: string;
  hint?: string;
  emoji?: string;
  selected?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex h-full min-h-0 flex-col items-center justify-center gap-1 rounded-3xl border-2 p-3 text-center transition active:scale-[0.98] ${
        selected
          ? "border-lime-400 bg-lime-400/15 text-white"
          : "border-white/10 bg-zinc-900/70 text-zinc-100 hover:border-white/30 hover:bg-zinc-800/70"
      }`}
    >
      {emoji && <span className="text-5xl sm:text-6xl">{emoji}</span>}
      <span className="text-xl font-black leading-tight sm:text-2xl">{title}</span>
      {hint && <span className="text-xs leading-tight text-zinc-400 sm:text-sm">{hint}</span>}
    </button>
  );
}

function Question({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="text-center">
        <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-zinc-400">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export default function Entrenar() {
  const progressRaw = useSyncExternalStore(subscribe, readProgressRaw, () => null);
  const progress = useMemo(() => parseProgress(progressRaw), [progressRaw]);
  const lastPrefs = useSyncExternalStore(
    subscribe,
    () => (typeof window === "undefined" ? null : window.localStorage.getItem(LAST_PREFS_KEY)),
    () => null,
  );

  const [screen, setScreen] = useState<Screen>("focus");
  const [focus, setFocus] = useState<Focus>("push");
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [minutes, setMinutes] = useState<Minutes>(30);
  const [level, setLevel] = useState<Level>(1);
  const [energy, setEnergy] = useState<Energy>(0);
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [results, setResults] = useState<Results | null>(null);

  const prefs: Prefs = { focus, equipment, minutes, level, energy };

  const goSummary = (p: Prefs) => {
    setRoutine(buildRoutine(p));
    setScreen("summary");
  };

  const applyPrefs = (p: Prefs) => {
    setFocus(p.focus);
    setEquipment(p.equipment);
    setMinutes(p.minutes);
    setLevel(p.level);
    setEnergy(p.energy);
    goSummary(p);
  };

  const start = () => {
    try {
      window.localStorage.setItem(LAST_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* sin almacenamiento */
    }
    // Una rutina nueva (objeto nuevo) reinicia el entrenador.
    setRoutine(buildRoutine(prefs));
    setScreen("training");
  };

  const onFinish = useCallback(
    (r: TrainerResult) => {
      const summary = summarize(focus, r.reps, r.sets, r.completed);
      const applied = applySession(parseProgress(readProgressRaw()), summary, r.sets);
      saveProgress(applied.progress);
      setResults({
        summary,
        records: applied.records,
        previous: applied.previous,
        challenge: nextChallenge(r.reps),
        totalXp: applied.progress.totalXp,
        story: {
          title: routine?.name ?? FOCUS_INFO[focus].name,
          emoji: FOCUS_INFO[focus].emoji,
          dateIso: summary.dateIso,
          xp: summary.xp,
          avgScore: summary.avgScore,
          reps: summary.reps,
          holdMs: summary.holdMs,
          maxCombo: summary.maxCombo,
          medals: summary.medals,
          completed: summary.completed,
          pose: r.bestPose,
        },
      });
      setScreen("results");
    },
    [focus, routine],
  );

  const stepIndex = STEPS.indexOf(screen);
  const back = () => setScreen(STEPS[Math.max(0, stepIndex - 1)]);
  const last = lastPrefs ? readLastPrefs() : null;

  if (screen === "training" && routine) {
    return (
      <Trainer exerciseId="circuit" plan={routine} onFinish={onFinish} immersive onExit={() => setScreen("summary")} />
    );
  }

  if (screen === "results" && results) {
    return <ResultsScreen r={results} onAgain={() => goSummary(prefs)} onHome={() => setScreen("focus")} />;
  }

  return (
    <main className="mx-auto flex h-dvh w-full max-w-3xl flex-col gap-4 overflow-hidden px-4 py-4 sm:px-6">
      <header className="flex items-center gap-3">
        {stepIndex > 0 ? (
          <button onClick={back} className="rounded-full border border-white/15 px-3 py-1 text-lg" aria-label="Regresar">
            ←
          </button>
        ) : (
          <Link href="/" className="rounded-full border border-white/15 px-3 py-1 text-sm text-zinc-400">
            Inicio
          </Link>
        )}
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-lime-400 transition-all"
            style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
          />
        </div>
        <span className="rounded-full bg-zinc-900 px-3 py-1 text-sm text-zinc-300">⚡ {progress.totalXp}</span>
      </header>

      {screen === "focus" && (
        <Question title="¿Qué vas a entrenar hoy?">
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3">
            {(Object.keys(FOCUS_INFO) as Focus[]).map((f) => (
              <Option
                key={f}
                emoji={FOCUS_INFO[f].emoji}
                title={FOCUS_INFO[f].name}
                hint={FOCUS_INFO[f].hint}
                onClick={() => {
                  setFocus(f);
                  setScreen("equipment");
                }}
              />
            ))}
          </div>
          {process.env.NODE_ENV === "development" && (
            <button
              onClick={() => {
                setResults(demoResults());
                setScreen("results");
              }}
              className="text-xs text-zinc-600 underline"
            >
              Demo de resultados (solo en desarrollo)
            </button>
          )}
          {last && (
            <button
              onClick={() => applyPrefs(last)}
              className="rounded-2xl border border-dashed border-white/20 py-3 text-zinc-300 hover:bg-white/5"
            >
              ↻ Repetir el último: {FOCUS_INFO[last.focus].name}, {last.minutes} min
            </button>
          )}
        </Question>
      )}

      {screen === "equipment" && (
        <Question title="¿Qué equipo tienes?" subtitle="Elige todo lo que tengas a la mano">
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-3">
            {(
              [
                ["bar", "🏋️", "Barra", "Para dominadas y colgado"],
                ["dips", "🤸", "Paralelas", "Para fondos"],
                ["bench", "🪑", "Banco o caja", "Una silla firme también sirve"],
              ] as [Equipment, string, string, string][]
            ).map(([id, emoji, title, hint]) => (
              <Option
                key={id}
                emoji={emoji}
                title={title}
                hint={hint}
                selected={equipment.includes(id)}
                onClick={() => setEquipment((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))}
              />
            ))}
            <Option
              emoji="🧘"
              title="Nada"
              hint="Solo el piso"
              selected={equipment.length === 0}
              onClick={() => setEquipment([])}
            />
          </div>
          <button
            onClick={() => setScreen("minutes")}
            className="rounded-2xl bg-lime-400 py-4 text-xl font-bold text-black hover:bg-lime-300"
          >
            Continuar
          </button>
        </Question>
      )}

      {screen === "minutes" && (
        <Question title="¿Cuánto tiempo tienes?">
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-3">
            {([15, 30, 45, 60] as Minutes[]).map((n) => (
              <Option
                key={n}
                emoji={n === 15 ? "⚡" : n === 30 ? "⏱️" : n === 45 ? "💪" : "🏆"}
                title={`${n} min`}
                hint={n === 15 ? "Exprés" : n === 30 ? "Estándar" : n === 45 ? "Completo" : "A fondo"}
                selected={minutes === n}
                onClick={() => {
                  setMinutes(n);
                  setScreen("level");
                }}
              />
            ))}
          </div>
        </Question>
      )}

      {screen === "level" && (
        <Question title={LEVEL_QUESTION[focus].question} subtitle="Con buena técnica, sin descansar">
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-2 gap-3">
            {LEVEL_QUESTION[focus].options.map((label, i) => (
              <Option
                key={label}
                emoji={["🌱", "🌿", "🌳", "🏔️"][i]}
                title={label}
                selected={level === i}
                onClick={() => {
                  setLevel(i as Level);
                  setScreen("energy");
                }}
              />
            ))}
          </div>
        </Question>
      )}

      {screen === "energy" && (
        <Question title="¿Cómo te sientes hoy?" subtitle="Ajustamos el volumen a tu energía">
          <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                [-1, "😴", "Cansado", "−20 % de volumen"],
                [0, "🙂", "Normal", "Lo planeado"],
                [1, "🔥", "Con todo", "+20 % de volumen"],
              ] as [Energy, string, string, string][]
            ).map(([e, emoji, title, hint]) => (
              <Option
                key={e}
                emoji={emoji}
                title={title}
                hint={hint}
                selected={energy === e}
                onClick={() => {
                  setEnergy(e);
                  goSummary({ ...prefs, energy: e });
                }}
              />
            ))}
          </div>
        </Question>
      )}

      {screen === "summary" && routine && <Summary routine={routine} focus={focus} onStart={start} onEdit={() => setScreen("focus")} />}
    </main>
  );
}

function Summary({ routine, focus, onStart, onEdit }: { routine: Routine; focus: Focus; onStart: () => void; onEdit: () => void }) {
  const empty = routine.blocks.length === 0 || routine.blocks.every((b) => b.steps.length === 0);
  const sets = routine.blocks.reduce((a, b) => a + b.sets * b.steps.length, 0);
  return (
    <Question title="Tu entrenamiento" subtitle={`${FOCUS_INFO[focus].emoji} ${routine.name}`}>
      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl border border-amber-500/40 bg-amber-500/10 p-6 text-center">
          <p className="text-xl font-bold">Necesitas barra para este entrenamiento</p>
          <p className="text-zinc-300">Elige otro enfoque o marca la barra en el equipo.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-zinc-900 py-3">
              <div className="text-3xl font-black">~{estimateMinutes(routine)}</div>
              <div className="text-xs text-zinc-400">minutos</div>
            </div>
            <div className="rounded-2xl bg-zinc-900 py-3">
              <div className="text-3xl font-black">{sets}</div>
              <div className="text-xs text-zinc-400">series</div>
            </div>
            <div className="rounded-2xl bg-zinc-900 py-3">
              <div className="text-3xl font-black text-lime-400">⚡</div>
              <div className="text-xs text-zinc-400">XP por técnica</div>
            </div>
          </div>
          <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
            {routine.blocks.map((b, i) => (
              <li key={i} className="flex min-h-0 flex-1 items-center gap-3 rounded-2xl border border-white/10 bg-zinc-900/70 px-4 py-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-400 text-xl font-black text-black">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-lg font-black">{b.name}</span>
                    <span className="shrink-0 text-sm font-semibold text-lime-400">
                      {b.sets}× · ⏱ {Math.round(b.restMs / 1000)}s
                    </span>
                  </div>
                  <div className="truncate text-sm text-zinc-300">{b.steps.map((s) => s.name).join(" · ")}</div>
                  <div className="truncate text-xs text-zinc-500">{b.steps.map((s) => s.target).join(" · ")}</div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <button onClick={onEdit} className="rounded-2xl border border-white/15 px-5 py-4 text-2xl hover:bg-white/5" aria-label="Cambiar">
          ✏️
        </button>
        <button
          onClick={onStart}
          disabled={empty}
          className="rounded-2xl bg-lime-400 py-4 text-2xl font-black text-black hover:bg-lime-300 disabled:opacity-40"
        >
          ▶ ¡Empezar!
        </button>
      </div>
    </Question>
  );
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

function ResultsScreen({ r, onAgain, onHome }: { r: Results; onAgain: () => void; onHome: () => void }) {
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
function demoResults(): Results {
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
