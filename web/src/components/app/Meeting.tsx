"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createAccount, emailProblem, findAccount, nameProblem, passwordProblem, type Account } from "@/lib/account";
import { askGoogle, googleReady, loadGoogle } from "@/lib/google";
import { Choice, Dialogue } from "./Dialogue";
import { EMBER, GOLD, SKY } from "./EdgeFlame";
import { RhombField } from "./Rhomb";

/** Los pasos del encuentro, en orden. */
const STEPS = ["who", "confirm", "lam", "company", "start"] as const;
type Step = (typeof STEPS)[number];

/** Lo que dice Lam, palabra por palabra como lo escribió el equipo. Entre asteriscos, lo que se resalta. */
const says = (step: Step, name: string): string =>
  ({
    who: "Ya veo, otro viajero en busca de *la maniobra*.\nContame, *quien sos ?*",
    confirm: `*${name}*, verdad ?`,
    lam: "Mi nombre es *Lam*, y te diré los secretos de *Lamaniobra*.\nPodras *evaluar tus técnicas*, *entrenar tus movimientos* o *consultar los pergaminos*",
    company: "Te acompañare en tu primer incursión por cada método de *Lamaniobra*, si llegas a tener dudas podrás consultarme",
    start: "Entonces, *con que comenzaremos?*",
  })[step];

/** Gestos de Lam (los dibujos están en Arrival.tsx). */
export type Pose = "firme" | "piensa" | "explica" | "lamenta";
const POSE: Record<Step, Pose> = { who: "piensa", confirm: "firme", lam: "explica", company: "firme", start: "piensa" };

const finePointer = () => window.matchMedia("(pointer: fine)").matches;

function GoogleButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex items-center justify-center gap-2.5 rounded-[5px] border-[3px] border-[#0c0810] bg-[#f6efe0] px-4 py-1.5 text-[15px] font-semibold text-[#1f1f1f] outline-none transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-[#d2a4ff] active:scale-[0.98] disabled:opacity-60"
    >
      <svg aria-hidden viewBox="0 0 48 48" className="h-5 w-5">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {busy ? "Abriendo Google…" : "Continuar con Google"}
    </button>
  );
}

/** El encuentro con Lam: crea la cuenta conversando y presenta los caminos de la app. */
export function Meeting({
  account,
  returning,
  draft,
  notice,
  onPose,
  onAccount,
  onBack,
  onDone,
}: {
  /** Quien ya tiene cuenta no vuelve a pasar por el registro. */
  account: Account | null;
  returning: boolean;
  /** Lo que ya se había escrito en el login. */
  draft: { email: string; password: string };
  notice: string | null;
  onPose: (pose: Pose) => void;
  onAccount: (account: Account) => void;
  onBack: () => void;
  onDone: () => void;
}) {
  const [step, setStep] = useState<Step>(account ? (returning ? "start" : "lam") : "who");
  /** Con el correo aprobado se abre el nombre de usuario; antes no. */
  const [approved, setApproved] = useState(false);
  const [email, setEmail] = useState(draft.email);
  const [password, setPassword] = useState(draft.password);
  const [name, setName] = useState(account?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ field: "email" | "password" | "name" | "google"; text: string } | null>(null);

  const index = STEPS.indexOf(step);
  const registered = index >= STEPS.indexOf("lam");
  const last = step === "start";

  // Si algo del registro está mal, Lam se lleva la mano a la cara.
  const pose = problem ? "lamenta" : POSE[step];
  useEffect(() => onPose(pose), [onPose, pose]);
  useEffect(() => {
    if (step === "who") loadGoogle().catch(() => {});
  }, [step]);

  const submitEmail = (e: FormEvent) => {
    e.preventDefault();
    const badEmail = emailProblem(email);
    const badPassword = passwordProblem(password);
    if (badEmail) return setProblem({ field: "email", text: badEmail });
    if (badPassword) return setProblem({ field: "password", text: badPassword });
    setProblem(null);
    setApproved(true);
  };
  const withGoogle = async () => {
    if (!googleReady) return setProblem({ field: "google", text: "El registro con Google todavía no está conectado. Por ahora usa tu correo." });
    setProblem(null);
    setBusy(true);
    try {
      const profile = await askGoogle();
      if (!profile) return;
      const known = findAccount(profile.email);
      if (known) {
        onAccount(known);
        setName(known.name);
        setStep("start");
        return;
      }
      setEmail(profile.email);
      setPassword("");
      setName(profile.name.slice(0, 18));
      setApproved(true);
    } catch {
      setProblem({ field: "google", text: "No se pudo entrar con Google. Intenta de nuevo o usa tu correo." });
    } finally {
      setBusy(false);
    }
  };
  const submitName = (e: FormEvent) => {
    e.preventDefault();
    const bad = nameProblem(name);
    if (bad) return setProblem({ field: "name", text: bad });
    setProblem(null);
    setName(name.trim());
    setStep("confirm");
  };
  const confirm = () => {
    onAccount(createAccount(email, name));
    // Ya cumplió su función: no se conserva ni en memoria.
    setPassword("");
    setStep("lam");
  };

  const hint = (fallback: string) => (
    <p role={problem ? "alert" : undefined} className={`min-h-[1.4em] text-sm leading-snug ${problem ? "font-semibold text-[#ff9d96]" : "text-zinc-300"}`}>
      {problem?.text ?? fallback}
    </p>
  );

  return (
    <Dialogue
      speaker={registered ? "Lam" : "???"}
      text={says(step, name)}
      progress={{ index, total: STEPS.length }}
      label={last ? "Comenzar" : "Continuar"}
      form={step === "who" ? (approved ? "lam-name" : "lam-email") : undefined}
      choice={step === "confirm"}
      corner={registered ? (last ? undefined : { label: "Saltar", onClick: onDone }) : { label: "Volver", onClick: onBack }}
      onNext={() => (last ? onDone() : setStep(STEPS[index + 1]))}
    >
      {step === "who" && !approved && (
        <form id="lam-email" noValidate onSubmit={submitEmail} className="pt-8 sm:pt-10">
          <div className="mx-auto grid max-w-[17rem] gap-8 sm:max-w-none sm:grid-cols-2 sm:gap-7">
            <div className="@container relative z-10">
              <RhombField
                label="Correo"
                links="rising"
                flame={SKY}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus={finePointer()}
                value={email}
                aria-invalid={problem?.field === "email"}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setProblem(null);
                }}
              />
            </div>
            <div className="@container">
              <RhombField
                label="Contraseña"
                links="level"
                flame={EMBER}
                type="password"
                autoComplete="new-password"
                value={password}
                aria-invalid={problem?.field === "password"}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setProblem(null);
                }}
              />
            </div>
          </div>
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row-reverse sm:items-center sm:justify-between sm:gap-5">
            <div className="sm:flex-1">{hint(notice ?? "La contraseña, de 8 caracteres o más.")}</div>
            <GoogleButton busy={busy} onClick={withGoogle} />
          </div>
        </form>
      )}
      {step === "who" && approved && (
        <form id="lam-name" noValidate onSubmit={submitName} className="aparece pt-9 sm:pt-10">
          <div className="@container mx-auto max-w-[19rem] sm:max-w-[21rem]">
            <RhombField
              label="Usuario"
              links="level"
              flame={GOLD}
              type="text"
              autoComplete="nickname"
              autoFocus={finePointer()}
              maxLength={24}
              value={name}
              aria-invalid={problem?.field === "name"}
              onChange={(e) => {
                setName(e.target.value);
                setProblem(null);
              }}
            />
          </div>
          <div className="mt-2.5 text-center">{hint("Elige tu nombre de usuario.")}</div>
        </form>
      )}
      {step === "confirm" && (
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-3 pb-1 pt-4">
          <Choice primary onClick={confirm}>
            Sí
          </Choice>
          <Choice onClick={() => setStep("who")}>No, cambiarlo</Choice>
        </div>
      )}
    </Dialogue>
  );
}
