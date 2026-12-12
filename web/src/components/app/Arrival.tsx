"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { findAccount, type Account } from "@/lib/account";
import { AuraBackground } from "./AuraBackground";
import { CloudSea, warmClouds } from "./CloudSea";
import { DustField } from "./DustField";
import { EngravedSky } from "./EngravedSky";
import { Login, type Entry } from "./Login";
import { Meeting, type Pose } from "./Meeting";

/**
 * Las poses de Lam. Todas tienen la cabeza del mismo tamaño y en el mismo lugar; las nuevas
 * llevan aire a los lados para los brazos abiertos.
 */
const POSES: { id: Pose; src: string; width: number; alt: string; shift?: string }[] = [
  { id: "firme", src: "/arte/ilustraciones/guia.webp", width: 768, alt: "Lam, de brazos cruzados" },
  { id: "piensa", src: "/arte/ilustraciones/guia-piensa.webp", width: 1400, alt: "Lam, pensando con un dedo en los labios" },
  // En el celular se corre a un lado para que la mano que señala no se salga.
  { id: "explica", src: "/arte/ilustraciones/guia-explica.webp", width: 1400, alt: "Lam, explicando con las manos", shift: "portrait:translate-x-[-39%]" },
  { id: "lamenta", src: "/arte/ilustraciones/guia-lamenta.webp", width: 1400, alt: "Lam, con la mano en la cara" },
];

/**
 * Del login al tutorial: al entrar, la cámara baja del cielo, atraviesa los nubarrones y se
 * detiene en plena tormenta, bajo la luna, donde Lam recibe a quien llega.
 */
export function Arrival({
  account,
  onAccount,
  onBack,
  onDone,
}: {
  /** Quien creó su cuenta pero no terminó de hablar con Lam: se salta el login. */
  account: Account | null;
  onAccount: (account: Account) => void;
  onBack: () => void;
  onDone: () => void;
}) {
  const [from] = useState(account ? "tutorial" : "login");
  const [known, setKnown] = useState(account);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [phase, setPhase] = useState<"login" | "falling" | "tutorial">(from === "login" ? "login" : "falling");
  const [pose, setPose] = useState<Pose>("firme");
  const [leaving, setLeaving] = useState(false);
  const login = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const done = useRef(false);

  useEffect(() => warmClouds(), []);

  const enter = (next: Entry) => {
    if (phase !== "login") return;
    // Cierra el teclado del celular antes de bajar.
    (document.activeElement as HTMLElement | null)?.blur();
    setEntry(next);
    const found = next.create ? null : findAccount(next.email);
    if (found) {
      setKnown(found);
      onAccount(found);
    }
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

  const leave = (then: () => void) => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    window.setTimeout(then, 450);
  };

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
      {phase === "login" && POSES.map((p) => <link key={p.id} rel="preload" as="image" href={p.src} />)}
      {phase !== "login" && (
        <CloudSea from={from === "login" ? "sky" : "near"} onTravel={travel} onArrive={arrive}>
          <div ref={guide} className="pointer-events-none absolute inset-x-0 top-[12dvh] flex h-[73dvh] portrait:top-[23dvh] portrait:h-[62dvh] justify-center will-change-transform">
            <div className="guia relative flex h-full justify-center">
              {POSES.map((p) => (
                <Image
                  key={p.id}
                  src={p.src}
                  alt={p.id === pose ? p.alt : ""}
                  aria-hidden={p.id !== pose}
                  width={p.width}
                  height={1278}
                  loading="eager"
                  unoptimized
                  className={`absolute left-1/2 h-full w-auto max-w-none -translate-x-1/2 ${p.shift ?? ""} transition-opacity duration-200 ${p.id === pose ? "" : "opacity-0"}`}
                />
              ))}
            </div>
          </div>
        </CloudSea>
      )}
      {phase === "tutorial" && (
        <Meeting
          account={known}
          returning={Boolean(entry)}
          draft={{ email: entry?.email ?? "", password: entry?.password ?? "" }}
          notice={entry && !entry.create && entry.email ? "No encontré una cuenta con ese correo en este dispositivo." : null}
          onPose={setPose}
          onAccount={onAccount}
          onBack={() => leave(onBack)}
          onDone={() => leave(onDone)}
        />
      )}
    </main>
  );
}
