/**
 * Registro con Google (Google Identity Services, en ventana emergente). Necesita el id de cliente
 * del proyecto en Google Cloud, en `NEXT_PUBLIC_GOOGLE_CLIENT_ID`; es público, no es una clave.
 */
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const SCRIPT = "https://accounts.google.com/gsi/client";

export interface GoogleProfile {
  email: string;
  name: string;
}

interface TokenResponse {
  access_token?: string;
  error?: string;
}
interface GoogleApi {
  accounts: {
    oauth2: {
      initTokenClient(config: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback: (e: { type: string }) => void;
      }): { requestAccessToken(): void };
    };
  };
}
const api = () => (window as unknown as { google?: GoogleApi }).google;

export const googleReady = CLIENT_ID !== "";

let loading: Promise<void> | null = null;
/** Se carga antes del clic: si hay que esperar, el navegador bloquea la ventana emergente. */
export function loadGoogle(): Promise<void> {
  if (!googleReady || api()) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("No se pudo cargar Google."));
    };
    document.head.append(script);
  });
  return loading;
}

/** Abre la ventana de Google y devuelve el correo y el nombre; null si la persona la cierra. */
export async function askGoogle(): Promise<GoogleProfile | null> {
  await loadGoogle();
  const google = api();
  if (!google) throw new Error("No se pudo cargar Google.");
  const token = await new Promise<string | null>((resolve, reject) => {
    google.accounts.oauth2
      .initTokenClient({
        client_id: CLIENT_ID,
        scope: "openid email profile",
        callback: (r) => (r.access_token ? resolve(r.access_token) : r.error === "access_denied" ? resolve(null) : reject(new Error(r.error))),
        error_callback: (e) => (e.type === "popup_closed" ? resolve(null) : reject(new Error(e.type))),
      })
      .requestAccessToken();
  });
  if (!token) return null;
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Google respondió ${res.status}`);
  const info = (await res.json()) as { email?: string; email_verified?: boolean; given_name?: string };
  if (!info.email || info.email_verified === false) throw new Error("Correo sin verificar");
  return { email: info.email, name: info.given_name ?? "" };
}
