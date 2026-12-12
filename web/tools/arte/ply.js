import fs from "node:fs";
/** Junta las mallas por material y las guarda en PLY binario, ya transformadas. */
export function guardar(group, prefix) {
  group.updateMatrixWorld(true);
  const by = {};
  group.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    (by[o.userData.m] ??= []).push(g);
  });
  for (const [m, gs] of Object.entries(by)) {
    let nv = 0, nf = 0;
    for (const g of gs) { const n = g.attributes.position.count; nv += n; nf += (g.index ? g.index.count : n) / 3; }
    const head = Buffer.from(`ply\nformat binary_little_endian 1.0\nelement vertex ${nv}\n${["x", "y", "z", "nx", "ny", "nz"].map((p) => `property float ${p}\n`).join("")}element face ${nf}\nproperty list uchar int vertex_indices\nend_header\n`);
    const vb = new Float32Array(nv * 6), fb = Buffer.alloc(nf * 13);
    let v = 0, f = 0;
    for (const g of gs) {
      const p = g.attributes.position, n = g.attributes.normal, o = v;
      for (let i = 0; i < p.count; i++, v++) vb.set([p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)], v * 6);
      const ix = g.index ? g.index.array : null, c = ix ? ix.length : p.count;
      for (let i = 0; i < c; i += 3, f++) { fb[f * 13] = 3; for (let q = 0; q < 3; q++) fb.writeInt32LE(o + (ix ? ix[i + q] : i + q), f * 13 + 1 + q * 4); }
    }
    fs.writeFileSync(`m/${prefix}-${m}.ply`, Buffer.concat([head, Buffer.from(vb.buffer), fb]));
  }
}
