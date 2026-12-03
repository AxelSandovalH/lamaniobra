import { BODY_CONNECTIONS, type Landmark } from "../pose/landmarks";
import type { Medal } from "./game";

/**
 * Tarjeta para stories (1080×1920), estilo Strava: el esqueleto de tu mejor repetición
 * hace el papel del mapa de la ruta. Versión con fondo o transparente (para ponerla
 * encima de una foto o video propio).
 */

export const STORY_W = 1080;
export const STORY_H = 1920;
const LIME = "#a3e635";
const MIN_VIS = 0.3;

export interface BestPose {
  landmarks: Landmark[];
  /** Tamaño del video, para respetar la proporción. */
  width: number;
  height: number;
  /** La cámara se ve en espejo: la tarjeta lo respeta. */
  mirrored: boolean;
  name: string;
  score: number;
}

export interface StoryData {
  title: string;
  emoji: string;
  dateIso: string;
  xp: number;
  avgScore: number | null;
  reps: number;
  holdMs: number;
  maxCombo: number;
  medals: Record<Medal, number>;
  completed: boolean;
  pose: BestPose | null;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Puntos del cuerpo (sin cara) en píxeles de la tarjeta, centrados y escalados para caber en `box`. */
export function fitPose(pose: BestPose, box: Box): (({ x: number; y: number } | null)[]) {
  const pts = pose.landmarks.map((p, i) =>
    i >= 11 && p.visibility >= MIN_VIS ? { x: (pose.mirrored ? 1 - p.x : p.x) * pose.width, y: p.y * pose.height } : null,
  );
  const vis = pts.filter((p): p is { x: number; y: number } => !!p);
  if (vis.length < 4) return pts.map(() => null);
  const minX = Math.min(...vis.map((p) => p.x));
  const maxX = Math.max(...vis.map((p) => p.x));
  const minY = Math.min(...vis.map((p) => p.y));
  const maxY = Math.max(...vis.map((p) => p.y));
  const s = Math.min(box.w / Math.max(1, maxX - minX), box.h / Math.max(1, maxY - minY));
  const ox = box.x + (box.w - (maxX - minX) * s) / 2;
  const oy = box.y + (box.h - (maxY - minY) * s) / 2;
  return pts.map((p) => (p ? { x: ox + (p.x - minX) * s, y: oy + (p.y - minY) * s } : null));
}

function dateLabel(iso: string) {
  return new Date(iso).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
}

export function drawStory(ctx: CanvasRenderingContext2D, d: StoryData, transparent: boolean) {
  const W = STORY_W;
  const H = STORY_H;
  ctx.clearRect(0, 0, W, H);

  if (!transparent) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#09090b");
    g.addColorStop(1, "#141f06");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, 760, 50, W / 2, 760, 620);
    glow.addColorStop(0, "rgba(163,230,53,0.18)");
    glow.addColorStop(1, "rgba(163,230,53,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // En transparente, sombra para que se lea sobre cualquier foto.
  ctx.shadowColor = transparent ? "rgba(0,0,0,0.6)" : "transparent";
  ctx.shadowBlur = transparent ? 18 : 0;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const font = (weight: number, px: number) => `${weight} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  ctx.fillStyle = LIME;
  ctx.font = font(800, 40);
  ctx.letterSpacing = "12px";
  ctx.fillText("LA MANIOBRA", W / 2, 150);
  ctx.letterSpacing = "0px";

  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, 64);
  ctx.fillText(`${d.emoji} ${d.title}`, W / 2, 250);
  ctx.fillStyle = "#d4d4d8";
  ctx.font = font(500, 36);
  ctx.fillText(dateLabel(d.dateIso), W / 2, 310);

  // Esqueleto de la mejor repetición.
  const box: Box = { x: 140, y: 380, w: W - 280, h: 760 };
  const pts = d.pose ? fitPose(d.pose, box) : [];
  if (pts.some(Boolean)) {
    ctx.strokeStyle = LIME;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 22;
    for (const [a, b] of BODY_CONNECTIONS) {
      const p = pts[a];
      const q = pts[b];
      if (!p || !q) continue;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffffff";
    for (const p of pts.slice(11, 29)) {
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#d4d4d8";
    ctx.font = font(600, 36);
    ctx.fillText(`Mejor repetición · ${d.pose!.name} · ${d.pose!.score}`, W / 2, 1200);
  } else {
    ctx.font = font(400, 360);
    ctx.fillText(d.completed ? "🏆" : "💪", W / 2, 900);
  }

  ctx.fillStyle = LIME;
  ctx.font = font(900, 160);
  ctx.fillText(`+${d.xp} XP`, W / 2, 1400);

  const stats: [string, string][] = [
    [d.avgScore === null ? "—" : `${d.avgScore}`, "técnica"],
    d.reps > 0 || d.holdMs === 0 ? [`${d.reps}`, "repeticiones"] : [`${Math.round(d.holdMs / 1000)} s`, "en sostén"],
    [`×${d.maxCombo}`, "mejor combo"],
  ];
  stats.forEach(([value, label], i) => {
    const x = (W / 6) * (1 + 2 * i);
    ctx.fillStyle = "#ffffff";
    ctx.font = font(800, 96);
    ctx.fillText(value, x, 1570);
    ctx.fillStyle = "#a1a1aa";
    ctx.font = font(500, 34);
    ctx.fillText(label, x, 1620);
  });

  const medals = (["oro", "plata", "bronce"] as Medal[])
    .map((m) => `${{ oro: "🥇", plata: "🥈", bronce: "🥉" }[m]} ×${d.medals[m]}`)
    .join("    ");
  ctx.fillStyle = "#ffffff";
  ctx.font = font(700, 60);
  ctx.fillText(medals, W / 2, 1750);

  ctx.fillStyle = "#a1a1aa";
  ctx.font = font(500, 30);
  ctx.fillText("Técnica medida con IA", W / 2, 1850);
}

export function renderStory(d: StoryData, transparent: boolean): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Canvas no disponible"));
  drawStory(ctx, d, transparent);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo crear la imagen"))), "image/png"),
  );
}

/**
 * Abre el menú de compartir del sistema (en el celular aparece Instagram → Historia).
 * Si el navegador no puede compartir archivos, descarga la imagen. Regresa qué hizo.
 */
export async function shareStory(blob: Blob, transparent: boolean): Promise<"shared" | "downloaded" | "cancelled"> {
  const name = `la-maniobra${transparent ? "-transparente" : ""}.png`;
  const file = new File([blob], name, { type: "image/png" });
  if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Mi entrenamiento en La Maniobra" });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      // Otro error: cae a descargar.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
