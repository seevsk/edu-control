"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck, CircleHelp, LoaderCircle, TriangleAlert, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { reunirseAhoraAction } from "@/app/(app)/reuniones/actions";
import { ACCION_MOVIL } from "@/components/ui-app/page-header";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { claseBotonReunion, type TamanoBoton } from "./boton-unirse";

type Disponibilidad = Awaited<ReturnType<typeof reunirseAhoraAction>>;

const ESTADO_HORARIO = {
  libre: { texto: "Libre", Icono: CircleCheck, color: "text-estado-completada" },
  ocupado: { texto: "Ocupado", Icono: TriangleAlert, color: "text-estado-en-progreso" },
  sin_horario: { texto: "Sin horario registrado", Icono: CircleHelp, color: "text-muted-foreground" },
};

export function BotonReunirseAhora({
  idGrupo,
  enCurso = false,
  tamano = "m",
  texto,
  anchoCompleto = false,
  icono = false,
  className,
}: {
  idGrupo: number;
  enCurso?: boolean;
  tamano?: TamanoBoton;
  texto?: string;
  anchoCompleto?: boolean;
  icono?: boolean;
  className?: string;
}) {
  const [pendiente, iniciarTransicion] = useTransition();
  const [disponibilidad, setDisponibilidad] = useState<Disponibilidad | null>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const etiqueta = texto ?? (enCurso ? "Unirse a la reunión en curso" : "Reunirse ahora");
  const hayCruces = disponibilidad?.integrantes.some((integrante) => integrante.estado === "ocupado");
  const faltanHorarios = disponibilidad?.integrantes.some((integrante) => integrante.estado === "sin_horario");

  function revisar() {
    if (pendiente) return;
    iniciarTransicion(async () => {
      setDisponibilidad(await reunirseAhoraAction(idGrupo, "revisar"));
    });
  }

  function confirmar() {
    if (pendiente) return;
    iniciarTransicion(async () => {
      await reunirseAhoraAction(idGrupo, "confirmar");
    });
  }

  return (
    <div className={cn(anchoCompleto && "w-full [&_button]:w-full", className)}>
      <button
        ref={disparador}
        type="button"
        onClick={revisar}
        aria-label={icono ? etiqueta : undefined}
        aria-disabled={pendiente}
        aria-busy={pendiente}
        className={icono ? ACCION_MOVIL : claseBotonReunion(tamano, pendiente ? "cargando" : "activo")}
      >
        {pendiente ? <LoaderCircle className="animate-spin" aria-hidden /> : <Video aria-hidden />}
        {icono ? null : pendiente ? (enCurso ? "Entrando…" : "Consultando horarios…") : etiqueta}
      </button>
      <AlertDialog
        open={disponibilidad !== null}
        onOpenChange={(abierto) => {
          if (!abierto && !pendiente) setDisponibilidad(null);
        }}
      >
        <AlertDialogContent
          className="max-h-[90dvh] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-3 max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-t-[18px] max-md:rounded-b-none max-md:data-[size=default]:max-w-none"
          onCloseAutoFocus={(evento) => {
            evento.preventDefault();
            disparador.current?.focus();
          }}
        >
          <AlertDialogTitle>Disponibilidad del grupo</AlertDialogTitle>
          <AlertDialogDescription className="text-left">
            {disponibilidad?.horario} · {hayCruces
              ? "Hay cruces de horario. Puedes iniciar la reunión de todas formas."
              : faltanHorarios ? "Hay integrantes sin horario registrado." : "Todos están libres según sus horarios registrados."}
          </AlertDialogDescription>
          <div className="flex min-h-0 flex-col">
            <ul className="min-h-0 divide-y overflow-y-auto rounded-lg border px-3 text-sm" aria-label="Disponibilidad por integrante">
              {disponibilidad?.integrantes.map(({ idUsuario, nombre, estado }) => {
                const { texto, Icono, color } = ESTADO_HORARIO[estado];
                return (
                  <li key={idUsuario} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0 wrap-break-word font-medium">{nombre}</span>
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Icono className={cn("size-4 shrink-0", color)} aria-hidden />
                      {texto}
                    </span>
                  </li>
                );
              })}
            </ul>
            {hayCruces && !pendiente && (
              <Link href={`/reuniones/nueva?grupo=${idGrupo}`} className="mt-1 flex min-h-11 w-fit items-center text-sm underline underline-offset-4">
                Buscar otro horario
              </Link>
            )}
          </div>
          <AlertDialogFooter className="max-md:pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <AlertDialogCancel disabled={pendiente} className="max-md:h-11">Cancelar</AlertDialogCancel>
            <Button type="button" onClick={confirmar} disabled={pendiente} className="max-md:h-11">
              {pendiente && <LoaderCircle className="animate-spin" aria-hidden />}
              {pendiente ? "Abriendo sala…" : hayCruces ? "Iniciar de todas formas" : "Iniciar reunión"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
