import "./configurar-zod";
import { z } from "zod";

const horaHHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida");

/** "2026-02-31" cumple el patron pero no existe: Date la normalizaria al 3 de marzo. */
function esFechaReal(valor: string) {
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

export const crearReunionSchema = z
  .object({
    idGrupo: z.coerce.number().int().positive("Elige un grupo"),
    titulo: z.string().trim().min(1, "El título es obligatorio").max(120, "El título admite hasta 120 caracteres"),
    fecha: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
      .refine(esFechaReal, "Fecha inválida"),
    horaInicio: horaHHMM,
    horaFin: horaHHMM,
    lugar: z.string().trim().max(160, "El lugar admite hasta 160 caracteres").optional().or(z.literal("")),
    enlace: z
      .string()
      .trim()
      .refine((valor) => valor === "" || /^https?:\/\//i.test(valor), {
        message: "El enlace debe empezar con http:// o https://",
      })
      .optional()
      .or(z.literal("")),
    // El checkbox llega como "on" o ausente. Con videollamada se ignora `enlace`.
    videollamada: z.preprocess((valor) => valor === "on" || valor === true, z.boolean()),
  })
  .refine((datos) => datos.horaFin > datos.horaInicio, {
    message: "La hora de fin debe ser después de la de inicio",
    path: ["horaFin"],
  });

export const responderReunionSchema = z.object({
  respuesta: z.enum(["asistire", "no_asistire"]),
});

export const idReunionSchema = z.coerce.number().int().positive();
export const idGrupoSchema = z.coerce.number().int().positive();
export const pasoReunionInmediataSchema = z.enum(["revisar", "confirmar"]);
