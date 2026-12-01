import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { generarRecordatoriosEvaluaciones } from "@/server/services/recordatorio-evaluacion";

export const runtime = "nodejs";

function hash(valor: string) {
  return createHash("sha256").update(valor).digest();
}

export async function POST(request: Request) {
  const autorizacion = request.headers.get("authorization");
  if (!env.RECORDATORIOS_SECRET || !autorizacion ||
      !timingSafeEqual(hash(autorizacion), hash(`Bearer ${env.RECORDATORIOS_SECRET}`))) {
    return new Response(null, { status: 404 });
  }

  const resultado = await generarRecordatoriosEvaluaciones();
  return Response.json(resultado, { status: resultado.errores ? 500 : 200 });
}
