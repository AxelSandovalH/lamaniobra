import { BODY_CONNECTIONS, type Landmark } from "./landmarks";
import type { FrameResult, Level } from "../exercises/types";

const LEVEL_COLOR: Record<Level, string> = {
  ok: "#22c55e",
  warn: "#f59e0b",
  bad: "#ef4444",
};

export function drawPose(
  ctx: CanvasRenderingContext2D,
  lm: Landmark[] | undefined,
  frame: FrameResult | null,
) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (!lm) return;

  const scale = Math.max(w, h) / 640;
  const line = (a: number, b: number, color: string, width: number) => {
    const p = lm[a];
    const q = lm[b];
    if (!p || !q || p.visibility < 0.3 || q.visibility < 0.3) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x * w, p.y * h);
    ctx.lineTo(q.x * w, q.y * h);
    ctx.stroke();
  };

  for (const [a, b] of BODY_CONNECTIONS) line(a, b, "rgba(255,255,255,0.55)", 2);
  for (const hl of frame?.highlights ?? []) line(hl.from, hl.to, LEVEL_COLOR[hl.level], 6);

  ctx.fillStyle = "#ffffff";
  for (let i = 11; i < lm.length; i++) {
    const p = lm[i];
    if (p.visibility < 0.3) continue;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
}
