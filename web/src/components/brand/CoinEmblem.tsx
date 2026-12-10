"use client";

import { useEffect, useRef, useState } from "react";
import { Emblem } from "./Emblem";
import { EMBLEM_PARTS, GEM_RADIUS, type Loop } from "./geometry";

/**
 * El emblema como moneda 3D: el metal dorado extruido con bisel, girando sobre su eje
 * como una moneda, y una gema morada facetada que atraviesa el centro y brilla.
 * Mientras carga three.js (o si el navegador no tiene WebGL) se ve el logo 2D.
 */
export function CoinEmblem({ size = 260 }: { size?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let stop = () => {};
    let cancelled = false;

    (async () => {
      const THREE = await import("three");
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
      if (cancelled) return;

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        return; // sin WebGL: se queda el logo 2D
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(size, size);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;

      const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);
      camera.position.set(0, 0, 440);

      // ---- Metal: todas las piezas del emblema extruidas ----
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
        bevelThickness: 2.2,
        bevelSize: 1.1,
        bevelSegments: 4,
        curveSegments: 28,
      });
      metalGeo.translate(0, 0, -depth / 2);
      const gold = new THREE.MeshPhysicalMaterial({
        color: 0xe6c200,
        metalness: 1,
        roughness: 0.26,
        clearcoat: 0.4,
        clearcoatRoughness: 0.2,
      });
      const coin = new THREE.Group();
      coin.add(new THREE.Mesh(metalGeo, gold));

      // ---- Gema: talla de doble corona (se ve igual por ambas caras) ----
      const r = GEM_RADIUS + 3;
      const h = 17;
      // De abajo hacia arriba para que las caras miren hacia afuera.
      const profile = [
        [0.01, -h],
        [r * 0.55, -h],
        [r * 0.92, -h * 0.45],
        [r, 0],
        [r * 0.92, h * 0.45],
        [r * 0.55, h],
        [0.01, h],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      const gemGeo = new THREE.LatheGeometry(profile, 8);
      gemGeo.rotateX(Math.PI / 2);
      gemGeo.rotateZ(Math.PI / 8);
      const gemMat = new THREE.MeshStandardMaterial({
        color: 0x7e22ce,
        emissive: 0x5410b0,
        emissiveIntensity: 0.8,
        metalness: 0.3,
        roughness: 0.12,
        envMapIntensity: 0.6,
        flatShading: true,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      coin.add(gem);
      coin.rotation.x = 0.12;
      scene.add(coin);

      // ---- Luces ----
      scene.add(new THREE.AmbientLight(0xffffff, 0.25));
      const key = new THREE.DirectionalLight(0xfff1c4, 2.2);
      key.position.set(180, 220, 300);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xff4d6d, 1.2);
      rim.position.set(-260, -120, -200);
      scene.add(rim);
      const gemGlow = new THREE.PointLight(0xa855f7, 1500, 220, 2);
      gemGlow.position.set(0, 0, 40);
      scene.add(gemGlow);

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const clock = new THREE.Clock();
      let raf = 0;
      const frame = () => {
        const t = clock.getElapsedTime();
        coin.rotation.y = reduceMotion ? 0.35 * Math.sin(t * 0.5) : t * 1.4;
        const pulse = 0.55 + 0.45 * Math.sin(t * 3.1);
        gemMat.emissiveIntensity = 0.6 + 0.9 * pulse;
        gemGlow.intensity = 800 + 1600 * pulse;
        gemGlow.position.z = Math.cos(coin.rotation.y) >= 0 ? 40 : -40;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      };
      frame();
      setReady(true);

      stop = () => {
        cancelAnimationFrame(raf);
        metalGeo.dispose();
        gemGeo.dispose();
        gold.dispose();
        gemMat.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      cancelled = true;
      stop();
    };
  }, [size]);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div ref={host} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Emblem size={size * 0.82} />
        </div>
      )}
    </div>
  );
}
