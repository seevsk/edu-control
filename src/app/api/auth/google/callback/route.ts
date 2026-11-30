import { NextRequest, NextResponse } from "next/server";
import { validarCallbackGoogle } from "@/server/auth/google";
import { leerYBorrarCodeVerifier } from "@/server/auth/pkce-cookie";
import { crearSesion } from "@/server/auth/session";
import { iniciarSesionConGoogle } from "@/server/services/usuario";
import { env } from "@/lib/env";
import { rutaDeInicioSesion } from "@/lib/destino-sesion";

export async function GET(request: NextRequest) {
  const flujo = await leerYBorrarCodeVerifier();

  if (!flujo) {
    return NextResponse.redirect(new URL("/login?error=sesion_expirada", env.APP_URL));
  }

  try {
    // Detras de un proxy (Render) request.url puede traer el host interno; openid-client deriva
    // el redirect_uri de esta URL y debe coincidir exacto con el registrado en Google.
    const callbackUrl = new URL(`/api/auth/google/callback${request.nextUrl.search}`, env.APP_URL);
    const claims = await validarCallbackGoogle(callbackUrl, flujo.codeVerifier);
    const usuario = await iniciarSesionConGoogle(claims);
    await crearSesion(usuario.idUsuario);
  } catch (error) {
    console.error("Fallo el login con Google", error);
    return NextResponse.redirect(new URL(rutaDeInicioSesion("/login", flujo.destino, "google"), env.APP_URL));
  }

  return NextResponse.redirect(new URL(flujo.destino, env.APP_URL));
}
