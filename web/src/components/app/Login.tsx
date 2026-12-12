"use client";

import { useState } from "react";
import { AuraBackground } from "./AuraBackground";
import { DustField } from "./DustField";
import type { FlamePaint } from "./EdgeFlame";
import { EngravedSky } from "./EngravedSky";
import { RhombButton, RhombField } from "./Rhomb";
import { Logo } from "./ui";

/** Azul cielo para el correo; para la contraseña, el tinto encendido. */
const SKY: FlamePaint = { glow: "#2f9bff", layers: ["#1458cf", "#2fa2f5", "#93deff", "#f3fcff"] };
const EMBER: FlamePaint = { glow: "#ff1f3d", layers: ["#9c0720", "#dd1b36", "#ff5f5f", "#ffe0d0"] };

/** Entrada a la app. Acceso abierto en esta versión: la contraseña no se guarda ni se valida. */
export function Login({ onEnter }: { onEnter: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const enter = () => onEnter(email.trim());

  return (
    <main className="relative flex h-dvh w-full flex-col items-center overflow-y-auto overflow-x-hidden px-4 py-[2dvh]">
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <AuraBackground tone="vino" />
        <EngravedSky tone="vino" />
        <DustField />
      </div>
      <div className="relative my-auto flex w-full max-w-[30rem] flex-col items-center gap-[3dvh]">
        <div className="relative z-20 flex flex-col items-center gap-2 text-center">
          <div className="h-[clamp(3rem,9.5dvh,5rem)] [&>svg]:h-full [&>svg]:w-auto">
            <Logo size={76} />
          </div>
          <h1 className="letra-maniobra letra-solida text-[clamp(2.2rem,min(10vw,7dvh),3.2rem)] leading-none">Bienvenido</h1>
          <p className="text-zinc-200 [text-shadow:0_1px_4px_rgb(12_8_16/0.95),0_0_10px_rgb(12_8_16/0.8)]">Entra o crea tu cuenta para guardar tu progreso</p>
        </div>
        <form
          // En ventanas bajas los campos se encogen para que todo quepa sin desplazarse.
          className="@container mt-[2.4dvh] flex w-full max-w-[max(17rem,calc(78dvh-225px))] flex-col gap-[4.8dvh]"
          onSubmit={(e) => {
            e.preventDefault();
            enter();
          }}
        >
          {/* Cada campo queda por delante del fuego del que le sigue. */}
          <div className="relative z-10">
            <RhombField label="Correo" links="rising" flame={SKY} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <RhombField
            label="Contraseña"
            links="level"
            flame={EMBER}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <RhombButton>Entrar</RhombButton>
          <button type="button" onClick={enter} className="-mt-[0.5dvh] rounded-2xl border-2 border-azul-claro bg-azul py-3 text-lg font-bold hover:bg-azul-claro">
            Crear cuenta
          </button>
        </form>
        <p className="text-center text-xs text-zinc-400">Versión de prueba: el acceso está abierto.</p>
      </div>
    </main>
  );
}
