"use client";

import { useEffect, useRef } from "react";
import { auraLights, auraTime, auraTint, TONES, type Tone } from "@/components/brand/aura";

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uT;
uniform vec3 uL[7]; // x, y, potencia
uniform vec3 uC[7];
uniform vec3 uD[2];   // oscuridad de base, de esquina a esquina

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++){ s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return s;
}
void main(){
  vec2 p = gl_FragCoord.xy / uRes * 2. - 1.;
  float asp = uRes.x / uRes.y;
  vec2 q = vec2(p.x * asp, p.y);
  // Bruma que se dobla sobre sí misma, lenta.
  vec2 w = q + (vec2(fbm(q * 1.1 + uT * .035), fbm(q * 1.1 + 7.3 - uT * .03)) - .47) * .8;
  float mist = fbm(w * 1.7 + vec2(0., -uT * .04));
  // Carbón difuminado: la oscuridad de los ojos cerrados, nunca negro puro.
  vec3 dark = mix(uD[0], uD[1], smoothstep(-.8, .8, p.x * .35 - p.y * .75 + (mist - .5) * .5));
  vec3 col = dark * mix(1., 2.4, smoothstep(.15, .85, mist));
  for (int i = 0; i < 7; i++){
    vec2 d = w - vec2(uL[i].x * asp, uL[i].y);
    float g = exp(-dot(d, d) * 2.3) * uL[i].z;
    col += uC[i] * g * (.07 + .22 * mist);
  }
  col *= 1. - .38 * smoothstep(.55, 1.5, length(p));
  // Grano fino, como el que se ve con los ojos cerrados (y evita bandas).
  col += (hash(gl_FragCoord.xy + fract(uT) * 91.) - .5) * .028;
  gl_FragColor = vec4(col, 1.);
}`;

/** Carbón difuminado detrás de las nubes, con un resplandor tenue de los 7 colores de los chakras (o de tinto y morado). */
export function AuraBackground({ tone = "chakras" }: { tone?: Tone }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!canvas || !gl) return; // sin WebGL queda el carbón liso del CSS

    const prog = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("Fondo:", gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const [uRes, uT, uL, uC] = [u("uRes"), u("uT"), u("uL"), u("uC")];
    gl.uniform3fv(uC, TONES[tone].lights.flat());
    gl.uniform3fv(u("uD"), TONES[tone].dark.flat());

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Es todo difuso: basta con menos resolución que la pantalla.
    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * 0.75));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * 0.75));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const observer = new ResizeObserver(() => {
      resize();
      if (reduceMotion) draw();
    });

    let raf = 0;
    let lastTint = -1;
    const draw = () => {
      const t = reduceMotion ? 20 : auraTime();
      const lights = auraLights(t);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uT, t);
      gl.uniform3fv(uL, lights.flatMap((l) => [l.x, l.y, l.power]));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (t - lastTint > 0.15 || lastTint < 0) {
        canvas.parentElement?.style.setProperty("--aura", auraTint(lights, tone));
        lastTint = t;
      }
      if (!reduceMotion) raf = requestAnimationFrame(draw);
    };
    resize();
    draw();
    observer.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [tone]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
