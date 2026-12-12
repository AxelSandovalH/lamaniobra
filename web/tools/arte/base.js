import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export { THREE, mergeGeometries };

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Tubo a lo largo de puntos con radio variable. flat aplasta en z. */
export function tube(pts, radius, { closed = false, sides = 14, flat = 1 } = {}) {
  const n = pts.length, pos = [], idx = [], up = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const t = b.clone().sub(a).normalize(), s = t.clone().cross(up).normalize(), w = s.clone().cross(t).normalize(), r = radius(i / (closed ? n : n - 1));
    for (let j = 0; j < sides; j++) { const q = j / sides * Math.PI * 2; const p = pts[i].clone().addScaledVector(s, Math.cos(q) * r).addScaledVector(w, Math.sin(q) * r * flat); pos.push(p.x, p.y, p.z); }
  }
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = ((i + 1) % n) * sides + j, e = ((i + 1) % n) * sides + (j + 1) % sides; idx.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Malla de u,v → [x,y,z]. */
export function surface(nu, nv, f, uv = false) {
  const pos = [], idx = [], uvs = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uvs.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

