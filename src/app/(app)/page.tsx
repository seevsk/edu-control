import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { requerirSesion } from "@/server/auth/session";
import { listarTareasAsignadasAlUsuario, listarTareasPorRevisar } from "@/server/services/tarea";
import { listarCursos } from "@/server/services/curso";
import { listarInvitacionesPendientes, listarMisGrupos } from "@/server/services/grupo";
import { obtenerCalendarioEntre } from "@/server/services/calendario";
import { horaLima, timeAHora } from "@/lib/dates";
import { diaMesCorto, diaSemanaISO, etiquetaFechaLarga, fechaEnZonaLimaISO, sumarDiasISO } from "@/lib/calendario";
import { aOracion, colorCurso } from "@/lib/presentacion";
import { nombreCorto } from "@/lib/nombres";
import { EncabezadoMovil, PaginaCompleta, PageHeader } from "@/components/ui-app/page-header";
import { TaskRow, type FilaTarea } from "@/components/ui-app/task-row";
import { CourseDot } from "@/components/ui-app/course-dot";
import { Toast } from "@/components/toast";
import { cookies } from "next/headers";
import { nombrePila } from "@/lib/nombres";
import { obtenerPerfilCompleto } from "@/server/services/perfil";
import { evaluacionAbierta } from "@/lib/estado-evaluacion";
import { fechaCorta } from "@/lib/formato-fecha";
import { Bienvenida } from "./_components/bienvenida";
import { COOKIE_BIENVENIDA } from "./_components/bienvenida-cookie";

export const metadata: Metadata = { title: "Tu trabajo" };

const DIAS_AGENDA = 7;
const MAX_AGENDA = 8;
const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

interface ItemAgenda {
  clave: string;
  orden: number;
  dia: string;
  hora: string;
  titulo: string;
  tipo: string;
  color: string;
  href: string;
}

function Seccion({ titulo, cantidad, children }: { titulo: string; cantidad: number; children: ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h2 className="flex items-center gap-2 border-b border-border-subtle px-4 pt-5 pb-2 text-[13px] font-semibold text-muted-foreground sm:px-8 md:h-10 md:border-border md:bg-muted md:py-0 md:font-medium md:text-foreground">
        {titulo}
        <span className="font-normal text-subtle-foreground">{cantidad}</span>
      </h2>
      {children}
    </section>
  );
}

function Vacio({ children }: { children: ReactNode }) {
  return <p className="border-b px-4 py-4 text-[13px] text-subtle-foreground sm:px-8">{children}</p>;
}

function FilaPrioridad({ href, titulo, detalle, accion }: { href: string; titulo: string; detalle?: ReactNode; accion?: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-[60px] items-center gap-3 border-b border-border-subtle px-4 py-2.5 text-[15px] hover:bg-muted sm:px-8 md:min-h-[52px] md:py-2 md:text-[13px]">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate">{titulo}</span>
          {detalle && <span className="flex items-center gap-1.5 truncate text-[13px] text-subtle-foreground md:text-xs">{detalle}</span>}
        </span>
        {accion && <span className="shrink-0 text-xs text-muted-foreground">{accion}</span>}
      </Link>
    </li>
  );
}

export default async function InicioPage({ searchParams }: { searchParams: Promise<{ toast?: string }> }) {
  const sesion = await requerirSesion();
  const { toast } = await searchParams;
  const ahora = new Date();
  const hoyISO = fechaEnZonaLimaISO(ahora);
  const [mias, porRevisar, cursos, grupos, invitaciones, agenda, usuario, galletas] = await Promise.all([
    listarTareasAsignadasAlUsuario(sesion.idUsuario, null),
    listarTareasPorRevisar(sesion.idUsuario),
    listarCursos(sesion.idUsuario),
    listarMisGrupos(sesion.idUsuario),
    listarInvitacionesPendientes(sesion.idUsuario),
    obtenerCalendarioEntre(sesion.idUsuario, hoyISO, sumarDiasISO(hoyISO, DIAS_AGENDA)),
    obtenerPerfilCompleto(sesion.idUsuario),
    cookies(),
  ]);

  const detalleGrupo = (grupo: { nombre: string; evaluacion: { curso: { idCurso: number; nombre: string } } | null }) => (
    <>
      {grupo.evaluacion ? <CourseDot idCurso={grupo.evaluacion.curso.idCurso} /> : null}
      {aOracion(grupo.nombre)}
      {grupo.evaluacion ? ` · ${aOracion(grupo.evaluacion.curso.nombre)}` : ""}
    </>
  );

  type TareaPropia = (typeof mias)[number];
  const devuelta = (tarea: TareaPropia) =>
    tarea.estado === "en_progreso" && tarea.historial[0]?.valorAnterior === "en_revision";
  const hrefTarea = (tarea: TareaPropia) => `/grupos/${tarea.idGrupo}?tarea=${tarea.idTarea}`;
  const aFila = (tarea: TareaPropia): FilaTarea => ({
    idTarea: tarea.idTarea,
    titulo: tarea.titulo,
    estado: tarea.estado,
    fechaLimite: tarea.fechaLimite,
    asignado: null,
    nota: devuelta(tarea) ? "Devuelta" : undefined,
    detalle: detalleGrupo(tarea.grupo),
  });
  const esperandoOtros = mias.filter((tarea) => tarea.estado === "en_revision");
  const hastaManana = new Date(`${sumarDiasISO(hoyISO, 1)}T00:00:00-05:00`);
  const teToca = mias.filter((tarea) => tarea.estado !== "en_revision");
  const tareasConAccion = teToca.filter((tarea) => devuelta(tarea) && (!tarea.fechaLimite || tarea.fechaLimite >= hastaManana));
  const otrasTareas = teToca.filter((tarea) => !devuelta(tarea) && (!tarea.fechaLimite || tarea.fechaLimite >= hastaManana));
  const prioridades = [
    ...teToca.flatMap((tarea) => tarea.fechaLimite && tarea.fechaLimite < hastaManana
      ? [{
          fecha: tarea.fechaLimite,
          fila: <TaskRow key={`tarea-${tarea.idTarea}`} tarea={aFila(tarea)} href={hrefTarea(tarea)} ahora={ahora} alta conAvatar={false} />,
        }]
      : []),
    ...cursos.flatMap((curso) => curso.evaluaciones
      .filter((evaluacion) => evaluacionAbierta(evaluacion.estado) && evaluacion.fechaCierre < hastaManana)
      .map((evaluacion) => ({
        fecha: evaluacion.fechaCierre,
        fila: <FilaPrioridad
          key={`evaluacion-${evaluacion.idEvaluacion}`}
          href={`/cursos/${curso.idCurso}?evaluacion=${evaluacion.idEvaluacion}`}
          titulo={evaluacion.nombre}
          detalle={`Evaluación · ${aOracion(curso.nombre)}`}
          accion={`${fechaCorta(evaluacion.fechaCierre, { ahora })} · ${horaLima(evaluacion.fechaCierre)}`}
        />,
      }))),
  ].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  const vencidas = prioridades.filter((item) => item.fecha <= ahora);
  const vencenHoy = prioridades.filter((item) => item.fecha > ahora);
  const requierenAccion = tareasConAccion.length + porRevisar.length + invitaciones.length;

  const resumen = [
    vencenHoy.length ? `${vencenHoy.length} ${vencenHoy.length === 1 ? "vence" : "vencen"} hoy` : null,
    vencidas.length ? `${vencidas.length} ${vencidas.length === 1 ? "pendiente vencido" : "pendientes vencidos"}` : null,
    requierenAccion ? `${requierenAccion} ${requierenAccion === 1 ? "requiere" : "requieren"} tu acción` : null,
  ].filter(Boolean);

  const etiquetaDia = (fechaISO: string) => {
    if (fechaISO === hoyISO) return "Hoy";
    if (fechaISO === sumarDiasISO(hoyISO, 1)) return "Mañana";
    const [, , dia] = fechaISO.split("-").map(Number);
    return `${DIAS_CORTOS[diaSemanaISO(fechaISO) - 1]} ${dia}`;
  };
  const minutos = (fecha: Date) => fecha.getUTCHours() * 60 + fecha.getUTCMinutes();
  const items: ItemAgenda[] = [];
  for (let indice = 0; indice < DIAS_AGENDA; indice++) {
    const fechaISO = sumarDiasISO(hoyISO, indice);
    for (const horario of agenda.horarios.filter((sesion) => sesion.diaSemana === diaSemanaISO(fechaISO))) {
      const inicio = new Date(`${fechaISO}T00:00:00-05:00`).getTime() + minutos(horario.horaInicio) * 60_000;
      if (inicio < ahora.getTime()) continue;
      items.push({
        clave: `clase-${horario.idHorario}-${fechaISO}`,
        orden: inicio,
        dia: etiquetaDia(fechaISO),
        hora: timeAHora(horario.horaInicio),
        titulo: aOracion(horario.curso.nombre),
        tipo: horario.curso.modalidad ? `Clase · ${horario.curso.modalidad === "presencial" ? "presencial" : "remota"}` : "Clase",
        color: colorCurso(horario.curso.idCurso),
        href: `/cursos/${horario.curso.idCurso}`,
      });
    }
  }
  for (const evaluacion of agenda.evaluaciones) {
    if (evaluacion.fechaCierre < ahora || evaluacion.estado === "completada") continue;
    items.push({
      clave: `evaluacion-${evaluacion.idEvaluacion}`,
      orden: evaluacion.fechaCierre.getTime(),
      dia: etiquetaDia(fechaEnZonaLimaISO(evaluacion.fechaCierre)),
      hora: horaLima(evaluacion.fechaCierre),
      titulo: evaluacion.nombre,
      tipo: `Evaluación · ${aOracion(evaluacion.curso.nombre)}`,
      color: colorCurso(evaluacion.curso.idCurso),
      href: `/cursos/${evaluacion.curso.idCurso}?evaluacion=${evaluacion.idEvaluacion}`,
    });
  }
  for (const tarea of agenda.tareas) {
    if (!tarea.fechaLimite || tarea.fechaLimite < ahora || tarea.estado === "completada") continue;
    items.push({
      clave: `tarea-${tarea.idTarea}`,
      orden: tarea.fechaLimite.getTime(),
      dia: etiquetaDia(fechaEnZonaLimaISO(tarea.fechaLimite)),
      hora: horaLima(tarea.fechaLimite),
      titulo: tarea.titulo,
      tipo: `Tarea · ${aOracion(tarea.grupo.nombre)}`,
      color: "var(--estado-en-progreso)",
      href: `/grupos/${tarea.idGrupo}?tarea=${tarea.idTarea}`,
    });
  }
  for (const reunion of agenda.reuniones) {
    if (reunion.fin < ahora) continue;
    items.push({
      clave: `reunion-${reunion.idReunion}`,
      orden: reunion.inicio.getTime(),
      dia: etiquetaDia(fechaEnZonaLimaISO(reunion.inicio)),
      hora: horaLima(reunion.inicio),
      titulo: reunion.titulo,
      tipo: "Reunión",
      color: "var(--cat-reunion)",
      href: `/reuniones/${reunion.idReunion}`,
    });
  }
  const proximas = items.sort((a, b) => a.orden - b.orden).slice(0, MAX_AGENDA);
  const proximaReunion = items.find((item) => item.tipo === "Reunión");
  // Guía de primer ingreso: visible hasta completar los tres pasos o hasta que el usuario la oculte.
  const perfil = usuario.perfil;
  const datosBienvenida = {
    nombre: nombrePila(usuario.nombre) || usuario.nombre,
    perfilCompleto: Boolean(perfil?.institucion && perfil.carrera && perfil.ciclo),
    visibleEnBusqueda: perfil?.visibleEnBusqueda ?? true,
    cursosConHorario: cursos.filter((curso) => curso.horarios.length > 0).length,
    tieneGrupo: grupos.length > 0,
    invitacionesPendientes: invitaciones.length,
    sesiones: cursos.flatMap((curso) =>
      curso.horarios
        .filter((horario) => horario.diaSemana <= 5)
        .map((horario) => ({ idCurso: curso.idCurso, diaSemana: horario.diaSemana, inicioMin: minutos(horario.horaInicio), finMin: minutos(horario.horaFin) })),
    ),
  };
  const guiaPendiente = !datosBienvenida.perfilCompleto || !datosBienvenida.cursosConHorario || !datosBienvenida.tieneGrupo;
  const mostrarBienvenida = guiaPendiente && galletas.get(COOKIE_BIENVENIDA)?.value !== "1";
  const contextoInicio = `${etiquetaFechaLarga(hoyISO)}${resumen.length ? ` · ${resumen.join(" y ")}` : " · nada urgente por ahora"}`;

  return (
    <PaginaCompleta>
      <Toast mensaje={toast} />
      <EncabezadoMovil titulo="Tu trabajo" contexto={contextoInicio} />
      <PageHeader titulo="Tu trabajo" contexto={<span>{contextoInicio}</span>} ocultarEnMovil />
      {mostrarBienvenida ? <Bienvenida datos={datosBienvenida} fechaTexto="Primeros pasos" /> : null}
      <div className="flex flex-1 flex-wrap">
        <div className="min-w-0 flex-[999_1_480px]">

          {vencenHoy.length > 0 && (
            <Seccion titulo="Vence hoy" cantidad={vencenHoy.length}><ul>{vencenHoy.map(({ fila }) => fila)}</ul></Seccion>
          )}
          {vencidas.length > 0 && (
            <Seccion titulo="Vencido pendiente" cantidad={vencidas.length}><ul>{vencidas.map(({ fila }) => fila)}</ul></Seccion>
          )}
          <Seccion titulo="Requiere tu acción" cantidad={requierenAccion}>
            {requierenAccion ? (
              <ul>
                {invitaciones.length > 0 && (
                  <FilaPrioridad
                    href="/notificaciones?filtro=invitaciones"
                    titulo={invitaciones.length === 1 ? "Tienes una invitación por responder" : `Tienes ${invitaciones.length} invitaciones por responder`}
                    accion="Ver invitaciones"
                  />
                )}
                {tareasConAccion.map((tarea) => (
                  <TaskRow key={tarea.idTarea} tarea={aFila(tarea)} href={hrefTarea(tarea)} ahora={ahora} alta conAvatar={false} />
                ))}
                {porRevisar.map((tarea) => (
                  <FilaPrioridad
                    key={`revision-${tarea.idTarea}`}
                    href={`/grupos/${tarea.grupo.idGrupo}?tarea=${tarea.idTarea}`}
                    titulo={tarea.titulo}
                    detalle={<>{detalleGrupo(tarea.grupo)}
                      {tarea.asignado ? ` · ${nombreCorto(tarea.asignado.nombre, tarea.asignado.apellidos)} la terminó` : ""}
                      {tarea.fechaTerminada ? ` el ${diaMesCorto(fechaEnZonaLimaISO(tarea.fechaTerminada))}` : ""}
                    </>}
                    accion="Revisar"
                  />
                ))}
              </ul>
            ) : <Vacio>Estás al día con tus revisiones, devoluciones e invitaciones.</Vacio>}
          </Seccion>
          {proximaReunion && (
            <Seccion titulo="Próxima reunión" cantidad={1}>
              <ul>
                <FilaPrioridad href={proximaReunion.href} titulo={proximaReunion.titulo} detalle={`${proximaReunion.dia} · ${proximaReunion.hora}`} accion="Ver reunión" />
              </ul>
            </Seccion>
          )}
          <Seccion titulo="Otras tareas asignadas" cantidad={otrasTareas.length}>
            {otrasTareas.length ? (
              <ul>{otrasTareas.map((tarea) => <TaskRow key={tarea.idTarea} tarea={aFila(tarea)} href={hrefTarea(tarea)} ahora={ahora} alta conAvatar={false} />)}</ul>
            ) : <Vacio>No tienes otras tareas asignadas.</Vacio>}
          </Seccion>

          <Seccion titulo="Esperando a otros" cantidad={esperandoOtros.length}>
            {esperandoOtros.length ? (
              <ul>
                {esperandoOtros.map((tarea) => (
                  <TaskRow key={tarea.idTarea} tarea={aFila(tarea)} href={`/grupos/${tarea.idGrupo}?tarea=${tarea.idTarea}`} ahora={ahora} alta conAvatar={false} />
                ))}
              </ul>
            ) : (
              <Vacio>Cuando envíes una entrega, aparecerá aquí hasta que el líder la revise.</Vacio>
            )}
          </Seccion>
        </div>

        <aside aria-label="Próximas fechas" className="flex-[1_1_300px] border-t px-4 py-5 sm:px-6 lg:max-w-[380px] lg:border-t-0 lg:border-l">
          <h2 className="mb-3 text-[13px] font-medium">Próximas fechas</h2>
          {proximas.length ? (
            <ul>
              {proximas.map((item) => (
                <li key={item.clave}>
                  <Link href={item.href} className="flex gap-3 border-b py-2.5 text-[13px] hover:text-foreground">
                    <span className="w-16 shrink-0 text-xs leading-5 text-subtle-foreground tabular-nums">
                      {item.dia}
                      <br />
                      {item.hora}
                    </span>
                    <span className="w-[3px] shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate">{item.titulo}</span>
                      <span className="mt-0.5 block truncate text-xs text-subtle-foreground">{item.tipo}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-subtle-foreground">Tus clases, evaluaciones, entregas y reuniones de los próximos 7 días aparecerán aquí.</p>
          )}
          <Link href="/calendario" className="mt-3.5 inline-block text-[13px] text-muted-foreground hover:text-foreground max-md:flex max-md:min-h-11 max-md:w-fit max-md:items-center">Abrir calendario</Link>
        </aside>
      </div>
    </PaginaCompleta>
  );
}
