"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  collection,
  doc,
  getDocs,
  increment,
  query,
  runTransaction,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "./auth";
import { createDemoData } from "./demo";
import type {
  AsignacionPartida,
  DetallePeriodo,
  EditarHeladoInput,
  EditarVentaInput,
  Evento,
  Helado,
  OpcionesEdicionHelado,
  Partida,
  Periodo,
  ResultadoAgregarPartida,
  ResultadoVenta,
  Venta,
} from "@/types";
import {
  anularVentaEnEstado,
  editarHeladoEnEstado,
  editarVentaEnEstado,
  reiniciarPartidaEnEstado,
} from "./mutations";

const COLECCIONES = {
  helados: "helados",
  partidas: "partidas",
  ventas: "ventas",
  eventos: "eventos",
  periodos: "periodos",
} as const;

export interface EstadoApp {
  helados: Helado[];
  partidas: Partida[];
  ventas: Venta[];
  eventos: Evento[];
  periodos: Periodo[];
}

const ESTADO_VACIO: EstadoApp = {
  helados: [],
  partidas: [],
  ventas: [],
  eventos: [],
  periodos: [],
};

export interface CrearHeladoInput {
  nombre: string;
  tipoBase: "agua" | "crema";
  colores: string[];
  icono: string;
  precioCosto: number;
  precioVenta: number;
  cantidadInicial: number;
  umbralAlerta: number;
}

interface AppStoreContextValue extends EstadoApp {
  loading: boolean;
  mode: "guest" | "cloud";
  sessionDirty: boolean;
  pendingImport: EstadoApp | null;
  crearHelado: (input: CrearHeladoInput) => Promise<void>;
  agregarPartida: (
    heladoId: string,
    cantidad: number,
    costoUnitario: number
  ) => Promise<ResultadoAgregarPartida>;
  vender: (heladoId: string, cantidad: number) => Promise<ResultadoVenta>;
  cerrarPeriodo: (scope: "global" | string) => Promise<Periodo>;
  reiniciarPartida: (heladoId: string, partidaId: string) => Promise<void>;
  actualizarHelado: (
    heladoId: string,
    input: EditarHeladoInput,
    opciones: OpcionesEdicionHelado
  ) => Promise<void>;
  editarVenta: (ventaId: string, input: EditarVentaInput) => Promise<void>;
  anularVenta: (ventaId: string) => Promise<void>;
  prepararImportacion: (estado: EstadoApp) => void;
  importarSesion: () => Promise<void>;
  descartarImportacion: () => void;
  recargar: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

function nuevoId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function ordenarPartidas(partidas: Partida[]): Partida[] {
  return [...partidas].sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso));
}

function limpiarParaFirestore<T extends { id?: string; esDemo?: boolean }>(
  objeto: T,
  ownerId: string
): Record<string, unknown> {
  const limpio: Record<string, unknown> = { ...objeto, ownerId };
  delete limpio.id;
  delete limpio.esDemo;
  Object.keys(limpio).forEach((key) => {
    if (limpio[key] === undefined) delete limpio[key];
  });
  return limpio;
}

interface ResultadoFIFO {
  asignaciones: AsignacionPartida[];
  actualizadas: Map<string, Partida>;
  agotadas: Partida[];
  activada?: Partida;
}

function asignarFIFO(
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
      finales.filter((p) => p.estado === "en_espera" && p.cantidadRemanente > 0)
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

function construirVenta(
  helado: Helado,
  cantidad: number,
  fecha: string,
  asignaciones: AsignacionPartida[]
): Venta {
  const costoTotal = asignaciones.reduce(
    (acc, a) => acc + a.cantidad * a.costoUnitario,
    0
  );
  return {
    id: nuevoId("venta"),
    heladoId: helado.id,
    heladoNombre: helado.nombre,
    cantidad,
    precioUnitario: helado.precioVenta,
    total: cantidad * helado.precioVenta,
    costoTotal,
    ganancia: cantidad * helado.precioVenta - costoTotal,
    fecha,
    asignaciones,
    periodoId: null,
  };
}

function calcularPeriodo(
  ventas: Venta[],
  scope: "global" | string,
  nombre: string,
  fechaCierre: string
): Periodo {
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

  const detalle = [...detalleMap.values()].sort((a, b) => b.unidades - a.unidades);
  const fechaInicio =
    ventas.length > 0
      ? ventas.reduce(
          (min, v) => (v.fecha < min ? v.fecha : min),
          ventas[0].fecha
        )
      : fechaCierre;

  return {
    id: nuevoId("periodo"),
    nombre,
    fechaInicio,
    fechaCierre,
    alcance: scope === "global" ? "global" : `helado:${scope}`,
    unidades: detalle.reduce((acc, d) => acc + d.unidades, 0),
    facturacion: detalle.reduce((acc, d) => acc + d.facturacion, 0),
    costo: ventas.reduce((acc, v) => acc + v.costoTotal, 0),
    ganancia: detalle.reduce((acc, d) => acc + d.ganancia, 0),
    detalle,
  };
}

async function leerEstadoNube(uid: string): Promise<EstadoApp> {
  if (!db) throw new Error("Firestore no está disponible.");
  const [heladosSnap, partidasSnap, ventasSnap, eventosSnap, periodosSnap] =
    await Promise.all([
      getDocs(
        query(collection(db, COLECCIONES.helados), where("ownerId", "==", uid))
      ),
      getDocs(
        query(collection(db, COLECCIONES.partidas), where("ownerId", "==", uid))
      ),
      getDocs(
        query(collection(db, COLECCIONES.ventas), where("ownerId", "==", uid))
      ),
      getDocs(
        query(collection(db, COLECCIONES.eventos), where("ownerId", "==", uid))
      ),
      getDocs(
        query(collection(db, COLECCIONES.periodos), where("ownerId", "==", uid))
      ),
    ]);

  const helados = heladosSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Helado, "id">),
  }));
  const partidas = partidasSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Partida, "id">),
  }));
  const ventas = ventasSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Venta, "id">),
  }));
  const eventos = eventosSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Evento, "id">),
  }));
  const periodos = periodosSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Periodo, "id">),
  }));

  helados.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  ventas.sort((a, b) => b.fecha.localeCompare(a.fecha));
  eventos.sort((a, b) => b.fecha.localeCompare(a.fecha));
  periodos.sort((a, b) => b.fechaCierre.localeCompare(a.fechaCierre));

  return { helados, partidas, ventas, eventos, periodos };
}

/**
 * Guarda en Firestore la diferencia entre dos estados. Se usa un batch por
 * bloques para no superar el límite de operaciones por commit.
 */
async function guardarCambiosNube(
  uid: string,
  base: EstadoApp,
  nuevo: EstadoApp
): Promise<void> {
  if (!db) throw new Error("Firestore no está disponible.");
  let batch = writeBatch(db);
  let operaciones = 0;

  const commitSiHaceFalta = async () => {
    if (operaciones >= 400) {
      await batch.commit();
      batch = writeBatch(db!);
      operaciones = 0;
    }
  };

  const firma = (documento: { id: string; esDemo?: boolean }) =>
    JSON.stringify(limpiarParaFirestore(documento, uid));

  const sincronizar = async <T extends { id: string; esDemo?: boolean }>(
    coleccion: string,
    antes: T[],
    despues: T[]
  ) => {
    const antesMap = new Map(antes.map((d) => [d.id, d]));
    const despuesMap = new Map(despues.map((d) => [d.id, d]));

    for (const documento of despues) {
      const previo = antesMap.get(documento.id);
      if (!previo || firma(previo) !== firma(documento)) {
        batch.set(
          doc(db!, coleccion, documento.id),
          limpiarParaFirestore(documento, uid)
        );
        operaciones += 1;
        await commitSiHaceFalta();
      }
    }

    for (const documento of antes) {
      if (!despuesMap.has(documento.id)) {
        batch.delete(doc(db!, coleccion, documento.id));
        operaciones += 1;
        await commitSiHaceFalta();
      }
    }
  };

  await sincronizar(COLECCIONES.helados, base.helados, nuevo.helados);
  await sincronizar(COLECCIONES.partidas, base.partidas, nuevo.partidas);
  await sincronizar(COLECCIONES.ventas, base.ventas, nuevo.ventas);
  await sincronizar(COLECCIONES.eventos, base.eventos, nuevo.eventos);
  await sincronizar(COLECCIONES.periodos, base.periodos, nuevo.periodos);

  if (operaciones > 0) {
    await batch.commit();
  }
}

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, isVerified } = useAuth();

  const [estado, setEstado] = useState<EstadoApp>(ESTADO_VACIO);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"guest" | "cloud">("guest");
  const [sessionDirty, setSessionDirty] = useState(false);
  const [pendingImport, setPendingImport] = useState<EstadoApp | null>(null);

  const estadoRef = useRef(estado);
  const modeRef = useRef<"guest" | "cloud">("guest");
  const guestLoadedRef = useRef(false);
  const dirtyRef = useRef(false);

  useEffect(() => {
    estadoRef.current = estado;
  }, [estado]);

  const marcarDirty = useCallback(() => {
    if (modeRef.current === "guest") {
      dirtyRef.current = true;
      setSessionDirty(true);
    }
  }, []);

  const cargarNube = useCallback(
    async (uid: string, silencioso = false) => {
      if (!db) return;
      if (!silencioso) {
        await Promise.resolve();
        setLoading(true);
      }

      const snapshotGuest =
        dirtyRef.current && estadoRef.current.helados.length > 0
          ? estadoRef.current
          : null;

      const cargado = await leerEstadoNube(uid);

      if (snapshotGuest) {
        setPendingImport(snapshotGuest);
      }

      modeRef.current = "cloud";
      guestLoadedRef.current = false;
      setMode("cloud");
      setEstado(cargado);
      setLoading(false);
    },
    []
  );

  const cargarInvitado = useCallback(async () => {
    await Promise.resolve();
    if (!guestLoadedRef.current) {
      const demo = createDemoData();
      guestLoadedRef.current = true;
      dirtyRef.current = false;
      setSessionDirty(false);
      setEstado({ ...demo, periodos: [] });
    }
    modeRef.current = "guest";
    setMode("guest");
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authLoading) return;

    let cancelado = false;
    const id = setTimeout(() => {
      if (cancelado) return;
      if (user && isVerified && db) {
        void cargarNube(user.uid);
      } else {
        void cargarInvitado();
      }
    }, 0);

    return () => {
      cancelado = true;
      clearTimeout(id);
    };
  }, [authLoading, user, isVerified, cargarNube, cargarInvitado]);

  const obtenerContextoNube = useCallback(() => {
    if (!db || !user || !isVerified) {
      throw new Error(
        "Iniciá sesión y verificá tu email para guardar los datos."
      );
    }
    return { uid: user.uid };
  }, [user, isVerified]);

  const crearHelado = useCallback(
    async (input: CrearHeladoInput) => {
      const ahora = new Date().toISOString();
      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        const heladoId = nuevoId("helado");
        const partidaId = nuevoId("partida");
        const eventoId = nuevoId("evento");

        const helado: Helado = {
          id: heladoId,
          ownerId: uid,
          nombre: input.nombre,
          tipoBase: input.tipoBase,
          colores: input.colores,
          icono: input.icono,
          precioCosto: input.precioCosto,
          precioVenta: input.precioVenta,
          stockActual: input.cantidadInicial,
          umbralAlerta: input.umbralAlerta,
          ventasTotales: 0,
          creadoEn: ahora,
        };

        const partida: Partida = {
          id: partidaId,
          ownerId: uid,
          heladoId,
          heladoNombre: input.nombre,
          fechaIngreso: ahora,
          fechaActivacion: ahora,
          fechaAgotada: null,
          cantidadInicial: input.cantidadInicial,
          cantidadVendida: 0,
          cantidadRemanente: input.cantidadInicial,
          costoUnitario: input.precioCosto,
          costoTotal: input.cantidadInicial * input.precioCosto,
          estado: "en_venta",
        };

        const evento: Evento = {
          id: eventoId,
          ownerId: uid,
          tipo: "partida_agregada",
          mensaje: `Se creó ${input.nombre} con una partida inicial de ${input.cantidadInicial} u.`,
          heladoId,
          partidaId,
          fecha: ahora,
        };

        const batch = writeBatch(db!);
        batch.set(
          doc(db, COLECCIONES.helados, heladoId),
          limpiarParaFirestore(helado, uid)
        );
        batch.set(
          doc(db, COLECCIONES.partidas, partidaId),
          limpiarParaFirestore(partida, uid)
        );
        batch.set(
          doc(db, COLECCIONES.eventos, eventoId),
          limpiarParaFirestore(evento, uid)
        );
        await batch.commit();
        await cargarNube(uid, true);
        return;
      }

      const helado: Helado = {
        id: nuevoId("helado"),
        nombre: input.nombre,
        tipoBase: input.tipoBase,
        colores: input.colores,
        icono: input.icono,
        precioCosto: input.precioCosto,
        precioVenta: input.precioVenta,
        stockActual: input.cantidadInicial,
        umbralAlerta: input.umbralAlerta,
        ventasTotales: 0,
        creadoEn: ahora,
        esDemo: false,
      };

      const partida: Partida = {
        id: nuevoId("partida"),
        heladoId: helado.id,
        heladoNombre: helado.nombre,
        fechaIngreso: ahora,
        fechaActivacion: ahora,
        fechaAgotada: null,
        cantidadInicial: input.cantidadInicial,
        cantidadVendida: 0,
        cantidadRemanente: input.cantidadInicial,
        costoUnitario: input.precioCosto,
        costoTotal: input.cantidadInicial * input.precioCosto,
        estado: "en_venta",
        esDemo: false,
      };

      const evento: Evento = {
        id: nuevoId("evento"),
        tipo: "partida_agregada",
        mensaje: `Se creó ${helado.nombre} con una partida inicial de ${input.cantidadInicial} u.`,
        heladoId: helado.id,
        partidaId: partida.id,
        fecha: ahora,
        esDemo: false,
      };

      setEstado((prev) => ({
        ...prev,
        helados: [helado, ...prev.helados],
        partidas: [...prev.partidas, partida],
        eventos: [evento, ...prev.eventos],
      }));
      marcarDirty();
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const agregarPartida = useCallback(
    async (
      heladoId: string,
      cantidad: number,
      costoUnitario: number
    ): Promise<ResultadoAgregarPartida> => {
      if (cantidad < 1) throw new Error("La cantidad debe ser mayor a cero.");
      const helado = estadoRef.current.helados.find((h) => h.id === heladoId);
      if (!helado) throw new Error("No se encontró el helado.");

      const partidasHelado = estadoRef.current.partidas.filter(
        (p) => p.heladoId === heladoId
      );
      const remanenteAnterior = partidasHelado.reduce(
        (acc, p) => acc + (p.estado !== "agotada" ? p.cantidadRemanente : 0),
        0
      );
      const ahora = new Date().toISOString();
      const enEspera = remanenteAnterior > 0;

      const partida: Partida = {
        id: nuevoId("partida"),
        heladoId,
        heladoNombre: helado.nombre,
        fechaIngreso: ahora,
        fechaActivacion: enEspera ? null : ahora,
        fechaAgotada: null,
        cantidadInicial: cantidad,
        cantidadVendida: 0,
        cantidadRemanente: cantidad,
        costoUnitario,
        costoTotal: cantidad * costoUnitario,
        estado: enEspera ? "en_espera" : "en_venta",
      };

      const evento: Evento = {
        id: nuevoId("evento"),
        tipo: "partida_agregada",
        mensaje: `Se agregó una partida de ${cantidad} u. de ${helado.nombre}${
          enEspera
            ? `. Quedan ${remanenteAnterior} u. de la partida anterior que se venderán primero.`
            : "."
        }`,
        heladoId,
        partidaId: partida.id,
        fecha: ahora,
      };

      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        partida.ownerId = uid;
        evento.ownerId = uid;
        const batch = writeBatch(db!);
        batch.set(
          doc(db, COLECCIONES.partidas, partida.id),
          limpiarParaFirestore(partida, uid)
        );
        batch.update(doc(db, COLECCIONES.helados, heladoId), {
          stockActual: increment(cantidad),
          precioCosto: costoUnitario,
        });
        batch.set(
          doc(db!, COLECCIONES.eventos, evento.id),
          limpiarParaFirestore(evento, uid)
        );
        await batch.commit();
        await cargarNube(uid, true);
        return { partida, remanenteAnterior };
      }

      partida.esDemo = false;
      evento.esDemo = false;
      setEstado((prev) => ({
        ...prev,
        helados: prev.helados.map((h) =>
          h.id === heladoId
            ? {
                ...h,
                stockActual: h.stockActual + cantidad,
                precioCosto: costoUnitario,
              }
            : h
        ),
        partidas: [...prev.partidas, partida],
        eventos: [evento, ...prev.eventos],
      }));
      marcarDirty();
      return { partida, remanenteAnterior };
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const vender = useCallback(
    async (heladoId: string, cantidad: number): Promise<ResultadoVenta> => {
      if (cantidad < 1) throw new Error("La cantidad debe ser mayor a cero.");
      const helado = estadoRef.current.helados.find((h) => h.id === heladoId);
      if (!helado) throw new Error("No se encontró el helado.");
      if (cantidad > helado.stockActual) {
        throw new Error(
          `Solo hay ${helado.stockActual} unidades disponibles de ${helado.nombre}.`
        );
      }

      const partidasHelado = estadoRef.current.partidas.filter(
        (p) => p.heladoId === heladoId
      );
      const ahora = new Date().toISOString();
      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        const ventaId = nuevoId("venta");
        const heladoRef = doc(db, COLECCIONES.helados, heladoId);
        const ventaRef = doc(db, COLECCIONES.ventas, ventaId);
        const ordenadas = ordenarPartidas(partidasHelado);

        const resultado = await runTransaction(db, async (tx) => {
          const heladoSnap = await tx.get(heladoRef);
          if (!heladoSnap.exists()) throw new Error("El helado ya no existe.");
          const heladoActual: Helado = {
            id: heladoSnap.id,
            ...(heladoSnap.data() as Omit<Helado, "id">),
          };

          if (cantidad > heladoActual.stockActual) {
            throw new Error(
              `Solo hay ${heladoActual.stockActual} unidades disponibles de ${heladoActual.nombre}.`
            );
          }

          const partidasActuales: Partida[] = [];
          for (const p of ordenadas) {
            const snap = await tx.get(doc(db!, COLECCIONES.partidas, p.id));
            if (snap.exists()) {
              partidasActuales.push({
                id: snap.id,
                ...(snap.data() as Omit<Partida, "id">),
              });
            }
          }

          const fifo = asignarFIFO(partidasActuales, cantidad, ahora);
          const venta: Venta = {
            ...construirVenta(heladoActual, cantidad, ahora, fifo.asignaciones),
            id: ventaId,
            ownerId: uid,
          };

          fifo.actualizadas.forEach((p) => {
            tx.update(doc(db!, COLECCIONES.partidas, p.id), {
              cantidadVendida: p.cantidadVendida,
              cantidadRemanente: p.cantidadRemanente,
              estado: p.estado,
              fechaActivacion: p.fechaActivacion ?? null,
              fechaAgotada: p.fechaAgotada ?? null,
            });
          });

          tx.set(ventaRef, limpiarParaFirestore(venta, uid));

          tx.update(heladoRef, {
            stockActual: heladoActual.stockActual - cantidad,
            ventasTotales: (heladoActual.ventasTotales ?? 0) + cantidad,
          });

          fifo.agotadas.forEach((p) => {
            const evento: Evento = {
              id: nuevoId("evento"),
              ownerId: uid,
              tipo: "partida_agotada",
              mensaje: `Se agotó una partida de ${heladoActual.nombre}.`,
              heladoId,
              partidaId: p.id,
              fecha: ahora,
            };
            tx.set(
              doc(db!, COLECCIONES.eventos, evento.id),
              limpiarParaFirestore(evento, uid)
            );
          });

          if (fifo.activada) {
            const evento: Evento = {
              id: nuevoId("evento"),
              ownerId: uid,
              tipo: "partida_activada",
              mensaje: `La nueva partida de ${heladoActual.nombre} ya está en curso.`,
              heladoId,
              partidaId: fifo.activada.id,
              fecha: ahora,
            };
            tx.set(
              doc(db!, COLECCIONES.eventos, evento.id),
              limpiarParaFirestore(evento, uid)
            );
          }

          return {
            venta,
            partidaAgotada: fifo.agotadas[fifo.agotadas.length - 1],
            partidaActivada: fifo.activada,
          };
        });

        await cargarNube(uid, true);
        return resultado;
      }

      const fifo = asignarFIFO(partidasHelado, cantidad, ahora);
      const venta = construirVenta(helado, cantidad, ahora, fifo.asignaciones);
      venta.esDemo = false;

      const eventosNuevos: Evento[] = [];
      fifo.agotadas.forEach((p) => {
        eventosNuevos.push({
          id: nuevoId("evento"),
          tipo: "partida_agotada",
          mensaje: `Se agotó una partida de ${helado.nombre}.`,
          heladoId,
          partidaId: p.id,
          fecha: ahora,
          esDemo: false,
        });
      });
      if (fifo.activada) {
        eventosNuevos.push({
          id: nuevoId("evento"),
          tipo: "partida_activada",
          mensaje: `La nueva partida de ${helado.nombre} ya está en curso.`,
          heladoId,
          partidaId: fifo.activada.id,
          fecha: ahora,
          esDemo: false,
        });
      }

      setEstado((prev) => ({
        ...prev,
        helados: prev.helados.map((h) =>
          h.id === heladoId
            ? {
                ...h,
                stockActual: h.stockActual - cantidad,
                ventasTotales: h.ventasTotales + cantidad,
              }
            : h
        ),
        partidas: prev.partidas.map((p) => fifo.actualizadas.get(p.id) ?? p),
        ventas: [venta, ...prev.ventas],
        eventos: [...eventosNuevos, ...prev.eventos],
      }));
      marcarDirty();

      return {
        venta,
        partidaAgotada: fifo.agotadas[fifo.agotadas.length - 1],
        partidaActivada: fifo.activada,
      };
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const cerrarPeriodo = useCallback(
    async (scope: "global" | string): Promise<Periodo> => {
      const ahora = new Date().toISOString();
      const ventasActuales = estadoRef.current.ventas.filter(
        (v) =>
          !v.periodoId &&
          !v.anulada &&
          (scope === "global" || v.heladoId === scope)
      );

      if (ventasActuales.length === 0) {
        throw new Error("No hay ventas para archivar en este período.");
      }

      const heladoNombre =
        scope === "global"
          ? ""
          : estadoRef.current.helados.find((h) => h.id === scope)?.nombre ?? "";
      const periodo = calcularPeriodo(
        ventasActuales,
        scope,
        scope === "global"
          ? `Cierre general ${new Date(ahora).toLocaleDateString("es-AR")}`
          : `Cierre de ${heladoNombre}`,
        ahora
      );

      const evento: Evento = {
        id: nuevoId("evento"),
        tipo: "periodo_cerrado",
        mensaje: `Se cerró el período "${periodo.nombre}": ${periodo.unidades} u., $${periodo.facturacion} facturados.`,
        fecha: ahora,
      };

      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        periodo.ownerId = uid;
        evento.ownerId = uid;

        let batch = writeBatch(db!);
        let operaciones = 0;

        const commitSiHaceFalta = async () => {
          if (operaciones >= 400) {
            await batch.commit();
            batch = writeBatch(db!);
            operaciones = 0;
          }
        };

        batch.set(
          doc(db, COLECCIONES.periodos, periodo.id),
          limpiarParaFirestore(periodo, uid)
        );
        operaciones += 1;

        for (const venta of ventasActuales) {
          batch.update(doc(db, COLECCIONES.ventas, venta.id), {
            periodoId: periodo.id,
          });
          operaciones += 1;
          await commitSiHaceFalta();
        }

        const heladosAResetear =
          scope === "global"
            ? estadoRef.current.helados
            : estadoRef.current.helados.filter((h) => h.id === scope);

        for (const helado of heladosAResetear) {
          batch.update(doc(db, COLECCIONES.helados, helado.id), {
            ventasTotales: 0,
          });
          operaciones += 1;
          await commitSiHaceFalta();
        }

        batch.set(
          doc(db!, COLECCIONES.eventos, evento.id),
          limpiarParaFirestore(evento, uid)
        );
        await batch.commit();
        await cargarNube(uid, true);
        return periodo;
      }

      periodo.esDemo = false;
      evento.esDemo = false;
      const idsVentas = new Set(ventasActuales.map((v) => v.id));

      setEstado((prev) => ({
        ...prev,
        ventas: prev.ventas.map((v) =>
          idsVentas.has(v.id) ? { ...v, periodoId: periodo.id } : v
        ),
        helados: prev.helados.map((h) =>
          scope === "global" || h.id === scope ? { ...h, ventasTotales: 0 } : h
        ),
        periodos: [periodo, ...prev.periodos],
        eventos: [evento, ...prev.eventos],
      }));
      marcarDirty();
      return periodo;
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const reiniciarPartida = useCallback(
    async (heladoId: string, partidaId: string) => {
      const ahora = new Date().toISOString();
      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        const base = await leerEstadoNube(uid);
        const nuevo = reiniciarPartidaEnEstado(
          base,
          heladoId,
          partidaId,
          ahora
        );
        await guardarCambiosNube(uid, base, nuevo);
        await cargarNube(uid, true);
        return;
      }

      const nuevo = reiniciarPartidaEnEstado(
        estadoRef.current,
        heladoId,
        partidaId,
        ahora
      );
      setEstado(nuevo);
      marcarDirty();
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const actualizarHelado = useCallback(
    async (
      heladoId: string,
      input: EditarHeladoInput,
      opciones: OpcionesEdicionHelado
    ) => {
      const ahora = new Date().toISOString();
      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        const base = await leerEstadoNube(uid);
        const nuevo = editarHeladoEnEstado(
          base,
          heladoId,
          input,
          opciones,
          ahora
        );
        await guardarCambiosNube(uid, base, nuevo);
        await cargarNube(uid, true);
        return;
      }

      const nuevo = editarHeladoEnEstado(
        estadoRef.current,
        heladoId,
        input,
        opciones,
        ahora
      );
      setEstado(nuevo);
      marcarDirty();
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const editarVenta = useCallback(
    async (ventaId: string, input: EditarVentaInput) => {
      const ahora = new Date().toISOString();
      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        const base = await leerEstadoNube(uid);
        const nuevo = editarVentaEnEstado(base, ventaId, input, ahora);
        await guardarCambiosNube(uid, base, nuevo);
        await cargarNube(uid, true);
        return;
      }

      const nuevo = editarVentaEnEstado(
        estadoRef.current,
        ventaId,
        input,
        ahora
      );
      setEstado(nuevo);
      marcarDirty();
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const anularVenta = useCallback(
    async (ventaId: string) => {
      const ahora = new Date().toISOString();
      const esCloud = modeRef.current === "cloud" && isVerified;

      if (esCloud && db && user) {
        const { uid } = obtenerContextoNube();
        const base = await leerEstadoNube(uid);
        const nuevo = anularVentaEnEstado(base, ventaId, ahora);
        await guardarCambiosNube(uid, base, nuevo);
        await cargarNube(uid, true);
        return;
      }

      const nuevo = anularVentaEnEstado(estadoRef.current, ventaId, ahora);
      setEstado(nuevo);
      marcarDirty();
    },
    [cargarNube, marcarDirty, obtenerContextoNube, user, isVerified]
  );

  const prepararImportacion = useCallback((nuevo: EstadoApp) => {
    setPendingImport(nuevo);
  }, []);

  const importarSesion = useCallback(async () => {
    if (!pendingImport) return;
    const { uid } = obtenerContextoNube();

    let batch = writeBatch(db!);
    let operaciones = 0;

    const commitSiHaceFalta = async () => {
      if (operaciones >= 400) {
        await batch.commit();
        batch = writeBatch(db!);
        operaciones = 0;
      }
    };

    const agregar = async (
      coleccion: string,
      documentos: Array<{ id: string }>
    ) => {
      for (const documento of documentos) {
        batch.set(
          doc(db!, coleccion, documento.id),
          limpiarParaFirestore(documento, uid)
        );
        operaciones += 1;
        await commitSiHaceFalta();
      }
    };

    await agregar(COLECCIONES.helados, pendingImport.helados);
    await agregar(COLECCIONES.partidas, pendingImport.partidas);
    await agregar(COLECCIONES.ventas, pendingImport.ventas);
    await agregar(COLECCIONES.eventos, pendingImport.eventos);
    await agregar(COLECCIONES.periodos, pendingImport.periodos);

    await batch.commit();

    dirtyRef.current = false;
    setSessionDirty(false);
    setPendingImport(null);
    await cargarNube(uid, true);
  }, [cargarNube, obtenerContextoNube, pendingImport]);

  const descartarImportacion = useCallback(() => {
    dirtyRef.current = false;
    setSessionDirty(false);
    setPendingImport(null);
  }, []);

  const recargar = useCallback(async () => {
    if (modeRef.current === "cloud" && user) {
      await cargarNube(user.uid, true);
    }
  }, [cargarNube, user]);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      ...estado,
      loading,
      mode,
      sessionDirty,
      pendingImport,
      crearHelado,
      agregarPartida,
      vender,
      cerrarPeriodo,
      reiniciarPartida,
      actualizarHelado,
      editarVenta,
      anularVenta,
      prepararImportacion,
      importarSesion,
      descartarImportacion,
      recargar,
    }),
    [
      estado,
      loading,
      mode,
      sessionDirty,
      pendingImport,
      crearHelado,
      agregarPartida,
      vender,
      cerrarPeriodo,
      reiniciarPartida,
      actualizarHelado,
      editarVenta,
      anularVenta,
      prepararImportacion,
      importarSesion,
      descartarImportacion,
      recargar,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error("useAppStore debe usarse dentro de AppStoreProvider");
  return ctx;
}
