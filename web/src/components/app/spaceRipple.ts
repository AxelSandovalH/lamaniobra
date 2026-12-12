import { auraLights, auraTime, CHAKRAS } from "@/components/brand/aura";

/*
 * Transición de la landing: cae una gota de luz y el espacio responde como una gran tela.
 * Las ondas arrastran y repelen todo lo que hay en pantalla hasta dejarla en negro, y la
 * siguiente pantalla aparece detrás de una última onda.
 *
 * La landing se sigue dibujando debajo; en cada cuadro se copia a una textura y se deforma.
 */

// Segundos desde que se presiona Start.
const IMPACT = 0.5; // la gota aparece de inmediato y tarda esto en tocar
const BLACK = 2.05; // ya no queda nada: se cambia de pantalla
const REVEAL = 2.2;
const END = 3;
/** Ritmo de las ondas: cuánto avanza su reloj por cada segundo real. */
const PACE = 1.4;

/**
 * Los colores de las 7 ondas, tomados de las luces encendidas en ese momento:
 * la primera lleva el color dominante y las siguientes pasan hacia los que lo acompañan.
 */
function ringColors(): number[] {
  const lit = auraLights(auraTime())
    .map((l, i) => ({ power: l.power, color: CHAKRAS[i] }))
    .filter((l) => l.power > 0.08)
    .sort((a, b) => b.power - a.power);
  return Array.from({ length: 7 }, (_, i) => {
    const at = (i / 6) * (lit.length - 1);
    const from = lit[Math.floor(at)].color;
    const to = lit[Math.ceil(at)].color;
    return from.map((c, k) => (c + (to[k] - c) * (at % 1)) * 0.9 + 0.08);
  }).flat();
}

const VERT = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uC;      // punto de impacto, en píxeles (y hacia arriba)
uniform float uTilt;  // cuánto se ve la tela de lado
uniform float uMax;   // distancia al rincón más lejano
uniform float uDrop;  // altura de la gota sobre el impacto, en píxeles
uniform float uFall;  // 0 la gota se forma, 1 toca la tela
uniform float uTau;   // reloj de las ondas; 0 es el impacto
uniform float uOpen;  // 0..1, la última onda que descubre la siguiente pantalla
uniform vec3 uAura;
uniform vec3 uRing[7];

vec3 space(vec2 d){
  vec2 uv = (uC + vec2(d.x, d.y / uTilt) * uMax) / uRes;
  vec2 m = smoothstep(vec2(-.02), vec2(.0), uv) * smoothstep(vec2(1.02), vec2(1.), uv);
  return texture2D(uTex, clamp(uv, 0., 1.)).rgb * mix(.25, 1., m.x * m.y);
}
void main(){
  vec2 px = gl_FragCoord.xy - uC;
  vec2 d = vec2(px.x, px.y * uTilt) / uMax;
  float r = length(d) + 1e-5;
  vec2 dir = d / r;

  if (uOpen > 0.) {
    // Última onda: el negro se abre.
    float R = uOpen * 1.5;
    float a = smoothstep(R - .42, R, r);
    float crest = exp(-pow((r - R + .2) / .05, 2.)) + .4 * exp(-pow((r - R + .36) / .03, 2.));
    gl_FragColor = vec4(uAura * crest * .55 * (1. - uOpen), a);
    return;
  }

  // Siete ondas con los colores del fondo. Cada una levanta la tela y la empuja.
  float slope = 0., lift = 0.;
  vec3 glow = vec3(0.);
  if (uTau > 0.) {
    float calm = 1. - smoothstep(1.35, 2.05, uTau);
    for (int i = 0; i < 7; i++) {
      float age = uTau - float(i) * .17;
      if (age <= 0.) continue;
      float at = .62 * age + .16 * age * age;
      float w = .012 + .032 * age;
      float x = (r - at) / w;
      float g = exp(-x * x) * smoothstep(0., .12, age) * calm;
      slope += -x * g * exp(-age * .5);
      lift += g;
      // Cresta fina y clara, frente nítido y una estela suave por dentro.
      float crest = exp(-x * x * 9.);
      float wake = exp(-x * x * (x > 0. ? 2.2 : .22));
      float on = calm * smoothstep(0., .12, age) * exp(-age * .5);
      glow += (uRing[i] * wake * .42 + mix(uRing[i], vec3(1.), .55) * crest * .5) * on;
    }
  }

  // Antes del golpe la tela se hunde hacia la gota; después se abre un vacío que repele todo.
  float sink = uTau <= 0. ? uFall * uFall * uFall : exp(-uTau * 7.);
  float hole = 1.12 * pow(clamp((uTau - .16) / 1.5, 0., 1.), 1.7);
  float src = sqrt(max(r * r - hole * hole, 0.));
  src *= 1. + .55 * sink * exp(-r * 9.);
  src -= slope * .035;

  // Lo repelido se barre hacia afuera, con los colores apenas separados.
  float sweep = .10 * smoothstep(0., .5, hole) + .012 * abs(slope);
  vec3 col = vec3(0.);
  for (int i = 0; i < 8; i++) {
    float s = max(0., src - sweep * float(i) / 8. * (.3 + src));
    float split = .006 * lift + .012 * hole;
    col += vec3(space(dir * s * (1. + split)).r, space(dir * s).g, space(dir * s * (1. - split)).b);
  }
  col /= 8.;
  col *= max(0., 1. + slope * .75);

  // Los hilos de la tela, visibles solo donde pasa la onda.
  vec2 cell = dir * (r - slope * .045) * 30.;
  vec2 line = abs(fract(cell) - .5);
  vec2 wide = vec2(30. / uMax) * vec2(1., uTilt);
  float thread = max(smoothstep(.5 - wide.x * 1.3, .5, line.x), smoothstep(.5 - wide.y * 1.3, .5, line.y));
  float near = smoothstep(.0, .9, lift) + .7 * sink * exp(-r * 7.);

  // El vacío.
  float edge = smoothstep(hole - .004, hole + .05 + .25 * hole, r);
  col *= uTau > .16 ? edge : 1.;
  col *= 1. - smoothstep(1.25, 1.75, uTau);
  // La luz cae desde arriba: la ladera lejana de cada onda queda más viva que la cercana.
  glow *= 1. + .35 * dir.y;
  col += glow + (glow * 1.3 + (uAura * .6 + .25) * .3) * thread * near;

  // La gota y su destello al tocar.
  vec3 light = vec3(.93, .86, 1.);
  if (uTau <= 0.) {
    float fall = uFall * uFall;
    vec2 q = px - vec2(0., uDrop * (1. - fall));
    float size = uRes.y * .0075 * smoothstep(-.1, .12, uFall);
    float up = max(q.y, 0.) / (size * (1.6 + 5. * fall) + .01);
    float body = length(vec2(q.x * (1. + up * 1.2), q.y > 0. ? up * size : q.y)) / (size + .01);
    col += light * (smoothstep(1.15, .75, body) + .55 * exp(-length(q) / (size * 3.5 + .01))) * smoothstep(-.05, .05, uFall);
  } else {
    col += light * exp(-uTau * 7.) * exp(-r * 16.) * 1.5;
  }
  gl_FragColor = vec4(col, 1.);
}`;

/** Copia la landing tal como se ve en este cuadro: sus lienzos y sus textos. */
function makeCopy(root: HTMLElement, scale: number) {
  const copy = document.createElement("canvas");
  copy.width = Math.round(root.clientWidth * scale);
  copy.height = Math.round(root.clientHeight * scale);
  const c = copy.getContext("2d");
  if (!c) return null;
  const canvases = [...root.querySelectorAll("canvas")];
  const halo = root.querySelector("[data-halo]");
  const texts = [...root.querySelectorAll<HTMLElement>("[data-letra]")].map((el) => {
    const style = getComputedStyle(el);
    const range = document.createRange();
    range.selectNodeContents(el);
    const box = range.getBoundingClientRect();
    return {
      text: el.textContent ?? "",
      x: box.left,
      y: box.top,
      font: `${style.fontSize} ${style.fontFamily}`,
      spacing: style.letterSpacing === "normal" ? "0px" : style.letterSpacing,
      color: style.color,
      // Start se apaga en cuanto se presiona, desde donde iba su aparición.
      start: el.closest("button") !== null,
      opacity: Number(style.opacity),
    };
  });

  const paint = (t: number) => {
    const origin = root.getBoundingClientRect();
    c.setTransform(scale, 0, 0, scale, -origin.left * scale, -origin.top * scale);
    c.globalAlpha = 1;
    c.shadowColor = "transparent";
    c.fillStyle = "#161617";
    c.fillRect(origin.left, origin.top, origin.width, origin.height);
    canvases.forEach((canvas, i) => {
      const b = canvas.getBoundingClientRect();
      // El último lienzo es la moneda; su resplandor va justo detrás.
      if (halo && i === canvases.length - 1) {
        const h = halo.getBoundingClientRect();
        const [x, y, r] = [h.left + h.width / 2, h.top + h.height / 2, h.width * Math.SQRT1_2];
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(226,170,80,0.2)");
        g.addColorStop(0.38, "rgba(140,70,200,0.09)");
        g.addColorStop(0.66, "rgba(140,70,200,0)");
        c.fillStyle = g;
        c.fillRect(h.left, h.top, h.width, h.height);
      }
      if (canvas.width && canvas.height) c.drawImage(canvas, b.left, b.top, b.width, b.height);
    });
    c.textBaseline = "alphabetic";
    c.shadowColor = "rgba(8,8,10,0.8)";
    c.shadowBlur = 14 * scale;
    for (const l of texts) {
      c.globalAlpha = l.start ? l.opacity * Math.max(0, 1 - t / 0.25) : 1;
      if (!c.globalAlpha) continue;
      c.font = l.font;
      c.letterSpacing = l.spacing;
      c.fillStyle = l.color;
      c.fillText(l.text, l.x, l.y + c.measureText(l.text).fontBoundingBoxAscent);
    }
  };
  return { copy, paint };
}

/**
 * Corre la transición sobre `root`. Llama a `onBlack` una sola vez, con la pantalla en negro,
 * para que ahí se cambie de vista. Un toque o una tecla la adelantan.
 * Devuelve false si el navegador no puede hacerla.
 */
export function spaceRipple(root: HTMLElement, onBlack: () => void): boolean {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const scene = gl && makeCopy(root, scale);
  if (!gl || !scene) return false;

  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error("Onda:", gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);

  const w = (canvas.width = scene.copy.width);
  const h = (canvas.height = scene.copy.height);
  gl.viewport(0, 0, w, h);
  // La gota sale de la gema y cae justo entre la moneda y el título.
  const origin = root.getBoundingClientRect();
  const title = root.querySelector("h1")?.getBoundingClientRect();
  const coin = [...root.querySelectorAll("canvas")].pop()?.getBoundingClientRect();
  const cy = title ? (title.top - origin.top) * scale : h * 0.58;
  const gem = coin ? (coin.top + coin.height / 2 - origin.top) * scale : h * 0.3;
  const tilt = w > h ? 2.5 : 1.5;
  const max = Math.hypot(w / 2, Math.max(cy, h - cy) * tilt);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [uDrop, uFall, uTau, uOpen, uAura] = ["uDrop", "uFall", "uTau", "uOpen", "uAura"].map(at);
  gl.uniform2f(at("uRes"), w, h);
  gl.uniform2f(at("uC"), w / 2, h - cy);
  gl.uniform1f(at("uTilt"), tilt);
  gl.uniform1f(at("uMax"), max);
  gl.uniform1f(uDrop, cy - gem);
  gl.uniform3fv(at("uRing"), ringColors());

  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60";

  let t0 = 0;
  let black = false;
  const skip = (e: Event) => {
    const t = (performance.now() - t0) / 1000;
    if (!t0 || t < 0.3 || t > BLACK || (e instanceof KeyboardEvent && e.repeat)) return;
    t0 = performance.now() - BLACK * 1000;
  };
  const stopSkip = () => {
    window.removeEventListener("pointerdown", skip);
    window.removeEventListener("keydown", skip);
  };
  window.addEventListener("pointerdown", skip);
  window.addEventListener("keydown", skip);

  const frame = () => {
    const now = performance.now();
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    if (t >= END) {
      canvas.remove();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return;
    }
    if (t < BLACK) {
      scene.paint(t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, scene.copy);
    } else if (!black) {
      black = true;
      stopSkip();
      canvas.style.pointerEvents = "none";
      onBlack();
    }
    const tint = [0, 0, 0];
    auraLights(auraTime()).forEach((l, i) => CHAKRAS[i].forEach((c, k) => (tint[k] += c * l.power)));
    const top = Math.max(...tint, 0.001);
    gl.uniform3f(uAura, tint[0] / top, tint[1] / top, tint[2] / top);
    gl.uniform1f(uFall, Math.min(1, t / IMPACT));
    gl.uniform1f(uTau, (t - IMPACT) * PACE);
    const open = Math.max(0, (t - REVEAL) / (END - REVEAL));
    gl.uniform1f(uOpen, open * open * (3 - 2 * open));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.isConnected) document.body.appendChild(canvas);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return true;
}
