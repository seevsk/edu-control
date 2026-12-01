import { env } from "@/lib/env";
import { validarTokenRecordatorios } from "@/server/auth/recordatorios-oidc";
import { generarRecordatoriosEvaluaciones } from "@/server/services/recordatorio-evaluacion";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const audiencia = new URL("/api/interno/recordatorios-evaluaciones", env.APP_URL).href;
  if (!token || !await validarTokenRecordatorios(token, audiencia)) {
    return new Response(null, { status: 404 });
  }

  const resultado = await generarRecordatoriosEvaluaciones();
  return Response.json(resultado, { status: resultado.errores ? 500 : 200 });
}
