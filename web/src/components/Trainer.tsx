"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import type { Landmark } from "@/lib/pose/landmarks";
import { createPoseLandmarker } from "@/lib/pose/landmarker";
import { drawPose } from "@/lib/pose/draw";
import { EXERCISE_REGISTRY, type ExerciseId } from "@/lib/exercises/registry";
import type { Cue, RepResult } from "@/lib/exercises/types";
import { CircuitAnalyzer, setsToCsv, type CircuitSet, type CircuitView, type Routine } from "@/lib/exercises/circuit";
import { MEDAL_INFO, medalFor, scoreXp } from "@/lib/training/game";
import type { BestPose } from "@/lib/training/share";

export interface TrainerResult {
  reps: RepResult[];
  sets: CircuitSet[];
  /** true si terminó la rutina completa. */
  completed: boolean;
  /** Pose del punto clave de la mejor repetición (para la tarjeta de stories). */
  bestPose: BestPose | null;
}

type Status = "loading" | "ready" | "error";
type Mode = "idle" | "camera" | "video";
type Facing = "user" | "environment";
/** live = conteo + correcciones en vivo; count = solo conteo y errores al terminar. */
type VoiceMode = "live" | "count" | "off";
const VOICE_LABEL: Record<VoiceMode, string> = { live: "en vivo", count: "solo conteo", off: "apagada" };
/** No repetir la misma corrección antes de esto, ni hablar encima de otro aviso. */
const LIVE_REPEAT_MS = 5000;
const LIVE_GAP_MS = 1800;

interface Hud {
  inPosition: boolean;
  cues: Cue[];
  angles: Record<string, number>;
  holdMs?: number;
  detected?: { id: string; name: string } | null;
  circuit?: CircuitView;
}

const EMPTY_HUD: Hud = { inPosition: false, cues: [], angles: {} };

const CUE_STYLE: Record<Cue["level"], string> = {
  ok: "bg-turquesa/15 text-turquesa border-turquesa/40",
  warn: "bg-dorado/15 text-dorado border-dorado/40",
  bad: "bg-rojo/15 text-rojo border-rojo/40",
};

function scoreColor(s: number) {
  if (s >= 85) return "text-turquesa";
  if (s >= 65) return "text-dorado";
  return "text-rojo";
}

const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-MX";
  u.rate = 1.1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

/** Botón redondo grande con ícono (pantalla completa). */
function RoundButton({
  icon,
  label,
  onClick,
  primary,
  disabled,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex flex-col items-center gap-1 disabled:opacity-40">
      <span
        className={`flex h-16 w-16 items-center justify-center rounded-full text-3xl shadow-lg transition active:scale-95 ${
          primary ? "bg-turquesa text-grafito" : "bg-grafito/60 backdrop-blur"
        }`}
      >
        {icon}
      </span>
      <span className="text-xs font-semibold text-white drop-shadow">{label}</span>
    </button>
  );
}

const VOICE_ICON: Record<VoiceMode, string> = { live: "🗣️", count: "🔢", off: "🔇" };

export default function Trainer({
  exerciseId,
  plan,
  onFinish,
  immersive = false,
  onExit,
  title,
  menu,
}: {
  /** Nombre a mostrar arriba (modo análisis). */
  title?: string;
  /** Selector rápido (cambiar de modo o movimiento) arriba a la izquierda. */
  menu?: React.ReactNode;
  exerciseId: ExerciseId;
  /** Pantalla completa fija: video de fondo, info y notas encima, botones grandes abajo. */
  immersive?: boolean;
  /** Salir sin guardar (solo en pantalla completa). */
  onExit?: () => void;
  /** Rutina armada a la medida (pantallas de selección). Activa XP, combos y medallas. */
  plan?: Routine;
  onFinish?: (r: TrainerResult) => void;
}) {
  const gamify = !!plan || immersive;
  const onFinishRef = useRef(onFinish);
  const finishedRef = useRef(false);
  /** Punto clave de la repetición en curso (menor ángulo principal) y la mejor de la sesión. */
  const peakRef = useRef<{ key: number; landmarks: Landmark[] } | null>(null);
  const bestPoseRef = useRef<BestPose | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const analyzerRef = useRef<ReturnType<(typeof EXERCISE_REGISTRY)[ExerciseId]["create"]> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const modeRef = useRef<Mode>("idle");
  const voiceRef = useRef(true);
  /** Correcciones habladas mientras haces el ejercicio (no solo al terminar la repetición). */
  const liveVoiceRef = useRef(true);
  const lastLiveRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const lastSpokeRef = useRef(0);
  const facingRef = useRef<Facing>("user");

  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [reps, setReps] = useState<RepResult[]>([]);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>("live");
  const [facing, setFacing] = useState<Facing>("user");
  const [sets, setSets] = useState<CircuitSet[]>([]);

  // Un analizador nuevo por ejercicio; el ciclo de detección (más abajo) lo lee vía
  // analyzerRef, sincronizado en un efecto aparte para no tocar refs durante el render.
  const analyzer = useMemo(
    () => (plan ? new CircuitAnalyzer(plan) : EXERCISE_REGISTRY[exerciseId].create()),
    [exerciseId, plan],
  );
  useEffect(() => {
    analyzerRef.current = analyzer;
    // Cambio de movimiento o rutina con la cámara abierta: empieza de cero.
    finishedRef.current = false;
    peakRef.current = null;
    bestPoseRef.current = null;
  }, [analyzer]);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);
  const routine = analyzer instanceof CircuitAnalyzer ? analyzer.routine : null;
  const maxSets = routine ? Math.max(...routine.blocks.map((b) => b.sets)) : 0;

  // Limpia los contadores en pantalla al cambiar de ejercicio. Patrón de React para
  // "ajustar estado cuando cambia un prop": https://react.dev/learn/you-might-not-need-an-effect
  const [prevAnalyzer, setPrevAnalyzer] = useState(analyzer);
  if (analyzer !== prevAnalyzer) {
    setPrevAnalyzer(analyzer);
    setReps([]);
    setSets([]);
    setHud(EMPTY_HUD);
  }

  // Carga el modelo y corre el ciclo de detección mientras la página esté abierta.
  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let lastVideoTime = -1;
    let lastTs = 0;
    let lastHud = 0;

    const tick = () => {
      const v = videoRef.current;
      const cv = canvasRef.current;
      const lmk = landmarkerRef.current;
      const an = analyzerRef.current;
      if (v && cv && lmk && an && modeRef.current !== "idle" && v.readyState >= 2 && v.currentTime !== lastVideoTime) {
        lastVideoTime = v.currentTime;
        if (cv.width !== v.videoWidth || cv.height !== v.videoHeight) {
          cv.width = v.videoWidth;
          cv.height = v.videoHeight;
        }
        // MediaPipe exige marcas de tiempo siempre crecientes.
        const ts = Math.max(performance.now(), lastTs + 1);
        lastTs = ts;
        const result = lmk.detectForVideo(v, ts);
        const pts = result.landmarks[0];
        // En video usamos el tiempo del video para que el tempo sea real.
        const t = modeRef.current === "video" ? v.currentTime * 1000 : ts;
        const frame = pts ? an.update(pts, t, v.videoWidth, v.videoHeight) : (an.idle?.(t) ?? null);
        const ctx = cv.getContext("2d");
        if (ctx) drawPose(ctx, pts, frame);

        if (pts && frame?.engaged) {
          const key = Object.values(frame.angles)[0] ?? 0;
          if (!peakRef.current || key < peakRef.current.key) {
            peakRef.current = { key, landmarks: pts.map((p) => ({ ...p })) };
          }
        }
        const say: string[] = [];
        if (frame?.completedRep) {
          const rep = frame.completedRep;
          const landmarks = peakRef.current?.landmarks ?? pts?.map((p) => ({ ...p }));
          peakRef.current = null;
          if (landmarks && (!bestPoseRef.current || rep.score >= bestPoseRef.current.score)) {
            bestPoseRef.current = {
              landmarks,
              width: v.videoWidth,
              height: v.videoHeight,
              mirrored: modeRef.current === "camera" && facingRef.current === "user",
              name: rep.exerciseName ?? an.name,
              score: rep.score,
            };
          }
          setReps([...an.reps]);
          const prev = an.reps.at(-2);
          // En automático anuncia el ejercicio al cambiar (en circuito ya lo anuncia el circuito).
          const intro =
            !frame.circuit && rep.exerciseName && prev?.exerciseId !== rep.exerciseId ? `${rep.exerciseName}. ` : "";
          const count = rep.kind === "hold" ? `${Math.round(rep.durationMs / 1000)} segundos` : `${rep.index}`;
          say.push(intro + (rep.faults.length && !frame.announce ? `${count}. ${rep.faults[0]}` : count));
          if (onFinishRef.current) {
            const { combo } = scoreXp(an.reps);
            if (combo === 5) say.push("¡Combo por 2!");
            else if (combo === 10) say.push("¡Combo por 3!");
          }
        }
        if (frame?.announce) {
          say.push(frame.announce);
          if (an instanceof CircuitAnalyzer) setSets([...an.sets]);
        }
        if (voiceRef.current && say.length) {
          speak(say.join(". "));
          lastSpokeRef.current = ts;
        } else if (voiceRef.current && liveVoiceRef.current && frame?.engaged && frame.inPosition) {
          // Corrección en vivo: la más grave del cuadro, sin interrumpir ni repetir de más.
          const cue = frame.cues.find((c) => c.level === "bad") ?? frame.cues.find((c) => c.level === "warn");
          const busy = typeof window !== "undefined" && window.speechSynthesis?.speaking;
          const last = lastLiveRef.current;
          if (
            cue &&
            !busy &&
            ts - lastSpokeRef.current > LIVE_GAP_MS &&
            (cue.text !== last.text || ts - last.at > LIVE_REPEAT_MS)
          ) {
            speak(cue.text);
            lastLiveRef.current = { text: cue.text, at: ts };
            lastSpokeRef.current = ts;
          }
        }
        if (frame?.circuit?.phase === "done" && !finishedRef.current && an instanceof CircuitAnalyzer) {
          finishedRef.current = true;
          const result = { reps: [...an.reps], sets: [...an.sets], completed: true, bestPose: bestPoseRef.current };
          // Deja escuchar el cierre antes de cambiar de pantalla.
          setTimeout(() => onFinishRef.current?.(result), 2500);
        }
        if (ts - lastHud > 100) {
          lastHud = ts;
          setHud(
            frame
              ? {
                  inPosition: frame.inPosition,
                  cues: frame.cues,
                  angles: frame.angles,
                  holdMs: frame.holdMs,
                  detected: frame.detected,
                  circuit: frame.circuit,
                }
              : { ...EMPTY_HUD, cues: [{ text: "No se detecta a nadie en la cámara", level: "warn" }] },
          );
        }
      }
      raf = requestAnimationFrame(tick);
    };

    createPoseLandmarker()
      .then((lmk) => {
        if (cancelled) {
          lmk.close();
          return;
        }
        landmarkerRef.current = lmk;
        setStatus("ready");
        raf = requestAnimationFrame(tick);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const changeMode = (m: Mode) => {
    modeRef.current = m;
    setMode(m);
  };

  const resetSession = () => {
    analyzerRef.current?.reset();
    peakRef.current = null;
    bestPoseRef.current = null;
    setReps([]);
    setSets([]);
    setHud(EMPTY_HUD);
    const cv = canvasRef.current;
    cv?.getContext("2d")?.clearRect(0, 0, cv.width, cv.height);
  };

  // Limpia el canvas del esqueleto dibujado al cambiar de ejercicio.
  useEffect(() => {
    const cv = canvasRef.current;
    cv?.getContext("2d")?.clearRect(0, 0, cv.width, cv.height);
  }, [analyzer]);

  const stopSources = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    const v = videoRef.current;
    if (v) {
      v.pause();
      v.srcObject = null;
      v.removeAttribute("src");
      v.load();
    }
  };

  /** Abre la cámara pedida. La trasera sirve para dejar el celular lejos, apuntando al alumno. */
  const openCamera = async (want: Facing) => {
    setError(null);
    stopSources();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: { ideal: want } },
        audio: false,
      });
      // El navegador puede ignorar la preferencia (laptop con una sola cámara).
      const got = stream.getVideoTracks()[0]?.getSettings().facingMode;
      const actual: Facing = got === "environment" ? "environment" : got === "user" ? "user" : want;
      facingRef.current = actual;
      setFacing(actual);
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      v.controls = false;
      await v.play();
      changeMode("camera");
    } catch (e) {
      setError("No se pudo abrir la cámara: " + (e instanceof Error ? e.message : String(e)));
      changeMode("idle");
    }
  };

  const startCamera = async (want: Facing = facingRef.current) => {
    resetSession();
    await openCamera(want);
  };

  /** Cambia de cámara sin perder el conteo ni la rutina en curso. */
  const switchCamera = () => openCamera(facingRef.current === "user" ? "environment" : "user");

  const loadVideo = async (file: File) => {
    setError(null);
    stopSources();
    resetSession();
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const v = videoRef.current!;
    v.src = url;
    v.controls = true;
    changeMode("video");
    try {
      await v.play();
    } catch {
      /* el usuario puede darle play manualmente */
    }
  };

  const nowMs = () => {
    const v = videoRef.current;
    return modeRef.current === "video" && v ? v.currentTime * 1000 : performance.now();
  };

  /** Cierra el sostén en curso, si hay, y regresa el total registrado. */
  const finishHold = () => {
    const an = analyzerRef.current;
    if (!an) return 0;
    if (an.finish?.(nowMs())) setReps([...an.reps]);
    if (an instanceof CircuitAnalyzer) setSets([...an.sets]);
    return an.reps.length;
  };

  /** Botones del circuito: terminar la serie a mano o empezar antes del fin del descanso. */
  const circuitAction = (action: "end" | "skip") => {
    const an = analyzerRef.current;
    if (!(an instanceof CircuitAnalyzer)) return;
    const msg = action === "end" ? an.endSet(nowMs()) : an.skipRest(nowMs());
    setReps([...an.reps]);
    setSets([...an.sets]);
    if (voiceRef.current && msg) speak(msg);
  };

  const downloadCsv = () => {
    const blob = new Blob(["\ufeff" + setsToCsv(sets)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${routine?.id ?? "rutina"}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const endWorkout = () => {
    const an = analyzerRef.current;
    finishHold();
    stopSources();
    changeMode("idle");
    if (an && !finishedRef.current) {
      finishedRef.current = true;
      const sets = an instanceof CircuitAnalyzer ? [...an.sets] : [];
      onFinish?.({ reps: [...an.reps], sets, completed: false, bestPose: bestPoseRef.current });
    }
  };

  const stop = () => {
    finishHold();
    stopSources();
    changeMode("idle");
    setHud(EMPTY_HUD);
  };

  const cycleVoice = () => {
    const next: VoiceMode = voiceMode === "live" ? "count" : voiceMode === "count" ? "off" : "live";
    voiceRef.current = next !== "off";
    liveVoiceRef.current = next === "live";
    if (next === "off" && typeof window !== "undefined") window.speechSynthesis?.cancel();
    setVoiceMode(next);
  };

  const avg = reps.length ? Math.round(reps.reduce((a, r) => a + r.score, 0) / reps.length) : null;
  const faultCounts = new Map<string, number>();
  for (const r of reps) for (const f of r.faults) {
    const key = f.replace(/\s*\(.*\)$/, "");
    faultCounts.set(key, (faultCounts.get(key) ?? 0) + 1);
  }
  // Resumen por ejercicio (modo automático): repeticiones, o segundos si es sostén.
  const byExercise = new Map<string, { name: string; count: number; holdMs: number; hold: boolean }>();
  for (const r of reps) {
    if (!r.exerciseId) continue;
    const e = byExercise.get(r.exerciseId) ?? { name: r.exerciseName ?? r.exerciseId, count: 0, holdMs: 0, hold: r.kind === "hold" };
    e.count++;
    e.holdMs += r.durationMs;
    byExercise.set(r.exerciseId, e);
  }
  const detected = hud.detected;
  const circuit = hud.circuit;
  const game = gamify ? scoreXp(reps) : null;
  const lastSet = sets.at(-1);
  const lastMedal = lastSet ? medalFor(lastSet.score) : null;
  const shownCount = circuit ? circuit.count : detected ? (byExercise.get(detected.id)?.count ?? 0) : reps.length;
  const topFaults = [...faultCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  if (immersive) {
    const resting = circuit?.phase === "rest";
    const holding = hud.holdMs !== undefined;
    const notes = hud.cues.slice(0, 2);
    return (
      <div className="fixed inset-0 z-50 overflow-hidden bg-gradient-to-br from-violeta via-[#4f0533] to-carmesi text-white">
        <div className={`absolute inset-0 ${mode === "camera" && facing === "user" ? "-scale-x-100" : ""}`}>
          <video ref={videoRef} className="absolute inset-0 h-full w-full object-contain" playsInline muted onSeeking={resetSession} />
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
        </div>

        {/* Arriba: ejercicio y meta */}
        <div className="absolute inset-x-0 top-0 z-20 flex items-start gap-3 bg-gradient-to-b from-black/80 to-transparent p-4 pb-10">
          {menu}
          <div className="min-w-0 flex-1">
            {!circuit && (
              <>
                {(title || detected) && (
                  <div className="truncate text-2xl font-black text-turquesa">{detected?.name ?? title}</div>
                )}
                {mode !== "idle" && reps.length === 0 && (
                  <div className="text-sm text-zinc-200">{EXERCISE_REGISTRY[exerciseId]?.start}</div>
                )}
              </>
            )}
            {circuit && (
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                {circuit.blocks > 1 && `${circuit.blockName} · `}
                {circuit.setLabel} {circuit.round}/{circuit.rounds}
                {circuit.steps > 1 && ` · ${circuit.step}/${circuit.steps}`}
              </div>
            )}
            {circuit && !resting && circuit.phase !== "done" && (
              <>
                <div className="truncate text-2xl font-black text-turquesa">{circuit.name}</div>
                <div className="text-sm text-zinc-200">🎯 {circuit.target}</div>
              </>
            )}
          </div>
          {game && mode !== "idle" && (
            <div className="rounded-2xl bg-grafito/60 px-3 py-1 text-right backdrop-blur">
              <div className="text-lg font-black tabular-nums text-dorado">⚡{game.xp}</div>
              {game.combo >= 2 && <div className="text-sm font-bold text-dorado">🔥 ×{game.multiplier}</div>}
            </div>
          )}
          {onExit && (
            <button
              type="button"
              onClick={() => {
                if (reps.length === 0 || confirm("¿Salir sin guardar este entrenamiento?")) {
                  stopSources();
                  changeMode("idle");
                  onExit();
                }
              }}
              aria-label="Salir"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-grafito/60 text-xl backdrop-blur"
            >
              ✕
            </button>
          )}
        </div>

        {/* Notas en vivo */}
        {mode !== "idle" && !resting && notes.length > 0 && (
          <div className="pointer-events-none absolute inset-x-4 top-32 flex flex-col items-center gap-2">
            {notes.map((c) => (
              <div key={c.text} className={`rounded-2xl border px-4 py-2 text-center text-lg font-bold backdrop-blur ${CUE_STYLE[c.level]}`}>
                {c.text}
              </div>
            ))}
          </div>
        )}

        {/* Contador grande */}
        {mode !== "idle" && !resting && circuit?.phase !== "done" && !circuit?.manual && (
          <div className="pointer-events-none absolute bottom-32 left-4 rounded-3xl bg-grafito/55 px-5 py-2 backdrop-blur">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300">{holding ? "Tiempo" : "Reps"}</div>
            <div className="text-7xl font-black tabular-nums leading-none">
              {holding ? `${((hud.holdMs ?? 0) / 1000).toFixed(0)}s` : shownCount}
            </div>
          </div>
        )}

        {/* Descanso */}
        {mode !== "idle" && resting && circuit && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-grafito/75 p-6 text-center">
            {gamify && lastSet && (
              <div className="text-2xl font-bold">
                {lastMedal ? `${MEDAL_INFO[lastMedal].emoji} ${MEDAL_INFO[lastMedal].label}` : "✅ Serie lista"}
                {lastSet.score !== null && <span className="text-zinc-400"> · {lastSet.score}</span>}
              </div>
            )}
            <div className="text-sm font-semibold uppercase tracking-widest text-zinc-400">Descanso</div>
            <div className="text-8xl font-black tabular-nums">{clock(circuit.restLeftMs ?? 0)}</div>
            <div className="text-lg text-zinc-300">Sigue</div>
            <div className="text-3xl font-black text-turquesa">{circuit.next?.name}</div>
            <div className="text-zinc-300">{circuit.next?.target}</div>
          </div>
        )}

        {/* Modo análisis: calificación de la última repetición */}
        {mode !== "idle" && !circuit && reps.length > 0 && (
          <div className="pointer-events-none absolute bottom-32 right-4 max-w-[55%] rounded-3xl bg-grafito/55 px-4 py-2 text-right backdrop-blur">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300">Última · técnica</div>
            <div className={`text-5xl font-black tabular-nums leading-none ${scoreColor(reps.at(-1)!.score)}`}>
              {reps.at(-1)!.score}
            </div>
            <div className="mt-1 text-sm text-zinc-200">{reps.at(-1)!.faults[0] ?? "✨ Técnica limpia"}</div>
          </div>
        )}

        {circuit?.phase === "done" && mode !== "idle" && (
          <div className="absolute inset-0 flex items-center justify-center bg-grafito/75 text-4xl font-black">🏆 ¡Terminaste!</div>
        )}

        {/* Antes de abrir la cámara */}
        {mode === "idle" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6 text-center">
            {status === "loading" && <p className="animate-pulse text-xl text-zinc-300">Preparando la detección…</p>}
            {status === "error" && <p className="text-rojo">No se pudo cargar el modelo.</p>}
            {status === "ready" && (
              <>
                <p className="text-2xl font-black">¿Con qué cámara?</p>
                <p className="text-zinc-400">Celular a 2–3 m, viendo tu perfil, cuerpo completo</p>
                <div className="grid w-full max-w-md grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => startCamera("user")}
                    className="flex flex-col items-center gap-2 rounded-3xl border-2 border-white/10 bg-zinc-900/80 py-8 active:scale-95"
                  >
                    <span className="text-5xl">🤳</span>
                    <span className="text-lg font-bold">Frontal</span>
                    <span className="text-xs text-zinc-400">Te ves en pantalla</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startCamera("environment")}
                    className="flex flex-col items-center gap-2 rounded-3xl border-2 border-white/10 bg-zinc-900/80 py-8 active:scale-95"
                  >
                    <span className="text-5xl">📷</span>
                    <span className="text-lg font-bold">Trasera</span>
                    <span className="text-xs text-zinc-400">Mejor calidad</span>
                  </button>
                </div>
              </>
            )}
            {error && <p className="text-sm text-rojo">{error}</p>}
          </div>
        )}

        {/* Botones */}
        {mode !== "idle" && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-end justify-around bg-gradient-to-t from-black/80 to-transparent px-4 pb-6 pt-10">
            <RoundButton icon="🔄" label="Cámara" onClick={switchCamera} />
            <RoundButton icon={VOICE_ICON[voiceMode]} label={`Voz: ${VOICE_LABEL[voiceMode]}`} onClick={cycleVoice} />
            {!circuit ? (
              <RoundButton icon="↺" label="Reiniciar" onClick={resetSession} />
            ) : resting ? (
              <RoundButton icon="▶️" label="Empezar ya" primary disabled={!circuit?.canSkip} onClick={() => circuitAction("skip")} />
            ) : (
              <RoundButton
                icon="✅"
                label="Terminé serie"
                primary
                disabled={circuit?.phase !== "work"}
                onClick={() => circuitAction("end")}
              />
            )}
            {onFinish && <RoundButton icon="🏁" label="Terminar" onClick={endWorkout} />}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      {/* Escenario de video */}
      <section className="flex flex-col gap-3">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-grafito">
          <div className={`absolute inset-0 ${mode === "camera" && facing === "user" ? "-scale-x-100" : ""}`}>
            <video
              ref={videoRef}
              className="absolute inset-0 h-full w-full object-contain"
              playsInline
              muted
              onSeeking={resetSession}
              onEnded={() => {
                const total = finishHold();
                if (voiceRef.current && total) speak(`Terminaste. ${total} ${total === 1 ? "registro" : "registros"}.`);
              }}
            />
            <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
          </div>

          {mode === "idle" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-zinc-400">
              {status === "loading" && <p className="animate-pulse">Cargando modelo de detección de pose…</p>}
              {status === "ready" && <p>Abre la cámara o sube un video de tu rutina para empezar.</p>}
              {status === "error" && <p className="text-rojo">No se pudo cargar el modelo.</p>}
            </div>
          )}

          {mode !== "idle" && game && (
            <div className="pointer-events-none absolute bottom-3 left-3 flex items-end gap-3">
              <div className="rounded-xl bg-grafito/60 px-4 py-2 backdrop-blur">
                <div className="text-xs uppercase tracking-wider text-zinc-400">XP</div>
                <div className="text-2xl font-bold tabular-nums text-dorado">⚡ {game.xp}</div>
              </div>
              {game.combo >= 2 && (
                <div
                  key={game.combo}
                  className="animate-[pulse_0.6s_ease-out_1] rounded-xl bg-dorado/90 px-4 py-2 text-black"
                >
                  <div className="text-xs font-semibold uppercase tracking-wider">Combo {game.combo}</div>
                  <div className="text-2xl font-black">×{game.multiplier}</div>
                </div>
              )}
            </div>
          )}

          {mode !== "idle" && circuit && (
            <div className="pointer-events-none absolute right-3 top-3 max-w-[60%] rounded-xl bg-grafito/60 px-4 py-2 text-right backdrop-blur">
              <div className="text-xs uppercase tracking-wider text-zinc-400">
                {circuit.blocks > 1 && `${circuit.blockName} · `}
                {circuit.setLabel} {circuit.round}/{circuit.rounds}
                {circuit.steps > 1 && ` · Ejercicio ${circuit.step}/${circuit.steps}`}
              </div>
              {circuit.phase === "work" && (
                <>
                  <div className="text-lg font-semibold text-turquesa">{circuit.name}</div>
                  <div className="text-sm text-zinc-300">Meta: {circuit.target}</div>
                </>
              )}
              {circuit.phase === "rest" && (
                <>
                  {gamify && lastSet && (
                    <div className="mb-1 text-sm">
                      {lastMedal ? (
                        <span className="font-semibold">
                          {MEDAL_INFO[lastMedal].emoji} {MEDAL_INFO[lastMedal].label} · {lastSet.score}
                        </span>
                      ) : (
                        <span className="text-zinc-400">Serie lista{lastSet.score !== null ? ` · ${lastSet.score}` : ""}</span>
                      )}
                    </div>
                  )}
                  <div className="text-sm text-zinc-400">Descanso</div>
                  <div className="text-5xl font-bold tabular-nums">{clock(circuit.restLeftMs ?? 0)}</div>
                  <div className="text-sm text-zinc-300">
                    Sigue: <span className="font-semibold text-turquesa">{circuit.next?.name}</span> · {circuit.next?.target}
                  </div>
                </>
              )}
              {circuit.phase === "done" && <div className="text-lg font-semibold text-turquesa">¡Rutina terminada!</div>}
            </div>
          )}

          {mode !== "idle" && circuit?.phase !== "rest" && circuit?.phase !== "done" && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-grafito/60 px-4 py-2 backdrop-blur">
              {exerciseId === "auto" && (
                <div className={`text-sm font-semibold ${detected ? "text-turquesa" : "text-zinc-400"}`}>
                  {detected?.name ?? "Detectando…"}
                </div>
              )}
              <div className="text-xs uppercase tracking-wider text-zinc-400">
                {hud.holdMs !== undefined ? "Tiempo" : "Reps"}
              </div>
              <div className="text-4xl font-bold tabular-nums">
                {hud.holdMs !== undefined ? `${(hud.holdMs / 1000).toFixed(1)} s` : shownCount}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => startCamera()}
            disabled={status !== "ready"}
            className="rounded-lg bg-turquesa px-4 py-2 font-semibold text-grafito transition hover:bg-turquesa-claro disabled:opacity-40"
          >
            {mode === "camera" ? "Reiniciar cámara" : "Abrir cámara"}
          </button>
          <label
            className={`cursor-pointer rounded-lg border border-azul-claro bg-azul px-4 py-2 font-semibold transition hover:bg-azul-claro ${status !== "ready" ? "pointer-events-none opacity-40" : ""}`}
          >
            Subir video
            <input
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadVideo(f);
                e.target.value = "";
              }}
            />
          </label>
          {onFinish && (mode !== "idle" || reps.length > 0) && (
            <button onClick={endWorkout} className="rounded-lg border border-azul-claro bg-azul px-4 py-2 hover:bg-azul-claro">
              Terminar entrenamiento
            </button>
          )}
          {mode !== "idle" && (
            <>
              {circuit?.phase === "work" && (
                <button
                  onClick={() => circuitAction("end")}
                  className="rounded-lg bg-turquesa px-4 py-2 font-semibold text-grafito hover:bg-turquesa-claro"
                >
                  Terminar serie
                </button>
              )}
              {circuit?.phase === "rest" && (
                <button
                  onClick={() => circuitAction("skip")}
                  disabled={!circuit.canSkip}
                  title={circuit.canSkip ? undefined : "Aún no se cumple el descanso mínimo"}
                  className="rounded-lg bg-turquesa px-4 py-2 font-semibold text-grafito hover:bg-turquesa-claro disabled:opacity-40"
                >
                  Empezar ya
                </button>
              )}
              <button
                onClick={() => {
                  if (!routine || confirm(`¿Reiniciar «${routine.name}» desde el principio?`)) resetSession();
                }}
                className="rounded-lg border border-azul-claro bg-azul px-4 py-2 hover:bg-azul-claro"
              >
                {routine ? "Reiniciar rutina" : "Reiniciar conteo"}
              </button>
              <button onClick={stop} className="rounded-lg border border-azul-claro bg-azul px-4 py-2 hover:bg-azul-claro">
                Detener
              </button>
            </>
          )}
          {mode === "camera" && (
            <button
              onClick={switchCamera}
              className="rounded-lg border border-azul-claro bg-azul px-3 py-2 text-sm hover:bg-azul-claro"
              title="Cambiar entre cámara frontal y trasera"
            >
              🔄 {facing === "user" ? "Usar trasera" : "Usar frontal"}
            </button>
          )}
          <button
            onClick={cycleVoice}
            className="ml-auto rounded-lg border border-azul-claro bg-azul px-3 py-2 text-sm hover:bg-azul-claro"
            title="En vivo: te corrige mientras te mueves · Solo conteo · Apagada"
          >
            🔊 Voz: {VOICE_LABEL[voiceMode]}
          </button>
        </div>
        {error && <p className="text-sm text-rojo">{error}</p>}
      </section>

      {/* Panel lateral */}
      <aside className="flex flex-col gap-4">
        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">En vivo</h2>
          <div className="flex min-h-12 flex-col gap-2">
            {hud.cues.length === 0 ? (
              <p className="text-sm text-zinc-500">Esperando…</p>
            ) : (
              hud.cues.map((c) => (
                <div key={c.text} className={`rounded-lg border px-3 py-2 text-sm font-medium ${CUE_STYLE[c.level]}`}>
                  {c.text}
                </div>
              ))
            )}
          </div>
          {hud.inPosition && (
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              {Object.entries(hud.angles).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-grafito/40 py-2">
                  <dt className="text-xs capitalize text-zinc-400">{k}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{Math.round(v)}°</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {routine && (
          <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{routine.name}</h2>
              {sets.length > 0 && (
                <button onClick={downloadCsv} className="rounded-lg border border-azul-claro bg-azul px-2 py-1 text-xs hover:bg-azul-claro">
                  Descargar CSV
                </button>
              )}
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-zinc-400">
                  <th className="text-left font-normal">Ejercicio</th>
                  {Array.from({ length: maxSets }, (_, r) => (
                    <th key={r} className="w-12 text-right font-normal">
                      {routine.blocks[0].setLabel[0]}
                      {r + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {routine.blocks.flatMap((b, bi) => [
                  ...(routine.blocks.length > 1
                    ? [
                        <tr key={`b${bi}`}>
                          <td colSpan={maxSets + 1} className="pt-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                            {b.name}
                          </td>
                        </tr>,
                      ]
                    : []),
                  ...b.steps.map((s, i) => (
                    <tr
                      key={`${bi}-${s.id}`}
                      className={
                        circuit?.phase === "work" && circuit.block === bi + 1 && circuit.step === i + 1
                          ? "text-turquesa"
                          : undefined
                      }
                    >
                      <td className="py-0.5 pr-2">{s.name}</td>
                      {Array.from({ length: maxSets }, (_, r) => {
                        const set = sets.find((x) => x.block === bi + 1 && x.round === r + 1 && x.step === i + 1);
                        const label = !set
                          ? null
                          : set.manual
                            ? "✓"
                            : s.holdS !== undefined
                              ? `${Math.round(set.holdMs / 1000)}s`
                              : set.holdMs
                                ? `${set.reps}+${Math.round(set.holdMs / 1000)}s`
                                : `${set.reps}`;
                        return (
                          <td key={r} className="text-right tabular-nums" title={set?.faults.join(", ")}>
                            {set ? (
                              <span className={set.score === null ? "text-zinc-500" : scoreColor(set.score)}>{label}</span>
                            ) : (
                              <span className="text-zinc-600">{r < b.sets ? "·" : ""}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-zinc-500">
              Reps (o segundos) por serie; «+Ns» es la isometría abajo. El color es la calificación.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">Sesión</h2>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg bg-grafito/40 py-3">
              <div className="text-xs text-zinc-400">Repeticiones</div>
              <div className="text-3xl font-bold tabular-nums">{reps.length}</div>
            </div>
            <div className="rounded-lg bg-grafito/40 py-3">
              <div className="text-xs text-zinc-400">Calificación</div>
              <div className={`text-3xl font-bold tabular-nums ${avg === null ? "" : scoreColor(avg)}`}>
                {avg ?? "—"}
              </div>
            </div>
          </div>
          {byExercise.size > 0 && !routine && (
            <ul className="mt-3 space-y-1 text-sm">
              {[...byExercise].map(([id, e]) => (
                <li key={id} className="flex justify-between">
                  <span>{e.name}</span>
                  <span className="text-zinc-400 tabular-nums">
                    {e.hold ? `${Math.round(e.holdMs / 1000)} s` : `${e.count} reps`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {topFaults.length > 0 && (
            <div className="mt-3">
              <div className="mb-1 text-xs text-zinc-400">Errores más frecuentes</div>
              <ul className="space-y-1 text-sm">
                {topFaults.map(([f, n]) => (
                  <li key={f} className="flex justify-between">
                    <span>{f}</span>
                    <span className="text-zinc-400 tabular-nums">
                      {n}/{reps.length}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">Repeticiones</h2>
          {reps.length === 0 ? (
            <p className="text-sm text-zinc-500">Aún no hay repeticiones.</p>
          ) : (
            <ol className="space-y-2">
              {[...reps].reverse().map((r, i) => (
                <li key={reps.length - i} className="rounded-lg bg-grafito/40 px-3 py-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm text-zinc-400">
                      {r.exerciseName ? `${r.exerciseName} ` : ""}#{r.index} · {(r.durationMs / 1000).toFixed(1)} s
                    </span>
                    <span className={`text-lg font-bold tabular-nums ${scoreColor(r.score)}`}>{r.score}</span>
                  </div>
                  {r.faults.length > 0 ? (
                    <ul className="mt-1 list-inside list-disc text-xs text-zinc-300">
                      {r.faults.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-turquesa">Técnica limpia</p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}
