import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { entrance, type Dive, type DiveScene } from "./Estampa";

/** Lo que dura el acercamiento, del primer movimiento al blanco total. */
const DIVE_MS = 1750;
/** Con movimiento reducido no hay acercamiento, solo el blanco. */
const CALM_MS = 350;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/**
 * Entra a una pintura del menú: la cámara avanza hacia su sol o su rubí, el marco pasa de largo y la luz
 * lo cubre todo de blanco. Mueble y paisaje se escalan por separado, así el bosque queda lejos.
 */
export function useDive(root: RefObject<HTMLElement | null>) {
  const dive = useRef<Dive>({ scene: null, k: 0 });
  const raf = useRef(0);
  const [diving, setDiving] = useState(false);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const enter = useCallback(
    (scene: DiveScene, onWhite: () => void) => {
      const altar = root.current!;
      const part = (selector: string) => altar.querySelector<HTMLElement>(selector)!;
      const light = part(".resplandor");
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const view = altar.getBoundingClientRect();
      const art = part(".jalada .lienzo").getBoundingClientRect();
      // Las pinturas se miden en una tabla de 700 de alto.
      const focus = entrance(scene, (700 * art.width) / art.height);
      const [sunX, sunY] = [art.left + art.width / 2, art.top + art.height * focus];
      const [dx, dy] = [view.left + view.width / 2 - sunX, view.top + view.height / 2 - sunY];
      // Con `fill` el marco ya salió por los cuatro lados; de ahí se sigue avanzando dentro de la pintura.
      const fill = Math.max(view.width / art.width, view.height / 2 / (art.height * Math.min(focus, 1 - focus)));
      const zoom = fill ** 1.45;
      const layers = [
        { el: part(".altar-mueble"), zoom },
        { el: part(".paisaje"), zoom: 1 + (zoom - 1) * 0.22 },
      ];
      if (!calm) {
        for (const { el } of layers) {
          const box = el.getBoundingClientRect();
          el.style.transformOrigin = `${sunX - box.left}px ${sunY - box.top}px`;
        }
        dive.current = { scene, k: 0 };
      }
      setDiving(true);

      let start = 0;
      const frame = (now: number) => {
        start ||= now;
        const p = clamp((now - start) / (calm ? CALM_MS : DIVE_MS));
        if (calm) {
          light.style.background = "#fff";
          light.style.opacity = String(p);
        } else {
          // Arranca despacio y ya no frena: la velocidad se siente pareja porque el tamaño crece en potencias.
          const go = p ** 1.45;
          dive.current.k = go;
          for (const { el, zoom: z } of layers) {
            const size = z ** go;
            const shift = (1 - 1 / size) / (1 - 1 / z);
            el.style.transform = `translate(${dx * shift}px, ${dy * shift}px) scale(${size})`;
          }
          // La luz nace en ese punto y se abre hasta llenar la pantalla.
          const at = layers[0].zoom ** go;
          const follow = (1 - 1 / at) / (1 - 1 / zoom);
          const burst = smooth(clamp((p - 0.62) / 0.34));
          const reach = burst * 130;
          light.style.background = `radial-gradient(circle farthest-side at ${sunX - view.left + dx * follow}px ${sunY - view.top + dy * follow}px, #fff ${reach * 0.55}%, rgb(255 255 255 / ${smooth(clamp((p - 0.76) / 0.22))}) ${reach * 1.5 + 12}%)`;
          light.style.opacity = String(clamp(burst * 3));
        }
        if (p < 1) raf.current = requestAnimationFrame(frame);
        else onWhite();
      };
      raf.current = requestAnimationFrame(frame);
    },
    [root],
  );

  return { dive, enter, diving };
}
