import { cookies } from "next/headers";
import { z } from "zod";
import { destinoDeSesion } from "@/lib/destino-sesion";

const COOKIE_VERIFIER = "educontrol_google_verifier";
const DURACION_SEGUNDOS = 60 * 10; // 10 minutos: alcanza para completar el login en Google

const opcionesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/auth/google",
} as const;

const flujoGoogleSchema = z.object({ codeVerifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/), destino: z.string() });

export async function guardarCodeVerifier(codeVerifier: string, destino: unknown) {
  const store = await cookies();
  const retorno = destinoDeSesion(destino);
  const flujo = JSON.stringify({ codeVerifier, destino: retorno });
  // Deja espacio para el nombre y los atributos dentro del límite de la cookie.
  const valor = encodeURIComponent(flujo).length <= 3800 ? flujo : JSON.stringify({ codeVerifier, destino: "/" });
  store.set(COOKIE_VERIFIER, valor, {
    ...opcionesCookie,
    maxAge: DURACION_SEGUNDOS,
  });
}

export async function leerYBorrarCodeVerifier() {
  const store = await cookies();
  const valor = store.get(COOKIE_VERIFIER)?.value;
  if (!valor) return null;
  store.set(COOKIE_VERIFIER, "", { ...opcionesCookie, maxAge: 0 });
  try {
    // Las sesiones en curso antes de este cambio solo guardaban el verificador.
    const datos = valor.startsWith("{") ? JSON.parse(valor) : { codeVerifier: valor, destino: "/" };
    const flujo = flujoGoogleSchema.safeParse(datos);
    return flujo.success ? { ...flujo.data, destino: destinoDeSesion(flujo.data.destino) } : null;
  } catch {
    return null;
  }
}
