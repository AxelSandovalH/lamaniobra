"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { createPoseLandmarker } from "@/lib/pose/landmarker";
import { drawPose } from "@/lib/pose/draw";
import { EXERCISE_REGISTRY, type ExerciseId } from "@/lib/exercises/registry";
import type { Cue, RepResult } from "@/lib/exercises/types";

type Status = "loading" | "ready" | "error";
type Mode = "idle" | "camera" | "video";

interface Hud {
  inPosition: boolean;
  cues: Cue[];
  angles: Record<string, number>;
  holdMs?: number;
  detected?: { id: string; name: string } | null;
}

const EMPTY_HUD: Hud = { inPosition: false, cues: [], angles: {} };

const CUE_STYLE: Record<Cue["level"], string> = {
  ok: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  warn: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  bad: "bg-red-500/15 text-red-300 border-red-500/40",
};

function scoreColor(s: number) {
  if (s >= 85) return "text-emerald-400";
  if (s >= 65) return "text-amber-400";
  return "text-red-400";
}

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "es-MX";
  u.rate = 1.1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export default function Trainer({ exerciseId }: { exerciseId: ExerciseId }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const analyzerRef = useRef<ReturnType<(typeof EXERCISE_REGISTRY)[ExerciseId]["create"]> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const modeRef = useRef<Mode>("idle");
  const voiceRef = useRef(true);

  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("idle");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [reps, setReps] = useState<RepResult[]>([]);
  const [voice, setVoice] = useState(true);

  // Un analizador nuevo por ejercicio; el ciclo de detección (más abajo) lo lee vía
  // analyzerRef, sincronizado en un efecto aparte para no tocar refs durante el render.
  const analyzer = useMemo(() => EXERCISE_REGISTRY[exerciseId].create(), [exerciseId]);
  useEffect(() => {
    analyzerRef.current = analyzer;
  }, [analyzer]);

  // Limpia los contadores en pantalla al cambiar de ejercicio. Patrón de React para
  // "ajustar estado cuando cambia un prop": https://react.dev/learn/you-might-not-need-an-effect
  const [prevExerciseId, setPrevExerciseId] = useState(exerciseId);
  if (exerciseId !== prevExerciseId) {
    setPrevExerciseId(exerciseId);
    setReps([]);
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
        const frame = pts ? an.update(pts, t, v.videoWidth, v.videoHeight) : null;
        const ctx = cv.getContext("2d");
        if (ctx) drawPose(ctx, pts, frame);

        if (frame?.completedRep) {
          const rep = frame.completedRep;
          setReps([...an.reps]);
          if (voiceRef.current) {
            const prev = an.reps.at(-2);
            // En automático anuncia el ejercicio al cambiar.
            const intro = rep.exerciseName && prev?.exerciseId !== rep.exerciseId ? `${rep.exerciseName}. ` : "";
            const count = rep.kind === "hold" ? `${Math.round(rep.durationMs / 1000)} segundos` : `${rep.index}`;
            speak(intro + (rep.faults.length ? `${count}. ${rep.faults[0]}` : count));
          }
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
    setReps([]);
    setHud(EMPTY_HUD);
    const cv = canvasRef.current;
    cv?.getContext("2d")?.clearRect(0, 0, cv.width, cv.height);
  };

  // Limpia el canvas del esqueleto dibujado al cambiar de ejercicio.
  useEffect(() => {
    const cv = canvasRef.current;
    cv?.getContext("2d")?.clearRect(0, 0, cv.width, cv.height);
  }, [exerciseId]);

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

  const startCamera = async () => {
    setError(null);
    stopSources();
    resetSession();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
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

  /** Cierra el sostén en curso, si hay, y regresa el total registrado. */
  const finishHold = () => {
    const an = analyzerRef.current;
    if (!an) return 0;
    const v = videoRef.current;
    const now = modeRef.current === "video" && v ? v.currentTime * 1000 : performance.now();
    if (an.finish?.(now)) setReps([...an.reps]);
    return an.reps.length;
  };

  const stop = () => {
    finishHold();
    stopSources();
    changeMode("idle");
    setHud(EMPTY_HUD);
  };

  const toggleVoice = () => {
    voiceRef.current = !voiceRef.current;
    setVoice(voiceRef.current);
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
  const shownCount = detected ? (byExercise.get(detected.id)?.count ?? 0) : reps.length;
  const topFaults = [...faultCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      {/* Escenario de video */}
      <section className="flex flex-col gap-3">
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
          <div className={`absolute inset-0 ${mode === "camera" ? "-scale-x-100" : ""}`}>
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
              {status === "error" && <p className="text-red-400">No se pudo cargar el modelo.</p>}
            </div>
          )}

          {mode !== "idle" && (
            <div className="pointer-events-none absolute left-3 top-3 rounded-xl bg-black/60 px-4 py-2 backdrop-blur">
              {exerciseId === "auto" && (
                <div className={`text-sm font-semibold ${detected ? "text-lime-400" : "text-zinc-400"}`}>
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
            onClick={startCamera}
            disabled={status !== "ready"}
            className="rounded-lg bg-lime-400 px-4 py-2 font-semibold text-black transition hover:bg-lime-300 disabled:opacity-40"
          >
            {mode === "camera" ? "Reiniciar cámara" : "Abrir cámara"}
          </button>
          <label
            className={`cursor-pointer rounded-lg border border-white/15 px-4 py-2 font-semibold transition hover:bg-white/5 ${status !== "ready" ? "pointer-events-none opacity-40" : ""}`}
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
          {mode !== "idle" && (
            <>
              <button onClick={resetSession} className="rounded-lg border border-white/15 px-4 py-2 hover:bg-white/5">
                Reiniciar conteo
              </button>
              <button onClick={stop} className="rounded-lg border border-white/15 px-4 py-2 hover:bg-white/5">
                Detener
              </button>
            </>
          )}
          <button
            onClick={toggleVoice}
            className="ml-auto rounded-lg border border-white/15 px-3 py-2 text-sm hover:bg-white/5"
            aria-pressed={voice}
          >
            Voz: {voice ? "activada" : "apagada"}
          </button>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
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
                <div key={k} className="rounded-lg bg-black/40 py-2">
                  <dt className="text-xs capitalize text-zinc-400">{k}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{Math.round(v)}°</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">Sesión</h2>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg bg-black/40 py-3">
              <div className="text-xs text-zinc-400">Repeticiones</div>
              <div className="text-3xl font-bold tabular-nums">{reps.length}</div>
            </div>
            <div className="rounded-lg bg-black/40 py-3">
              <div className="text-xs text-zinc-400">Calificación</div>
              <div className={`text-3xl font-bold tabular-nums ${avg === null ? "" : scoreColor(avg)}`}>
                {avg ?? "—"}
              </div>
            </div>
          </div>
          {byExercise.size > 0 && (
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
              {[...reps].reverse().map((r) => (
                <li key={`${r.exerciseId ?? exerciseId}-${r.index}`} className="rounded-lg bg-black/40 px-3 py-2">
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
                    <p className="mt-1 text-xs text-emerald-400">Técnica limpia</p>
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
