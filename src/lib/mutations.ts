import type {
  AsignacionPartida,
  DetallePeriodo,
  EditarHeladoInput,
  EditarVentaInput,
  Evento,
  Helado,
  Partida,
  Periodo,
  Venta,
} from "@/types";
import type { EstadoApp } from "./app-store";

function nuevoId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function crearEvento(
  tipo: Evento["tipo"],
  mensaje: string,
  fecha: string,
  heladoId?: string,
  partidaId?: string
): Evento {
  return {
    id: nuevoId("evento"),
    tipo,
    mensaje,
    fecha,
    heladoId,
    partidaId,
  };
}

export function ordenarPartidas(partidas: Partida[]): Partida[] {
  return [...partidas].sort((a, b) =>
    a.fechaIngreso.localeCompare(b.fechaIngreso)
  );
}

export function obtenerPartidaEnCurso(
  partidas: Partida[],
  heladoId: string
): Partida | undefined {
  const propias = ordenarPartidas(
    partidas.filter((p) => p.heladoId === heladoId)
  );
  return (
    propias.find(
      (p) => p.estado === "en_venta" && p.cantidadRemanente > 0
    ) ?? propias[propias.length - 1]
  );
}

/** Deja una sola partida en curso (la primera con stock) y ordena estados FIFO. */
export function normalizarPartidas(
  partidas: Partida[],
  heladoId: string,
  ahora: string
): Partida[] {
  const propias = ordenarPartidas(
    partidas.filter((p) => p.heladoId === heladoId)
  );
  const actualizadas = new Map<string, Partida>();
  let hayActiva = false;

  propias.forEach((p) => {
    const nueva: Partida = { ...p };

    if (nueva.cantidadRemanente <= 0) {
      nueva.cantidadRemanente = 0;
      nueva.estado = "agotada";
      nueva.fechaAgotada = nueva.fechaAgotada ?? ahora;
    } else if (!hayActiva) {
      nueva.estado = "en_venta";
      nueva.fechaAgotada = null;
      nueva.fechaActivacion = nueva.fechaActivacion ?? ahora;
      hayActiva = true;
    } else {
      nueva.estado = "en_espera";
      nueva.fechaAgotada = null;
    }

    actualizadas.set(nueva.id, nueva);
  });

  return partidas.map((p) => actualizadas.get(p.id) ?? p);
}

export function recalcularHelado(
  helado: Helado,
  partidas: Partida[],
  ventas: Venta[]
): Helado {
  const propias = partidas.filter((p) => p.heladoId === helado.id);
  const stockActual = propias.reduce(
    (acc, p) => acc + p.cantidadRemanente,
    0
  );
  const ventasTotales = ventas
    .filter(
      (v) => v.heladoId === helado.id && !v.periodoId && !v.anulada
    )
    .reduce((acc, v) => acc + v.cantidad, 0);

  return { ...helado, stockActual, ventasTotales };
}

function agregadosDeVentas(ventas: Venta[], fechaCierre: string) {
  const detalleMap = new Map<string, DetallePeriodo>();

  ventas.forEach((v) => {
    const actual = detalleMap.get(v.heladoId) ?? {
      heladoId: v.heladoId,
      heladoNombre: v.heladoNombre,
      unidades: 0,
      facturacion: 0,
      ganancia: 0,
    };
    actual.unidades += v.cantidad;
    actual.facturacion += v.total;
    actual.ganancia += v.ganancia;
    detalleMap.set(v.heladoId, actual);
  });

  const detalle = [...detalleMap.values()].sort(
    (a, b) => b.unidades - a.unidades
  );
  const fechaInicio =
    ventas.length > 0
      ? ventas.reduce(
          (min, v) => (v.fecha < min ? v.fecha : min),
          ventas[0].fecha
        )
      : fechaCierre;

  return {
    fechaInicio,
    unidades: detalle.reduce((acc, d) => acc + d.unidades, 0),
    facturacion: detalle.reduce((acc, d) => acc + d.facturacion, 0),
    costo: ventas.reduce((acc, v) => acc + v.costoTotal, 0),
    ganancia: detalle.reduce((acc, d) => acc + d.ganancia, 0),
    detalle,
  };
}

/**
 * Recalcula los períodos cerrados desde las ventas que siguen vigentes.
 * Si un período se queda sin ventas válidas, se elimina y sus ventas se
 * desvinculan para no dejar referencias huérfanas.
 */
export function recalcularPeriodos(
  periodos: Periodo[],
  ventas: Venta[]
): { periodos: Periodo[]; ventas: Venta[] } {
  const eliminados = new Set<string>();
  const actualizados: Periodo[] = [];

  periodos.forEach((periodo) => {
    const delPeriodo = ventas.filter(
      (v) => v.periodoId === periodo.id && !v.anulada
    );

    if (delPeriodo.length === 0) {
      eliminados.add(periodo.id);
      return;
    }

    actualizados.push({
      ...periodo,
      ...agregadosDeVentas(delPeriodo, periodo.fechaCierre),
    });
  });

  const ventasActualizadas =
    eliminados.size === 0
      ? ventas
      : ventas.map((v) =>
          v.periodoId && eliminados.has(v.periodoId)
            ? { ...v, periodoId: null }
            : v
        );

  return { periodos: actualizados, ventas: ventasActualizadas };
}

export interface ResultadoFIFO {
  asignaciones: AsignacionPartida[];
  actualizadas: Map<string, Partida>;
  agotadas: Partida[];
  activada?: Partida;
}

export function asignarFIFO(
  partidasDelHelado: Partida[],
  cantidad: number,
  fecha: string
): ResultadoFIFO {
  if (cantidad < 1) throw new Error("La cantidad debe ser mayor a cero.");

  const disponibles = ordenarPartidas(partidasDelHelado).filter(
    (p) => p.cantidadRemanente > 0
  );

  let pendiente = cantidad;
  const asignaciones: AsignacionPartida[] = [];
  const actualizadas = new Map<string, Partida>();
  const agotadas: Partida[] = [];

  for (const p of disponibles) {
    if (pendiente <= 0) break;
    const tomar = Math.min(pendiente, p.cantidadRemanente);
    const nueva: Partida = {
      ...p,
      cantidadVendida: p.cantidadVendida + tomar,
      cantidadRemanente: p.cantidadRemanente - tomar,
    };

    if (nueva.cantidadRemanente === 0) {
      nueva.estado = "agotada";
      nueva.fechaAgotada = fecha;
      agotadas.push(nueva);
    }

    asignaciones.push({
      partidaId: p.id,
      cantidad: tomar,
      costoUnitario: p.costoUnitario,
    });
    actualizadas.set(p.id, nueva);
    pendiente -= tomar;
  }

  if (pendiente > 0) {
    throw new Error("No hay stock suficiente para completar la venta.");
  }

  const finales = partidasDelHelado.map((p) => actualizadas.get(p.id) ?? p);
  const hayActiva = finales.some(
    (p) => p.estado === "en_venta" && p.cantidadRemanente > 0
  );

  let activada: Partida | undefined;
  if (!hayActiva) {
    const siguiente = ordenarPartidas(
      finales.filter(
        (p) => p.estado === "en_espera" && p.cantidadRemanente > 0
      )
    )[0];

    if (siguiente) {
      const nueva: Partida = {
        ...siguiente,
        estado: "en_venta",
        fechaActivacion: fecha,
      };
      actualizadas.set(siguiente.id, nueva);
      activada = nueva;
    }
  }

  return { asignaciones, actualizadas, agotadas, activada };
}

function fusionarAsignaciones(
  base: AsignacionPartida[],
  extra: AsignacionPartida[]
): AsignacionPartida[] {
  const mapa = new Map<string, AsignacionPartida>();

  [...base, ...extra].forEach((a) => {
    const actual = mapa.get(a.partidaId);
    if (actual) {
      mapa.set(a.partidaId, {
        ...actual,
        cantidad: actual.cantidad + a.cantidad,
      });
    } else {
      mapa.set(a.partidaId, { ...a });
    }
  });

  return [...mapa.values()];
}

function quitarAsignacionDePartida(
  venta: Venta,
  partidaId: string,
  ahora: string
): Venta {
  const restantes = venta.asignaciones.filter(
    (a) => a.partidaId !== partidaId
  );

  if (restantes.length === 0) {
    return {
      ...venta,
      anulada: true,
      anuladaEn: ahora,
      motivoAnulacion: "reinicio_partida",
    };
  }

  const cantidad = restantes.reduce((acc, a) => acc + a.cantidad, 0);
  const costoTotal = restantes.reduce(
    (acc, a) => acc + a.cantidad * a.costoUnitario,
    0
  );
  const total = cantidad * venta.precioUnitario;

  return {
    ...venta,
    cantidad,
    total,
    costoTotal,
    ganancia: total - costoTotal,
    asignaciones: restantes,
    modificada: true,
    modificadaEn: ahora,
    motivoModificacion: "reinicio_partida",
  };
}

function ordenarVentas(ventas: Venta[]): Venta[] {
  return [...ventas].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export function reiniciarPartidaEnEstado(
  estado: EstadoApp,
  heladoId: string,
  partidaId: string,
  ahora: string
): EstadoApp {
  const helado = estado.helados.find((h) => h.id === heladoId);
  if (!helado) throw new Error("No se encontró el helado.");

  const partida = estado.partidas.find(
    (p) => p.id === partidaId && p.heladoId === heladoId
  );
  if (!partida) throw new Error("No se encontró la partida.");

  let ventasAfectadas = 0;
  const periodosAfectados = new Set<string>();

  const ventas = estado.ventas.map((v) => {
    if (v.anulada) return v;
    if (!v.asignaciones.some((a) => a.partidaId === partidaId)) return v;

    ventasAfectadas += 1;
    if (v.periodoId) periodosAfectados.add(v.periodoId);
    return quitarAsignacionDePartida(v, partidaId, ahora);
  });

  const partidas = normalizarPartidas(
    estado.partidas.map((p) =>
      p.id === partidaId
        ? {
            ...p,
            cantidadVendida: 0,
            cantidadRemanente: p.cantidadInicial,
            fechaAgotada: null,
            fechaActivacion: null,
            fechaReinicio: ahora,
            estado: "en_espera" as const,
          }
        : p
    ),
    heladoId,
    ahora
  );

  const periodosRecalculados = recalcularPeriodos(estado.periodos, ventas);
  const ventasFinales = ordenarVentas(periodosRecalculados.ventas);
  const heladoActualizado = recalcularHelado(
    helado,
    partidas,
    ventasFinales
  );

  const evento = crearEvento(
    "partida_reiniciada",
    `Se reinició una partida de ${helado.nombre} (${partida.cantidadInicial} u.). Se ajustaron ${ventasAfectadas} ventas${
      periodosAfectados.size > 0
        ? ` y ${periodosAfectados.size} período(s) cerrado(s)`
        : ""
    }.`,
    ahora,
    heladoId,
    partidaId
  );

  return {
    ...estado,
    helados: estado.helados.map((h) =>
      h.id === heladoId ? heladoActualizado : h
    ),
    partidas,
    ventas: ventasFinales,
    periodos: periodosRecalculados.periodos,
    eventos: [evento, ...estado.eventos],
  };
}

export function editarVentaEnEstado(
  estado: EstadoApp,
  ventaId: string,
  input: EditarVentaInput,
  ahora: string
): EstadoApp {
  const venta = estado.ventas.find((v) => v.id === ventaId);
  if (!venta) throw new Error("No se encontró la venta.");
  if (venta.anulada) throw new Error("No se puede editar una venta anulada.");
  if (input.cantidad < 1) {
    throw new Error("La cantidad debe ser mayor a cero.");
  }
  if (input.precioUnitario < 0) {
    throw new Error("El precio no puede ser negativo.");
  }
  if (!Number.isFinite(new Date(input.fecha).getTime())) {
    throw new Error("La fecha de la venta no es válida.");
  }

  const helado = estado.helados.find((h) => h.id === venta.heladoId);
  if (!helado) throw new Error("No se encontró el helado de la venta.");

  const actualizadas = new Map<string, Partida>();
  const eventosNuevos: Evento[] = [];
  let asignaciones = venta.asignaciones.map((a) => ({ ...a }));
  const diferencia = input.cantidad - venta.cantidad;

  if (diferencia > 0) {
    const fifo = asignarFIFO(
      estado.partidas.filter((p) => p.heladoId === venta.heladoId),
      diferencia,
      input.fecha
    );

    asignaciones = fusionarAsignaciones(asignaciones, fifo.asignaciones);
    fifo.actualizadas.forEach((p) => actualizadas.set(p.id, p));

    fifo.agotadas.forEach((p) => {
      eventosNuevos.push(
        crearEvento(
          "partida_agotada",
          `Se agotó una partida de ${helado.nombre}.`,
          ahora,
          helado.id,
          p.id
        )
      );
    });

    if (fifo.activada) {
      eventosNuevos.push(
        crearEvento(
          "partida_activada",
          `La nueva partida de ${helado.nombre} ya está en curso.`,
          ahora,
          helado.id,
          fifo.activada.id
        )
      );
    }
  } else if (diferencia < 0) {
    let porDevolver = Math.abs(diferencia);

    for (let i = asignaciones.length - 1; i >= 0 && porDevolver > 0; i--) {
      const asignacion = asignaciones[i];
      const devolver = Math.min(porDevolver, asignacion.cantidad);
      if (devolver <= 0) continue;

      const partida =
        actualizadas.get(asignacion.partidaId) ??
        estado.partidas.find((p) => p.id === asignacion.partidaId);

      if (partida) {
        actualizadas.set(asignacion.partidaId, {
          ...partida,
          cantidadVendida: Math.max(
            0,
            partida.cantidadVendida - devolver
          ),
          cantidadRemanente: partida.cantidadRemanente + devolver,
        });
      }

      asignacion.cantidad -= devolver;
      porDevolver -= devolver;
    }

    asignaciones = asignaciones.filter((a) => a.cantidad > 0);
  }

  const partidas = normalizarPartidas(
    estado.partidas.map((p) => actualizadas.get(p.id) ?? p),
    venta.heladoId,
    ahora
  );

  const costoTotal = asignaciones.reduce(
    (acc, a) => acc + a.cantidad * a.costoUnitario,
    0
  );
  const total = input.cantidad * input.precioUnitario;

  const ventaActualizada: Venta = {
    ...venta,
    cantidad: input.cantidad,
    precioUnitario: input.precioUnitario,
    total,
    costoTotal,
    ganancia: total - costoTotal,
    fecha: input.fecha,
    asignaciones,
    modificada: true,
    modificadaEn: ahora,
    motivoModificacion: "edicion_venta",
  };

  const ventasConCambio = estado.ventas.map((v) =>
    v.id === ventaId ? ventaActualizada : v
  );
  const periodosRecalculados = recalcularPeriodos(
    estado.periodos,
    ventasConCambio
  );
  const ventasFinales = ordenarVentas(periodosRecalculados.ventas);
  const heladoActualizado = recalcularHelado(
    helado,
    partidas,
    ventasFinales
  );

  const evento = crearEvento(
    "venta_modificada",
    `Se modificó una venta de ${helado.nombre}: ${input.cantidad} u. por $${total}.`,
    ahora,
    helado.id
  );

  return {
    ...estado,
    helados: estado.helados.map((h) =>
      h.id === helado.id ? heladoActualizado : h
    ),
    partidas,
    ventas: ventasFinales,
    periodos: periodosRecalculados.periodos,
    eventos: [evento, ...eventosNuevos, ...estado.eventos],
  };
}

export function anularVentaEnEstado(
  estado: EstadoApp,
  ventaId: string,
  ahora: string
): EstadoApp {
  const venta = estado.ventas.find((v) => v.id === ventaId);
  if (!venta) throw new Error("No se encontró la venta.");
  if (venta.anulada) throw new Error("La venta ya está anulada.");

  const helado = estado.helados.find((h) => h.id === venta.heladoId);
  if (!helado) throw new Error("No se encontró el helado de la venta.");

  const actualizadas = new Map<string, Partida>();

  venta.asignaciones.forEach((a) => {
    const partida =
      actualizadas.get(a.partidaId) ??
      estado.partidas.find((p) => p.id === a.partidaId);
    if (!partida) return;

    actualizadas.set(a.partidaId, {
      ...partida,
      cantidadVendida: Math.max(0, partida.cantidadVendida - a.cantidad),
      cantidadRemanente: partida.cantidadRemanente + a.cantidad,
    });
  });

  const partidas = normalizarPartidas(
    estado.partidas.map((p) => actualizadas.get(p.id) ?? p),
    venta.heladoId,
    ahora
  );

  const ventaActualizada: Venta = {
    ...venta,
    anulada: true,
    anuladaEn: ahora,
    motivoAnulacion: "anulacion_manual",
  };

  const ventasConCambio = estado.ventas.map((v) =>
    v.id === ventaId ? ventaActualizada : v
  );
  const periodosRecalculados = recalcularPeriodos(
    estado.periodos,
    ventasConCambio
  );
  const ventasFinales = ordenarVentas(periodosRecalculados.ventas);
  const heladoActualizado = recalcularHelado(
    helado,
    partidas,
    ventasFinales
  );

  const evento = crearEvento(
    "venta_anulada",
    `Se anuló una venta de ${helado.nombre} (${venta.cantidad} u.).`,
    ahora,
    helado.id
  );

  return {
    ...estado,
    helados: estado.helados.map((h) =>
      h.id === helado.id ? heladoActualizado : h
    ),
    partidas,
    ventas: ventasFinales,
    periodos: periodosRecalculados.periodos,
    eventos: [evento, ...estado.eventos],
  };
}

export function editarHeladoEnEstado(
  estado: EstadoApp,
  heladoId: string,
  input: EditarHeladoInput,
  opciones: { recalcularHistorial: boolean },
  ahora: string
): EstadoApp {
  const helado = estado.helados.find((h) => h.id === heladoId);
  if (!helado) throw new Error("No se encontró el helado.");

  const objetivo = obtenerPartidaEnCurso(estado.partidas, heladoId);
  if (!objetivo) {
    throw new Error("El helado no tiene partidas para ajustar.");
  }
  if (input.cantidadPartidaActual < 1) {
    throw new Error("La partida debe tener al menos 1 unidad.");
  }
  if (input.cantidadPartidaActual < objetivo.cantidadVendida) {
    throw new Error(
      `La partida ya vendió ${objetivo.cantidadVendida} unidades; no podés dejarla en ${input.cantidadPartidaActual}.`
    );
  }

  const remanenteObjetivo =
    input.cantidadPartidaActual - objetivo.cantidadVendida;

  const partidasBase = normalizarPartidas(
    estado.partidas.map((p) =>
      p.id === objetivo.id
        ? {
            ...p,
            cantidadInicial: input.cantidadPartidaActual,
            cantidadRemanente: remanenteObjetivo,
            costoTotal: input.cantidadPartidaActual * p.costoUnitario,
            fechaAgotada: remanenteObjetivo > 0 ? null : p.fechaAgotada,
          }
        : p
    ),
    heladoId,
    ahora
  );

  const partidas = partidasBase.map((p) =>
    p.heladoId === heladoId
      ? { ...p, heladoNombre: input.nombre }
      : p
  );

  let ventas = estado.ventas.map((v) =>
    v.heladoId === heladoId
      ? { ...v, heladoNombre: input.nombre }
      : v
  );

  if (opciones.recalcularHistorial) {
    ventas = ventas.map((v) => {
      if (v.heladoId !== heladoId || v.anulada) return v;
      const total = v.cantidad * input.precioVenta;
      return {
        ...v,
        precioUnitario: input.precioVenta,
        total,
        ganancia: total - v.costoTotal,
        modificada: true,
        modificadaEn: ahora,
        motivoModificacion: "cambio_precio_helado" as const,
      };
    });
  }

  const periodosBase = estado.periodos.map((p) =>
    p.alcance === `helado:${heladoId}`
      ? { ...p, nombre: `Cierre de ${input.nombre}` }
      : p
  );
  const periodosRecalculados = recalcularPeriodos(periodosBase, ventas);
  const ventasFinales = ordenarVentas(periodosRecalculados.ventas);

  const heladoActualizado = recalcularHelado(
    {
      ...helado,
      nombre: input.nombre,
      tipoBase: input.tipoBase,
      colores: input.colores,
      icono: input.icono,
      precioCosto: input.precioCosto,
      precioVenta: input.precioVenta,
      umbralAlerta: input.umbralAlerta,
    },
    partidas,
    ventasFinales
  );

  const evento = crearEvento(
    "helado_editado",
    `Se editaron los datos de ${input.nombre}${
      opciones.recalcularHistorial
        ? " y se recalculó el historial de ventas al nuevo precio"
        : ""
    }.`,
    ahora,
    heladoId
  );

  return {
    ...estado,
    helados: estado.helados.map((h) =>
      h.id === heladoId ? heladoActualizado : h
    ),
    partidas,
    ventas: ventasFinales,
    periodos: periodosRecalculados.periodos,
    eventos: [evento, ...estado.eventos],
  };
}
