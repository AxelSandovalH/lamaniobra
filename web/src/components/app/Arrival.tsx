"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuraBackground } from "./AuraBackground";
import { CloudSea, warmClouds } from "./CloudSea";
import { Dialogue } from "./Dialogue";
import { DustField } from "./DustField";
import { EngravedSky } from "./EngravedSky";
import { Login } from "./Login";

const GUIDE = "/arte/ilustraciones/guia.webp";

/** Lo que cuenta el guía. Entre asteriscos, lo que se resalta. */
const LESSON = [
  "Te doy la bienvenida a *La Maniobra*. Yo voy a ser tu guía. En un minuto te explico cómo funciona todo.",
  "Aquí entrenas *calistenia con tu cámara*. La inteligencia artificial sigue tu cuerpo, cuenta tus repeticiones y califica tu técnica.",
  "Pon tu celular *de lado, a 2 o 3 metros*. Tiene que verte de perfil y con el cuerpo completo en cuadro.",
  "En *Análisis* eliges un solo movimiento, como lagartijas o dominadas, y revisas qué tan limpia es tu técnica.",
  "En *Rutina* eliges qué entrenar y tu nivel. Una voz te lleva serie por serie y te corrige en vivo.",
  "Cada repetición limpia te da *XP*. Encadena combos, gana medallas y rompe tus récords. Tu progreso está en *Info*.",
  "Y no te preocupes: *el video nunca sale de tu dispositivo*. Lo que pasa en tu entrenamiento se queda contigo.",
  "Eso es todo. Respira, toma tu lugar y *empecemos*.",
];

/**
 * Del login al tutorial: al entrar, la cámara baja del cielo, atraviesa los nubarrones y se
 * detiene en plena tormenta, bajo la luna, donde el guía explica la app.
 */
export function Arrival({ from, onLogin, onDone }: { from: "login" | "tutorial"; onLogin: (email: string) => void; onDone: () => void }) {
  const [phase, setPhase] = useState<"login" | "falling" | "tutorial">(from === "login" ? "login" : "falling");
  const [leaving, setLeaving] = useState(false);
  const login = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  useEffect(() => warmClouds(), []);

  const enter = (email: string) => {
    if (phase !== "login") return;
    // Cierra el teclado del celular antes de bajar.
    (document.activeElement as HTMLElement | null)?.blur();
    onLogin(email);
    setPhase("falling");
  };

  const travel = useCallback((gone: number, left: number) => {
    if (login.current) {
      login.current.style.transform = `translateY(${-gone * 100}%)`;
      login.current.style.visibility = gone > 1.2 ? "hidden" : "";
    }
    if (sky.current) {
      // El mismo cielo se va por arriba y, ya tapado por las nubes, vuelve a entrar por abajo.
      const up = gone < left;
      sky.current.style.transform = `translateY(${(up ? -gone : left) * 50}%)`;
      sky.current.style.opacity = String(Math.max(0, 1 - (up ? gone : left) * 0.8));
    }
    if (guide.current) {
      guide.current.style.transform = `translateY(${left * 90}dvh)`;
      guide.current.style.visibility = left > 1.1 ? "hidden" : "visible";
    }
  }, []);
  const arrive = useCallback(() => setPhase("tutorial"), []);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    window.setTimeout(onDone, 450);
  }, [onDone]);

  return (
    <main className={`relative h-dvh w-full overflow-hidden transition-opacity duration-[450ms] ${leaving ? "opacity-0" : ""}`}>
      <AuraBackground tone="vino" />
      <div ref={sky} aria-hidden className="pointer-events-none absolute inset-0">
        <EngravedSky tone="vino" />
      </div>
      <DustField />
      {from === "login" && phase !== "tutorial" && (
        <div ref={login} className="absolute inset-0 will-change-transform" inert={phase !== "login"}>
          <Login onEnter={enter} />
        </div>
      )}
      {/* Se pide desde el login, para que el guía ya esté listo al llegar. */}
      {phase === "login" && <link rel="preload" as="image" href={GUIDE} />}
      {phase !== "login" && (
        <CloudSea from={from === "login" ? "sky" : "near"} onTravel={travel} onArrive={arrive}>
          <div ref={guide} className="pointer-events-none absolute inset-x-0 top-[12dvh] flex h-[73dvh] portrait:top-[23dvh] portrait:h-[62dvh] justify-center will-change-transform">
            <Image src={GUIDE} alt="Tu guía, de brazos cruzados" width={768} height={1278} loading="eager" unoptimized className="guia h-full w-auto max-w-none" />
          </div>
        </CloudSea>
      )}
      {phase === "tutorial" && <Dialogue speaker="Tu guía" lines={LESSON} lastLabel="Empezar" onDone={finish} />}
    </main>
  );
}
