"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Trainer, { type TrainerResult } from "@/components/Trainer";
import { CIRCUIT, PUSH_ROUTINE, type CircuitSet } from "@/lib/exercises/circuit";
import { EXERCISE_REGISTRY } from "@/lib/exercises/registry";
import { FOCUS_INFO, LEVEL_QUESTION, routineOptions, type Focus, type Level, type RoutineOption } from "@/lib/training/builder";
import {
  applySession,
  nextChallenge,
  parseProgress,
  PROGRESS_EVENT,
  readProgressRaw,
  saveProgress,
  summarize,
} from "@/lib/training/game";
import { CameraSwitcher, type AppMode } from "./CameraSwitcher";
import { MOVEMENTS, movementInfo, type MovementId } from "./catalog";
import { InfoBoard } from "./InfoBoard";
import { demoResults, ResultsScreen, type Results } from "./Results";
import { Grid, Logo, Option, PrimaryButton, Screen, Title, TopBar } from "./ui";

const USER_KEY = "lamaniobra:user:v1";
const USER_EVENT = "lamaniobra:user";
/** Rutinas fijas del coach, por enfoque. */
const COACH = { push: PUSH_ROUTINE, full: CIRCUIT };

interface User {
  email: string;
  onboarded: boolean;
}

type View =
  | "splash"
  | "login"
  | "onboarding"
  | "menu"
  | "analysis"
  | "routine-focus"
  | "routine-level"
  | "routine-pick"
  | "camera"
  | "results"
  | "info";

type Session = { kind: "analysis"; movement: MovementId } | { kind: "routine"; option: RoutineOption };

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(PROGRESS_EVENT, cb);
  window.addEventListener(USER_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(PROGRESS_EVENT, cb);
    window.removeEventListener(USER_EVENT, cb);
  };
};

function readUser(): User | null {
  try {
    const raw = window.localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function saveUser(u: User | null) {
  try {
    if (u) window.localStorage.setItem(USER_KEY, JSON.stringify(u));
    else window.localStorage.removeItem(USER_KEY);
  } catch {
    /* sin almacenamiento */
  }
  window.dispatchEvent(new Event(USER_EVENT));
}

const ONBOARDING = [
  { emoji: "📱", title: "Pon tu celular de lado", text: "A 2–3 metros, viendo tu perfil y con tu cuerpo completo en cuadro." },
  { emoji: "🤖", title: "La IA te observa", text: "Cuenta cada repetición, califica tu técnica y te corrige en voz en vivo." },
  { emoji: "⚡", title: "Gana por técnica", text: "XP por repeticiones limpias, combos, medallas y récords. Compártelo en tus historias." },
];

export default function App() {
  const progressRaw = useSyncExternalStore(subscribe, readProgressRaw, () => null);
  const progress = useMemo(() => parseProgress(progressRaw), [progressRaw]);
  const userRaw = useSyncExternalStore(
    subscribe,
    () => (typeof window === "undefined" ? null : window.localStorage.getItem(USER_KEY)),
    () => null,
  );
  const user = useMemo<User | null>(() => (userRaw ? (JSON.parse(userRaw) as User) : null), [userRaw]);

  const [view, setView] = useState<View>("splash");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [slide, setSlide] = useState(0);
  const [focus, setFocus] = useState<Focus>("push");
  const [level, setLevel] = useState<Level>(1);
  const [session, setSession] = useState<Session | null>(null);
  const [results, setResults] = useState<Results | null>(null);

  // Splash: se va sola (o con un toque) a donde corresponda.
  const leaveSplash = useCallback(() => {
    const u = readUser();
    setView(!u ? "login" : !u.onboarded ? "onboarding" : "menu");
  }, []);
  useEffect(() => {
    if (view !== "splash") return;
    const t = setTimeout(leaveSplash, 1800);
    return () => clearTimeout(t);
  }, [view, leaveSplash]);

  const options = useMemo(() => routineOptions(focus, level, COACH), [focus, level]);

  const goMode = (m: AppMode) => setView(m === "analysis" ? "analysis" : m === "routine" ? "routine-focus" : "info");

  const startAnalysis = (movement: MovementId) => {
    setSession({ kind: "analysis", movement });
    setView("camera");
  };
  const startRoutine = (option: RoutineOption) => {
    setSession({ kind: "routine", option });
    setView("camera");
  };

  const onFinish = useCallback(
    (r: TrainerResult) => {
      if (!session) return;
      const isRoutine = session.kind === "routine";
      const title = isRoutine ? session.option.routine.name : EXERCISE_REGISTRY[session.movement].name;
      const key = isRoutine ? `routine:${session.option.routine.id}` : `analysis:${session.movement}`;
      if (r.reps.length === 0) {
        setView(isRoutine ? "routine-pick" : "analysis");
        return;
      }
      // En análisis no hay series: se arma una con lo hecho para los récords.
      const sets: CircuitSet[] = isRoutine
        ? r.sets
        : [
            {
              block: 1,
              blockName: title,
              round: 1,
              step: 1,
              id: session.movement,
              name: title,
              target: "",
              reps: r.reps.filter((x) => x.kind !== "hold").length,
              holdMs: r.reps.filter((x) => x.kind === "hold").reduce((a, x) => Math.max(a, x.durationMs), 0),
              manual: false,
              score: Math.round(r.reps.reduce((a, x) => a + x.score, 0) / r.reps.length),
              faults: [],
              restBeforeMs: null,
              durationMs: 0,
            },
          ];
      const summary = { ...summarize(key, r.reps, sets, r.completed), title };
      const applied = applySession(parseProgress(readProgressRaw()), summary, sets);
      saveProgress(applied.progress);
      setResults({
        summary,
        records: applied.records,
        previous: applied.previous,
        challenge: nextChallenge(r.reps),
        totalXp: applied.progress.totalXp,
        story: {
          title,
          emoji: isRoutine ? FOCUS_INFO[focus].emoji : movementInfo(session.movement).emoji,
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
      setView("results");
    },
    [session, focus],
  );

  // ---------- Pantallas ----------

  if (view === "splash") {
    return (
      <button
        type="button"
        onClick={leaveSplash}
        className="flex h-dvh w-full flex-col items-center justify-center gap-6 bg-gradient-to-br from-violeta via-[#4f0533] to-carmesi"
        aria-label="Entrar"
      >
        <div className="animate-[pulse_1.6s_ease-in-out_infinite]">
          <Logo size={140} />
        </div>
        <div className="text-center">
          <p className="text-3xl font-black tracking-tight">La Maniobra</p>
          <p className="mt-1 text-sm uppercase tracking-[0.3em] text-dorado">Calistenia con IA</p>
        </div>
      </button>
    );
  }

  if (view === "login") {
    const enter = () => {
      // Acceso abierto en esta versión: la contraseña no se guarda ni se valida.
      saveUser({ email: email.trim(), onboarded: false });
      setPassword("");
      setSlide(0);
      setView("onboarding");
    };
    return (
      <Screen className="justify-center">
        <div className="flex flex-col items-center gap-3">
          <Logo size={88} />
          <Title title="Bienvenido" subtitle="Entra o crea tu cuenta para guardar tu progreso" />
        </div>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            enter();
          }}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Correo"
            autoComplete="email"
            className="rounded-2xl border-2 border-white/10 bg-zinc-900 px-4 py-4 text-lg outline-none focus:border-turquesa"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            autoComplete="current-password"
            className="rounded-2xl border-2 border-white/10 bg-zinc-900 px-4 py-4 text-lg outline-none focus:border-turquesa"
          />
          <button type="submit" className="rounded-2xl bg-turquesa py-4 text-2xl font-black text-grafito hover:bg-turquesa-claro">
            Entrar
          </button>
          <button type="button" onClick={enter} className="rounded-2xl border-2 border-azul-claro bg-azul py-3 text-lg font-bold hover:bg-azul-claro">
            Crear cuenta
          </button>
        </form>
        <p className="text-center text-xs text-zinc-500">Versión de prueba: el acceso está abierto.</p>
      </Screen>
    );
  }

  if (view === "onboarding") {
    const s = ONBOARDING[slide];
    const last = slide === ONBOARDING.length - 1;
    const done = () => {
      saveUser({ email: user?.email ?? "", onboarded: true });
      setView("menu");
    };
    return (
      <Screen>
        <header className="flex items-center justify-between">
          <span className="w-16" />
          <div className="flex gap-2">
            {ONBOARDING.map((_, i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i === slide ? "w-8 bg-turquesa" : "w-2 bg-zinc-700"}`} />
            ))}
          </div>
          <button onClick={done} className="w-16 text-right text-sm text-zinc-400">
            Saltar
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6 text-center">
          <span className="text-[120px] leading-none">{s.emoji}</span>
          <h1 className="text-4xl font-black tracking-tight">{s.title}</h1>
          <p className="max-w-sm text-lg text-zinc-300">{s.text}</p>
        </div>
        <PrimaryButton onClick={() => (last ? done() : setSlide(slide + 1))}>{last ? "¡Empezar!" : "Siguiente →"}</PrimaryButton>
      </Screen>
    );
  }

  if (view === "menu") {
    const name = user?.email ? user.email.split("@")[0] : "atleta";
    const modes: [AppMode, string, string, string][] = [
      ["analysis", "🔍", "Análisis", "Elige un movimiento y valida tu técnica"],
      ["routine", "🏋️", "Rutina", "Entrenamiento guiado por voz"],
      ["info", "📊", "Info", "Tu progreso, récords y medallas"],
    ];
    return (
      <Screen>
        <header className="flex items-center gap-3">
          <Logo size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-zinc-400">Hola,</p>
            <p className="truncate text-xl font-black">{name}</p>
          </div>
          <span className="rounded-full bg-azul px-3 py-1 text-sm font-bold text-dorado">⚡ {progress.totalXp}</span>
        </header>
        <Title title="¿Qué hacemos hoy?" />
        <Grid cols={1}>
          {modes.map(([m, emoji, title, hint]) => (
            <Option key={m} emoji={emoji} title={title} hint={hint} onClick={() => goMode(m)} />
          ))}
        </Grid>
        <div className="flex items-center justify-between text-xs text-zinc-300">
          <Link href="/lab" className="underline">
            Laboratorio del coach
          </Link>
          {process.env.NODE_ENV === "development" && (
            <button
              className="underline"
              onClick={() => {
                setResults(demoResults());
                setView("results");
              }}
            >
              Demo de resultados
            </button>
          )}
          <button
            className="rounded-full bg-rojo px-3 py-1 font-bold text-white hover:brightness-110"
            onClick={() => {
              saveUser(null);
              setEmail("");
              setView("login");
            }}
          >
            Cerrar sesión
          </button>
        </div>
      </Screen>
    );
  }

  if (view === "analysis") {
    return (
      <Screen>
        <TopBar onBack={() => setView("menu")} xp={progress.totalXp} />
        <Title title="¿Qué movimiento?" subtitle="La cámara lo cuenta y califica tu técnica" />
        <div className="grid min-h-0 flex-1 auto-rows-fr grid-cols-3 gap-2">
          {MOVEMENTS.map((m) => (
            <Option key={m.id} compact emoji={m.emoji} title={m.short} onClick={() => startAnalysis(m.id)} />
          ))}
        </div>
      </Screen>
    );
  }

  if (view === "routine-focus") {
    return (
      <Screen>
        <TopBar onBack={() => setView("menu")} progress={1 / 3} xp={progress.totalXp} />
        <Title title="¿Qué vas a entrenar?" />
        <Grid cols={2}>
          {(Object.keys(FOCUS_INFO) as Focus[]).map((f) => (
            <Option
              key={f}
              compact
              emoji={FOCUS_INFO[f].emoji}
              title={FOCUS_INFO[f].name}
              hint={FOCUS_INFO[f].hint}
              onClick={() => {
                setFocus(f);
                setView("routine-level");
              }}
            />
          ))}
        </Grid>
      </Screen>
    );
  }

  if (view === "routine-level") {
    const q = LEVEL_QUESTION[focus];
    return (
      <Screen>
        <TopBar onBack={() => setView("routine-focus")} progress={2 / 3} xp={progress.totalXp} />
        <Title title={q.question} subtitle="Con buena técnica, sin descansar" />
        <Grid cols={2}>
          {q.options.map((label, i) => (
            <Option
              key={label}
              emoji={["🌱", "🌿", "🌳", "🏔️"][i]}
              title={label}
              hint={["Principiante", "Intermedio", "Avanzado", "Élite"][i]}
              onClick={() => {
                setLevel(i as Level);
                setView("routine-pick");
              }}
            />
          ))}
        </Grid>
      </Screen>
    );
  }

  if (view === "routine-pick") {
    return (
      <Screen>
        <TopBar onBack={() => setView("routine-level")} progress={1} xp={progress.totalXp} />
        <Title title="Elige tu rutina" subtitle={`${FOCUS_INFO[focus].emoji} ${FOCUS_INFO[focus].name}`} />
        <div className="grid min-h-0 flex-1 auto-rows-fr gap-3">
          {options.map((o) => {
            const sets = o.routine.blocks.reduce((a, b) => a + b.sets * b.steps.length, 0);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => startRoutine(o)}
                className="flex min-h-0 items-center gap-4 overflow-hidden rounded-3xl border-2 border-white/10 bg-zinc-900/70 px-4 text-left transition hover:border-white/30 active:scale-[0.99]"
              >
                <span className="text-5xl">{o.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl font-black">{o.name}</span>
                  <span className="block truncate text-sm text-zinc-400">{o.hint}</span>
                  <span className="block truncate text-xs text-zinc-500">{o.routine.blocks.map((b) => b.name).join(" · ")}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-2xl font-black">~{o.minutes}′</span>
                  <span className="block text-xs text-zinc-400">{sets} series</span>
                </span>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-turquesa text-xl text-grafito">▶</span>
              </button>
            );
          })}
        </div>
      </Screen>
    );
  }

  if (view === "camera" && session) {
    const isRoutine = session.kind === "routine";
    const switcher = (
      <CameraSwitcher
        mode={session.kind}
        label={isRoutine ? session.option.name : movementInfo(session.movement).short}
        emoji={isRoutine ? session.option.emoji : movementInfo(session.movement).emoji}
        movement={isRoutine ? undefined : session.movement}
        routines={options}
        routineId={isRoutine ? session.option.id : undefined}
        onMovement={(id) => setSession({ kind: "analysis", movement: id })}
        onRoutine={(o) => setSession({ kind: "routine", option: o })}
        onMode={goMode}
      />
    );
    return isRoutine ? (
      <Trainer
        exerciseId="circuit"
        plan={session.option.routine}
        onFinish={onFinish}
        immersive
        menu={switcher}
        onExit={() => setView("routine-pick")}
      />
    ) : (
      <Trainer
        exerciseId={session.movement}
        onFinish={onFinish}
        immersive
        menu={switcher}
        onExit={() => setView("analysis")}
      />
    );
  }

  if (view === "results" && results) {
    return (
      <ResultsScreen
        r={results}
        onAgain={() => (session ? setView("camera") : setView("menu"))}
        onHome={() => setView("menu")}
      />
    );
  }

  if (view === "info") {
    return <InfoBoard progress={progress} onBack={() => setView("menu")} onTrain={() => setView("routine-focus")} />;
  }

  return null;
}
