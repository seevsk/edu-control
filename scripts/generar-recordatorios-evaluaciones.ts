import "dotenv/config";
import { generarRecordatoriosEvaluaciones } from "../src/server/services/recordatorio-evaluacion";
import { prisma } from "../src/server/db/client";

generarRecordatoriosEvaluaciones()
  .then((resultado) => {
    console.log("Recordatorios de evaluaciones", resultado);
    if (resultado.errores) process.exitCode = 1;
  })
  .catch((error: unknown) => {
    console.error("Falló la generación de recordatorios de evaluaciones", error instanceof Error ? error.name : "error");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
