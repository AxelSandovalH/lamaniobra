"use client";

import { useEffect, useRef, useState } from "react";
import { auraLights, auraTime, CHAKRAS } from "./aura";
import { GEM_FRAG, GOLD_FRAG, MAX_PLANES, VERT } from "./coinShaders";
import { Emblem } from "./Emblem";
import { EMBLEM_PARTS, type Loop } from "./geometry";

/** Radio de la gema 3D y del hueco que la deja ver de lado a lado. */
const GEM_R = 17;
const HOLE = 16.5;

/**
 * El emblema como moneda 3D que gira sobre su eje. El oro se ilumina desde dentro y la gema
 * es un cristal morado transparente que refracta las luces del fondo (ver coinShaders.ts).
 * Mientras carga three.js (o si el navegador no tiene WebGL) se ve el logo 2D.
 */
export function CoinEmblem({ size = 340 }: { size?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let cancelled = false;

    (async () => {
      const THREE = await import("three");
      const { ConvexGeometry } = await import("three/examples/jsm/geometries/ConvexGeometry.js");
      if (cancelled) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        return; // sin WebGL: se queda el logo 2D
      }
      renderer.setPixelRatio(2); // las facetas de la gema son pequeñas: siempre a doble resolución
      renderer.setSize(size, size, false);
      renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
      camera.position.set(0, 0, 440);

      // Luces del fondo, compartidas por el oro y la gema.
      const shared = {
        uL: { value: CHAKRAS.map(() => new THREE.Vector4(0, 0, 1, 0)) },
        uC: { value: CHAKRAS.map(([r, g, b]) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace)) },
        uT: { value: 0 },
      };

      // ---- Oro: todas las piezas del emblema extruidas ----
      const toPath = (loop: Loop, path: InstanceType<typeof THREE.Path>) => {
        // El SVG tiene la y hacia abajo; aquí hacia arriba.
        path.moveTo(loop[0].from[0], -loop[0].from[1]);
        for (const c of loop) path.bezierCurveTo(c.c1[0], -c.c1[1], c.c2[0], -c.c2[1], c.to[0], -c.to[1]);
        return path;
      };
      const shapes = EMBLEM_PARTS.map((p) => {
        const s = toPath(p.outer, new THREE.Shape()) as InstanceType<typeof THREE.Shape>;
        s.holes = p.holes.map((h) => toPath(h, new THREE.Path()));
        return s;
      });
      const depth = 9;
      const metalGeo = new THREE.ExtrudeGeometry(shapes, {
        depth,
        bevelEnabled: true,
        bevelThickness: 2.6,
        bevelSize: 1.5,
        bevelSegments: 4,
        curveSegments: 28,
      });
      metalGeo.translate(0, 0, -depth / 2);
      const goldMat = (hole: number) =>
        new THREE.ShaderMaterial({ uniforms: { ...shared, uHole: { value: hole } }, vertexShader: VERT, fragmentShader: GOLD_FRAG });
      const gold = goldMat(HOLE);
      const bezelMat = goldMat(0);
      const coin = new THREE.Group();
      coin.add(new THREE.Mesh(metalGeo, gold));
      // Engaste: un aro por cada cara, que tapa el borde del hueco.
      const bezelGeo = new THREE.TorusGeometry(HOLE + 0.9, 2, 14, 64);
      for (const z of [5.6, -5.6]) {
        const bezel = new THREE.Mesh(bezelGeo, bezelMat);
        bezel.position.z = z;
        coin.add(bezel);
      }

      // ---- Gema: talla brillante, igual por ambas caras ----
      const pts: InstanceType<typeof THREE.Vector3>[] = [];
      const ringOf = (n: number, r: number, z: number, turn: number) => {
        for (let i = 0; i < n; i++) {
          const a = ((i + turn) / n) * Math.PI * 2;
          pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z), new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -z));
        }
      };
      ringOf(8, GEM_R * 0.5, 12.5, 0);
      ringOf(8, GEM_R * 0.8, 8.6, 0.5);
      ringOf(16, GEM_R, 1, 0);
      const gemGeo = new ConvexGeometry(pts);
      // Las facetas como planos, para que el sombreador siga los rayos por dentro.
      const planes: InstanceType<typeof THREE.Vector4>[] = [];
      const pos = gemGeo.getAttribute("position");
      const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      const plane = new THREE.Plane();
      for (let i = 0; i < pos.count; i += 3) {
        plane.setFromCoplanarPoints(a.fromBufferAttribute(pos, i), b.fromBufferAttribute(pos, i + 1), c.fromBufferAttribute(pos, i + 2));
        const p = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, -plane.constant);
        if (!planes.some((q) => q.clone().sub(p).lengthSq() < 1e-3)) planes.push(p);
      }
      const count = Math.min(planes.length, MAX_PLANES);
      while (planes.length < MAX_PLANES) planes.push(new THREE.Vector4());
      const gemMat = new THREE.ShaderMaterial({
        uniforms: { ...shared, uP: { value: planes.slice(0, MAX_PLANES) }, uN: { value: count }, uCam: { value: new THREE.Vector3() } },
        vertexShader: VERT,
        fragmentShader: GEM_FRAG,
        transparent: true,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      coin.add(gem);
      coin.rotation.x = 0.12;
      scene.add(coin);

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const t0 = auraTime();
      let raf = 0;
      const frame = () => {
        const t = reduceMotion ? 20 : auraTime();
        shared.uT.value = t;
        auraLights(t).forEach((l, i) => {
          const v = new THREE.Vector3(l.x * 1.1, l.y * 1.1, l.z * 0.8).normalize();
          shared.uL.value[i].set(v.x, v.y, v.z, l.power);
        });
        coin.rotation.y = reduceMotion ? 0.35 : (t - t0) * 0.8;
        // La gema gira despacio en su engaste: las facetas van cambiando de luz.
        gem.rotation.z = t * 0.22;
        scene.updateMatrixWorld();
        gem.worldToLocal(gemMat.uniforms.uCam.value.copy(camera.position));
        renderer.render(scene, camera);
        if (!reduceMotion) raf = requestAnimationFrame(frame);
      };
      frame();
      setReady(true);

      stop = () => {
        cancelAnimationFrame(raf);
        for (const d of [metalGeo, bezelGeo, gemGeo, gold, bezelMat, gemMat, renderer]) d.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      cancelled = true;
      stop();
    };
  }, [size]);

  const box = `min(${size}px, 84vw, 46dvh)`;
  return (
    <div className="relative" style={{ width: box, height: box }}>
      <div className={`absolute inset-[7%] transition-opacity duration-700 [&>svg]:h-full [&>svg]:w-full ${ready ? "opacity-0" : "opacity-40"}`}>
        <Emblem size={size} color="#8a6a35" glow={false} />
      </div>
      <div ref={host} className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
