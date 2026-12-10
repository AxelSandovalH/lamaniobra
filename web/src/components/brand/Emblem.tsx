import { useId } from "react";
import { EMBLEM_PARTS, EXTENT, GEM_RADIUS, partToPath } from "./geometry";

const PATHS = EMBLEM_PARTS.map(partToPath);

/** Facetas de la gema: un octágono con tabla central. */
function gemFacets(r: number) {
  const pt = (i: number, rr: number) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    return [+(Math.cos(a) * rr).toFixed(2), +(Math.sin(a) * rr).toFixed(2)] as const;
  };
  const outer = Array.from({ length: 8 }, (_, i) => pt(i, r));
  const table = Array.from({ length: 8 }, (_, i) => pt(i, r * 0.5));
  return { outer, table };
}
const GEM = gemFacets(GEM_RADIUS);
const poly = (pts: readonly (readonly [number, number])[]) => pts.map((p) => p.join(",")).join(" ");

/**
 * Logo estático 2D de La Maniobra: flor de 4 pétalos cardinales picudos y 4 diagonales
 * redondeados dentro de un círculo, con una gema morada al centro.
 */
export function Emblem({
  size = 120,
  color = "var(--color-dorado)",
  glow = true,
  className = "",
}: {
  size?: number;
  color?: string;
  glow?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${-EXTENT} ${-EXTENT} ${EXTENT * 2} ${EXTENT * 2}`}
      role="img"
      aria-label="La Maniobra"
      className={className}
      style={glow ? { filter: "drop-shadow(0 0 10px rgba(230,194,0,0.35))" } : undefined}
    >
      <defs>
        <radialGradient id={`${id}g`} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#e9d4ff" />
          <stop offset="30%" stopColor="#a855f7" />
          <stop offset="75%" stopColor="#5b16a8" />
          <stop offset="100%" stopColor="#2a0650" />
        </radialGradient>
      </defs>
      {PATHS.map((d, i) => (
        <path key={i} d={d} fill={color} fillRule="evenodd" stroke="rgba(0,0,0,0.35)" strokeWidth={0.6} />
      ))}
      {/* Gema */}
      <polygon points={poly(GEM.outer)} fill={`url(#${id}g)`} stroke="#1c0236" strokeWidth={0.8} />
      {GEM.outer.map((p, i) => (
        <line key={i} x1={p[0]} y1={p[1]} x2={GEM.table[i][0]} y2={GEM.table[i][1]} stroke="rgba(255,255,255,0.35)" strokeWidth={0.5} />
      ))}
      <polygon points={poly(GEM.table)} fill="rgba(200,150,255,0.35)" stroke="rgba(255,255,255,0.5)" strokeWidth={0.5} />
      <circle cx={-3.5} cy={-4} r={2} fill="white" opacity={0.85} />
    </svg>
  );
}
