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
import { Altar } from "./Altar";
import { Arrival } from "./Arrival";
import { CameraSwitcher, type AppMode } from "./CameraSwitcher";
import { GROUPS, movementInfo, type GroupId, type MovementId } from "./catalog";
import { InfoBoard } from "./InfoBoard";
import { Juicio } from "./Juicio";
import { Landing } from "./Landing";
import { demoResults, ResultsScreen, type Results } from "./Results";
import { Travesia } from "./Travesia";

const USER_KEY = "lamaniobra:user:v1";
const USER_EVENT = "lamaniobra:user";
/** Rutinas fijas del coach, por enfoque. */
const COACH = { push: PUSH_ROUTINE, full: CIRCUIT };

interface User {
  email: string;
  /** Las cuentas de antes del encuentro con Lam no lo tienen. */
  name?: string;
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
  /** Cambia al volver del encuentro con Lam al login, para empezar de nuevo. */
  const [visit, setVisit] = useState(0);
  /** Blanco que queda al entrar a una pintura del menú; se disuelve sobre la pantalla nueva. */
  const [veil, setVeil] = useState(false);
  useEffect(() => {
    if (!veil) return;
    const id = window.setTimeout(() => setVeil(false), 1000);
    return () => window.clearTimeout(id);
  }, [veil]);
  const [focus, setFocus] = useState<Focus>("push");
  /** Grupo de movimientos elegido en análisis; null = todavía se pregunta. */
  const [group, setGroup] = useState<GroupId | null>(null);
  const [level, setLevel] = useState<Level>(1);
  const [session, setSession] = useState<Session | null>(null);
  const [results, setResults] = useState<Results | null>(null);

  // Landing: al presionar Start va al login (o a donde se quedó si ya hay sesión).
  const leaveSplash = useCallback(() => {
    const u = readUser();
    setView(u?.onboarded ? "menu" : u?.name ? "onboarding" : "login");
  }, []);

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
    return <Landing onStart={leaveSplash} />;
  }

  if (view === "login" || view === "onboarding") {
    return (
      <Arrival
        key={`${view}${visit}`}
        account={view === "onboarding" && user?.name ? { email: user.email, name: user.name } : null}
        onAccount={(account) => saveUser({ ...account, onboarded: false })}
        onBack={() => setVisit(visit + 1)}
        onDone={() => {
          const u = readUser();
          if (u) saveUser({ ...u, onboarded: true });
          setView("menu");
        }}
      />
    );
  }

  if (view === "menu") {
    const name = user?.name || user?.email.split("@")[0] || "atleta";
    return (
      <Altar
        name={name}
        xp={progress.totalXp}
        onPick={(mode) => {
          setVeil(mode !== "info");
          setGroup(null);
          goMode(mode);
        }}
        onLogout={() => {
          saveUser(null);
          setView("login");
        }}
      />
    );
  }

  if (view === "analysis") {
    const chosen = GROUPS.find((g) => g.id === group);
    return (
      <>
        {veil && <span aria-hidden className="velo" />}
        {chosen ? (
          <Juicio
            step={chosen.id}
            climb={chosen.climb}
            question="¿Qué movimiento?"
            hint="Colócate de lado a la cámara"
            options={chosen.movements}
            xp={progress.totalXp}
            progress={{ index: 1, total: 2 }}
            onPick={(id) => startAnalysis(id as MovementId)}
            onBack={() => setGroup(null)}
          />
        ) : (
          <Juicio
            step="grupos"
            climb={0}
            question="¿Qué vas a poner a prueba?"
            hint="Entre más difícil, más cerca del ojo"
            options={GROUPS}
            xp={progress.totalXp}
            progress={{ index: 0, total: 2 }}
            onPick={(id) => setGroup(id as GroupId)}
            onBack={() => setView("menu")}
          />
        )}
      </>
    );
  }

  // Los tres pasos comparten escena: el mar y el dragón siguen su curso mientras cambian las nubes.
  if (view === "routine-focus" || view === "routine-level" || view === "routine-pick") {
    const ask = LEVEL_QUESTION[focus];
    const steps = {
      "routine-focus": {
        question: "¿Qué vas a entrenar?",
        hint: undefined,
        options: (Object.keys(FOCUS_INFO) as Focus[]).map((f) => ({ id: f as string, title: FOCUS_INFO[f].name, hint: FOCUS_INFO[f].hint, note: undefined as string | undefined })),
        pick: (id: string) => {
          setFocus(id as Focus);
          setView("routine-level");
        },
        back: () => setView("menu"),
      },
      "routine-level": {
        question: ask.question,
        hint: "Con buena técnica, sin descansar",
        options: ask.options.map((title, i) => ({ id: String(i), title, hint: ["Principiante", "Intermedio", "Avanzado", "Élite"][i], note: undefined })),
        pick: (id: string) => {
          setLevel(Number(id) as Level);
          setView("routine-pick");
        },
        back: () => setView("routine-focus"),
      },
      "routine-pick": {
        question: "Elige tu rutina",
        hint: FOCUS_INFO[focus].name,
        options: options.map((o) => ({ id: o.id, title: o.name, hint: o.hint, note: `~${o.minutes} min · ${o.routine.blocks.reduce((a, b) => a + b.sets * b.steps.length, 0)} series` })),
        pick: (id: string) => startRoutine(options.find((o) => o.id === id)!),
        back: () => setView("routine-level"),
      },
    };
    const s = steps[view];
    return (
      <>
        {veil && <span aria-hidden className="velo" />}
        <Travesia
          step={view}
          question={s.question}
          hint={s.hint}
          pose={view === "routine-level" ? "guia-piensa" : "guia"}
          options={s.options}
          wide={view === "routine-pick"}
          xp={progress.totalXp}
          progress={{ index: Object.keys(steps).indexOf(view), total: 3 }}
          onPick={s.pick}
          onBack={s.back}
        />
      </>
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
    return (
      <InfoBoard
        progress={progress}
        onBack={() => setView("menu")}
        onTrain={() => setView("routine-focus")}
        tools={
          <>
            <Link href="/lab" className="px-3 py-2 underline">
              Laboratorio
            </Link>
            {process.env.NODE_ENV === "development" && (
              <button
                type="button"
                className="px-3 py-2 underline"
                onClick={() => {
                  setResults(demoResults());
                  setView("results");
                }}
              >
                Demo
              </button>
            )}
          </>
        }
      />
    );
  }

  return null;
}
