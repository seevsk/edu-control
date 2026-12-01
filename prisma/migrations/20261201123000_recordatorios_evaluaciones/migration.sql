ALTER TYPE "TipoNotificacion" ADD VALUE 'evaluacion_recordatorio';

ALTER TABLE "notificacion" ADD COLUMN "clave_recordatorio" TEXT;

CREATE UNIQUE INDEX "notificacion_clave_recordatorio_key" ON "notificacion"("clave_recordatorio");
