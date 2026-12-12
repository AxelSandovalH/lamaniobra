import { THREE, mergeGeometries, tube, surface, rng } from "./base.js";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const gold = n => ({ name: n });

export function medallion() {
  const G = new THREE.Group(); const add = (g, m) => { const k = new THREE.Mesh(g); k.userData.m = m.name; G.add(k); return k; };
  const polished = gold("pulido"), satin = gold("satinado");
  const A = 1.0, B = 0.88, N = 44; // disco ovalado de borde ondulado
  const edge = a => 1 + 0.022 * Math.cos(a * N);
  const rim = (a, s = 1, z = 0) => V(Math.cos(a) * A * s, Math.sin(a) * B * s, z);
  // Plato: ligeramente hundido, con rayado guilloché radial.
  add(surface(150, 1760, (u, v) => { const a = v * TAU, r = u * edge(a); const dish = 0.045 * u ** 4 - 0.02; const g = 0.006 * Math.cos(a * 176 + Math.sin(u * 34) * 1.6) * Math.min(1, u * 2) * (u < 0.9 ? 1 : 0); return [Math.cos(a) * A * r, Math.sin(a) * B * r, dish + g]; }), satin);
  add(surface(8, 440, (u, v) => { const a = v * TAU, r = edge(a); const q = u * Math.PI; return [Math.cos(a) * A * (r + 0.03 * Math.sin(q)), Math.sin(a) * B * (r + 0.03 * Math.sin(q)), 0.025 - 0.06 * (1 - Math.cos(q)) ]; }), polished);
  const ring = (s, r, wav, z, m, n = 880) => add(tube(Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return rim(a, s * (wav ? edge(a) : 1), z); }), () => r, { closed: true, sides: 16 }), m);
  ring(0.985, 0.03, true, 0.04, polished); ring(0.905, 0.013, false, 0.032, polished);
  // Granulado: una perla de oro en cada onda.
  const beads = []; for (let i = 0; i < N * 2; i++) { const a = i / (N * 2) * TAU; const p = rim(a, 0.945 , 0.04); beads.push(new THREE.SphereGeometry(i % 2 ? 0.016 : 0.023, 20, 14).translate(p.x, p.y, p.z)); } add(mergeGeometries(beads), polished);

  // Ojo: almendra.
  const W = 0.6, H = 0.3;
  const lid = (x, s) => s * H * (1 - Math.abs(x / W) ** 2.1) ** 1.12 + 0.02 * (x / W);
  // Rayos: barras largas de punta redonda que pasan el borde, con rayitas entre ellas.
  const bars = [], thin = [];
  const ray = (k, side, long, s) => {
    // Nace en el párpado, en x = k·W, y se abre en abanico.
    const x0 = k * W * .86, y0 = lid(x0, side) + side * .06, an = k * .92, c = Math.sin(an), q = side * Math.cos(an);
    let t = 0; while (Math.hypot((x0 + c * t) / A, (y0 + q * t) / B) < 1) t += .003;
    const t0 = .012, t1 = long ? t + s : t * s, w = long ? .036 : .014, n = 40;
    const pts = Array.from({ length: n }, (_, i) => { const u = i / (n - 1), T = t0 + (t1 - t0) * u; return V(x0 + c * T, y0 + q * T, 0.055 + 0.055 * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** .6 * (long ? 1 : .5)); });
    (long ? bars : thin).push(tube(pts, u => w * (0.55 + 0.45 * u) * Math.sqrt(Math.max(1e-4, Math.min(1, u * 14, (1 - u) * (long ? 11 : 6)))), { sides: 18, flat: .9 }));
  };
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const k = i / 4 - 1; ray(k, s, true, .1 + .05 * (i % 2)); if (i < 8) ray(k + .125, s, false, .55); }
  add(mergeGeometries(bars), polished); add(mergeGeometries(thin), polished);
  // Hojas en las comisuras.
  const leaves = [];
  for (const s of [1, -1]) for (const [a, l, w] of [[0.62, .2, .042], [0.22, .27, .05], [-0.22, .27, .05], [-0.62, .2, .042]]) {
    const o = V(s * (W + 0.015), s * 0.02, 0.05); leaves.push(surface(24, 12, (u, v) => { const th = v * TAU, r = w * Math.sin(Math.PI * Math.min(1, u * .98 + .02)) ** .8 * (1 - u * .45); const b = a + 0.5 * u * Math.sign(a); const x = o.x + s * Math.cos(b) * l * u - s * Math.sin(b) * Math.cos(th) * r, y = o.y + Math.sin(b) * l * u + Math.cos(b) * Math.cos(th) * r; return [x, y, o.z + Math.sin(th) * r * .8 + .03 * Math.sin(u * Math.PI)]; }));
  }
  add(mergeGeometries(leaves.map(g => g)), polished);
  // Globo: cúpula de oro pulido con la forma del ojo.
  const GEM = 0.262;
  add(surface(90, 60, (u, v) => { const x = (u * 2 - 1) * W * .995, y0 = lid(x, -1), y1 = lid(x, 1), y = y0 + (y1 - y0) * v; const e = Math.max(0, 1 - (x / W) ** 2) * Math.max(0, 1 - (v * 2 - 1) ** 2); let z = 0.035 + 0.15 * Math.sqrt(e); const r = Math.hypot(x, y); if (r < GEM) z -= .14 * Math.min(1, (GEM - r) * 14); return [x, y, z]; }), gold("globo"));
  // Párpados: cordón grueso que adelgaza en las comisuras, y otro fino por fuera.
  for (const s of [1, -1]) {
    const c = (k, o, z) => Array.from({ length: 160 }, (_, i) => { const x = (i / 159 * 2 - 1) * (W + o); return V(x, lid(x / (W + o) * W, s) * (1 + o * 2.2) , z + .05 * (1 - (x / W) ** 2)); });
    add(tube(c(0, .012, .085), k => .012 + .03 * Math.sin(Math.PI * k), { sides: 20 }), polished);
    add(tube(c(0, .05, .05), k => .006 + .009 * Math.sin(Math.PI * k)), polished);
  }
  // Engaste.
  const zG = 0.2;
  add(new THREE.TorusGeometry(GEM + .012, .022, 24, 160).translate(0, 0, zG - .035), polished);
  const mill = []; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU; mill.push(new THREE.SphereGeometry(.0095, 12, 10).translate(Math.cos(a) * (GEM + .038), Math.sin(a) * (GEM + .038), zG - .035)); } add(mergeGeometries(mill), polished);
  const prongs = []; for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; const g = new THREE.SphereGeometry(.024, 20, 16).scale(1.35, .85, .9); g.rotateZ(a); prongs.push(g.translate(Math.cos(a) * (GEM - .006), Math.sin(a) * (GEM - .006), zG)); } add(mergeGeometries(prongs), polished);
  // Rubí: talla brillante (tabla, estrella, corona, filetín y pabellón).
  const P = []; const rg = (n, r, z, t) => { for (let i = 0; i < n; i++) { const a = (i + t) / n * TAU; P.push(V(Math.cos(a) * r, Math.sin(a) * r, z)); } };
  rg(8, GEM * .56, .098, 0); rg(8, GEM * .79, .066, .5); rg(16, GEM, .008, 0); rg(16, GEM, -.006, 0); rg(8, GEM * .5, -.115, .5); P.push(V(0, 0, -.2));
  const ruby = add(new ConvexGeometry(P), gold("rubi"));
  ruby.position.z = zG; ruby.rotation.z = .2;
  // Copa de metal claro detrás del rubí: devuelve la luz y lo enciende.
  add(surface(20, 96, (u, v) => { const a = v * TAU, r = GEM * 1.0 * u; return [Math.cos(a) * r, Math.sin(a) * r, zG - .225 + .2 * u * u]; }), gold("copa"));
  // Asa y cadena.
  const link = (y, flat, w = .085, h = .15, t = .026) => { const n = 90; const pts = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; const c = Math.cos(a), s = Math.sin(a); const x = Math.sign(c) * Math.abs(c) ** .8 * w, yy = Math.sign(s) * Math.abs(s) ** .9 * h; return V(x, yy); }); const g = tube(pts, () => t, { closed: true, sides: 20 }); if (flat) g.rotateY(Math.PI / 2 - .25); else g.rotateY(.22); g.translate(0, y, .02); add(g, polished); };
  link(B + .13, false, .1, .16, .034); for (let i = 0; i < 9; i++) link(B + .34 + i * .215, i % 2 === 0);
  return G;
}

