const RUTA_PRIVADA = /^\/(?:$|(?:grupos|cursos|reuniones|calendario|notificaciones|usuarios|perfil|tu|invitaciones)(?:\/[a-z0-9_-]+)*\/?$)/;

/** Solo pantallas internas. La pantalla de destino sigue comprobando sus permisos. */
export function destinoDeSesion(valor: unknown): string {
  if (typeof valor !== "string" || valor.length > 2048 || valor.trim() !== valor) return "/";
  const [ruta] = valor.split(/[?#]/, 1);
  return RUTA_PRIVADA.test(ruta) ? valor : "/";
}

export function rutaDeInicioSesion(ruta: string, destino: unknown, error?: string): string {
  const parametros = new URLSearchParams();
  const regreso = destinoDeSesion(destino);
  if (regreso !== "/") parametros.set("volver", regreso);
  if (error) parametros.set("error", error);
  return parametros.size ? `${ruta}?${parametros}` : ruta;
}
