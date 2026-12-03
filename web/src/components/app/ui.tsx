"use client";

import type { ReactNode } from "react";

/** Marcador del logo: reemplazar por el logo definitivo (SVG o imagen) cuando exista. */
export function Logo({ size = 120 }: { size?: number }) {
  return (
    <div
      className="flex items-center justify-center rounded-[28%] bg-lime-400 font-black tracking-tighter text-black shadow-[0_0_60px_rgba(163,230,53,0.35)]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-label="La Maniobra"
    >
      LM
    </div>
  );
}

/** Pantalla completa sin scroll. */
export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <main className={`mx-auto flex h-dvh w-full max-w-3xl flex-col gap-4 overflow-hidden px-4 py-4 sm:px-6 ${className}`}>
      {children}
    </main>
  );
}

export function TopBar({ onBack, progress, xp, right }: { onBack?: () => void; progress?: number; xp?: number; right?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      {onBack ? (
        <button onClick={onBack} className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 text-xl" aria-label="Regresar">
          ←
        </button>
      ) : (
        <span className="w-11" />
      )}
      <div className="flex-1">
        {progress !== undefined && (
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-lime-400 transition-all" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
      </div>
      {right}
      {xp !== undefined && <span className="rounded-full bg-zinc-900 px-3 py-1 text-sm text-zinc-300">⚡ {xp}</span>}
    </header>
  );
}

export function Title({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="text-center">
      <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-1 text-zinc-400">{subtitle}</p>}
    </div>
  );
}

/** Botón grande de opción: ocupa su celda de la cuadrícula. */
export function Option({
  title,
  hint,
  emoji,
  selected,
  onClick,
  compact,
}: {
  title: string;
  hint?: string;
  emoji?: string;
  selected?: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex h-full min-h-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-3xl border-2 p-2 text-center transition active:scale-[0.98] ${
        selected
          ? "border-lime-400 bg-lime-400/15 text-white"
          : "border-white/10 bg-zinc-900/70 text-zinc-100 hover:border-white/30 hover:bg-zinc-800/70"
      }`}
    >
      {emoji && <span className={compact ? "text-4xl" : "text-5xl sm:text-6xl"}>{emoji}</span>}
      <span className={`font-black leading-tight ${compact ? "text-base" : "text-xl sm:text-2xl"}`}>{title}</span>
      {hint && <span className="text-xs leading-tight text-zinc-400 sm:text-sm">{hint}</span>}
    </button>
  );
}

/** Cuadrícula que reparte el alto disponible entre sus botones. */
export function Grid({ cols = 2, children }: { cols?: 1 | 2 | 3; children: ReactNode }) {
  const c = cols === 3 ? "grid-cols-3" : cols === 1 ? "grid-cols-1" : "grid-cols-2";
  return <div className={`grid min-h-0 flex-1 auto-rows-fr gap-3 ${c}`}>{children}</div>;
}

export function PrimaryButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-2xl bg-lime-400 py-4 text-2xl font-black text-black transition hover:bg-lime-300 active:scale-[0.99] disabled:opacity-40"
    >
      {children}
    </button>
  );
}
