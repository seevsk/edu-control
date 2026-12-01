import { fechaLimaISO, sumarDiasISO } from "@/lib/calendario";
import { inicioDeDiaLimaAUtc } from "@/lib/dates";
import { prisma } from "@/server/db/client";
import { registrarNotificacion } from "@/server/notifications/crear-notificacion";
import { plantillasNotificacion } from "@/server/notifications/templates";

const PLAZOS = [2, 7] as const;

/** El primer plazo vencido es el más cercano al cierre. */
function plazoPendiente(fechaCierre: Date, fechaCreacion: Date, ahora: Date) {
  const diaCierre = fechaLimaISO(fechaCierre);
  return PLAZOS.find((dias) => {
    const diaAviso = sumarDiasISO(diaCierre, -dias);
    const horaAviso = new Date(`${diaAviso}T07:30:00-05:00`);
    return horaAviso <= ahora && fechaCreacion <= horaAviso;
  });
}

export async function generarRecordatoriosEvaluaciones(ahora = new Date()) {
  const hasta = inicioDeDiaLimaAUtc(sumarDiasISO(fechaLimaISO(ahora), 8));
  const evaluaciones = await prisma.evaluacion.findMany({
    where: {
      fechaCierre: { gt: ahora, lt: hasta },
      estado: { in: ["pendiente", "en_progreso"] },
      curso: { activo: true, usuario: { eliminadoEn: null } },
    },
    select: {
      idEvaluacion: true,
      nombre: true,
      fechaCierre: true,
      fechaCreacion: true,
      curso: { select: { idCurso: true, idUsuario: true, nombre: true } },
    },
  });

  let creados = 0;
  let errores = 0;
  for (const evaluacion of evaluaciones) {
    const { idEvaluacion, nombre, fechaCierre, fechaCreacion, curso } = evaluacion;
    const dias = plazoPendiente(fechaCierre, fechaCreacion, ahora);
    if (dias === undefined) continue;

    try {
      const aviso = await registrarNotificacion({
        idUsuario: curso.idUsuario,
        tipo: "evaluacion_recordatorio",
        claveRecordatorio: `${idEvaluacion}:${fechaCierre.toISOString()}:${dias}`,
        ...plantillasNotificacion.recordatorioEvaluacion(nombre, curso.nombre, curso.idCurso, idEvaluacion, fechaCierre),
      });
      if (aviso) creados++;
    } catch (error) {
      errores++;
      console.error(`No se pudo registrar el recordatorio de la evaluación ${idEvaluacion}:`, error instanceof Error ? error.name : "error");
    }
  }

  return { creados, errores };
}
