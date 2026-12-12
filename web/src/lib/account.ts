/**
 * Cuentas de la versión de prueba: viven solo en este dispositivo (correo y nombre).
 * La contraseña nunca se guarda; comprobarla le toca al servidor, cuando exista. Ese día,
 * `createAccount` y `findAccount` son lo único que hay que conectar.
 */
export interface Account {
  email: string;
  name: string;
}

const KEY = "lamaniobra:accounts:v1";
export const MIN_PASSWORD = 8;

const clean = (email: string) => email.trim().toLowerCase();

function readAccounts(): Account[] {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? (list as Account[]) : [];
  } catch {
    return [];
  }
}

export function findAccount(email: string): Account | null {
  return readAccounts().find((a) => a.email === clean(email)) ?? null;
}

export function createAccount(email: string, name: string): Account {
  const account = { email: clean(email), name: name.trim() };
  try {
    window.localStorage.setItem(KEY, JSON.stringify([...readAccounts().filter((a) => a.email !== account.email), account]));
  } catch {
    /* sin almacenamiento */
  }
  return account;
}

/** Cada revisión devuelve qué corregir, o null si está bien. */
export function emailProblem(email: string): string | null {
  if (!email.trim()) return "Falta tu correo.";
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(email.trim())) return "Ese correo no está completo. Tiene que ser como nombre@correo.com.";
  if (findAccount(email)) return "Ese correo ya tiene cuenta en este dispositivo. Vuelve y toca Entrar.";
  return null;
}

export function passwordProblem(password: string): string | null {
  return password.length < MIN_PASSWORD ? `Tu contraseña necesita al menos ${MIN_PASSWORD} caracteres.` : null;
}

export function nameProblem(name: string): string | null {
  const n = name.trim();
  if (n.length < 2) return "Tu nombre necesita al menos 2 letras.";
  if (n.length > 18) return "Muy largo: hasta 18 caracteres.";
  if (!/^[\p{L}\p{M}\p{N} ._-]+$/u.test(n)) return "Usa solo letras, números, espacios, puntos o guiones.";
  return null;
}
