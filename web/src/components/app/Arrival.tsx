"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { findAccount, type Account } from "@/lib/account";
import { AuraBackground } from "./AuraBackground";
import { CloudSea, warmClouds } from "./CloudSea";
import { DustField } from "./DustField";
import { EngravedSky } from "./EngravedSky";
import { Login, type Entry } from "./Login";
import { Meeting } from "./Meeting";

const GUIDE = "/arte/ilustraciones/guia.webp";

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
      {phase === "login" && <link rel="preload" as="image" href={GUIDE} />}
      {phase !== "login" && (
        <CloudSea from={from === "login" ? "sky" : "near"} onTravel={travel} onArrive={arrive}>
          <div ref={guide} className="pointer-events-none absolute inset-x-0 top-[12dvh] flex h-[73dvh] portrait:top-[23dvh] portrait:h-[62dvh] justify-center will-change-transform">
            <Image src={GUIDE} alt="Lam, de brazos cruzados" width={768} height={1278} loading="eager" unoptimized className="guia h-full w-auto max-w-none" />
          </div>
        </CloudSea>
      )}
      {phase === "tutorial" && (
        <Meeting
          account={known}
          returning={Boolean(entry)}
          draft={{ email: entry?.email ?? "", password: entry?.password ?? "" }}
          notice={entry && !entry.create && entry.email ? "No encontré una cuenta con ese correo en este dispositivo." : null}
          onAccount={onAccount}
          onBack={() => leave(onBack)}
          onDone={() => leave(onDone)}
        />
      )}
    </main>
  );
}
