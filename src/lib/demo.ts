import type {
  AsignacionPartida,
  Evento,
  Helado,
  Partida,
  Venta,
} from "@/types";

export interface DemoData {
  helados: Helado[];
  partidas: Partida[];
  ventas: Venta[];
  eventos: Evento[];
}

const DIA = 24 * 60 * 60 * 1000;

const PRODUCTOS_DEMO = [
  {
    key: "manzana",
    nombre: "Agua Manzana Verde",
    tipoBase: "agua" as const,
    colores: ["#22c55e", "#86efac"],
    icono: "🍏",
    costo: 350,
    venta: 900,
    umbral: 15,
    lote1: 40,
    lote2: 80,
    ventasObjetivo: 54,
  },
  {
    key: "frutilla",
    nombre: "Crema Frutilla y Nata",
    tipoBase: "crema" as const,
    colores: ["#f43f5e", "#fecdd3"],
    icono: "🍓",
    costo: 500,
    venta: 1300,
    umbral: 10,
    lote1: 60,
    lote2: 100,
    ventasObjetivo: 78,
  },
  {
    key: "tricolor",
    nombre: "Tricolor Arcoíris",
    tipoBase: "agua" as const,
    colores: ["#06b6d4", "#eab308", "#ef4444"],
    icono: "🍭",
    costo: 400,
    venta: 1100,
    umbral: 15,
    lote1: 30,
    lote2: 90,
    ventasObjetivo: 47,
  },
  {
    key: "limon",
    nombre: "Agua Limón Fresco",
    tipoBase: "agua" as const,
    colores: ["#facc15", "#fef08a"],
    icono: "🍋",
    costo: 320,
    venta: 850,
    umbral: 12,
    lote1: 50,
    lote2: 0,
    ventasObjetivo: 22,
  },
];

/** PRNG determinista para que el demo sea estable. */
function mulberry32(seed: number) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function inicioDelDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

function fechaVenta(now: Date, random: () => number, index: number): Date {
  // Mezcla ventas de hoy, de la semana y del mes.
  const r = random();
  let diasAtras: number;
  if (index < 4) {
    diasAtras = index % 3 === 0 ? 0 : Math.floor(random() * 6);
  } else if (r < 0.55) {
    diasAtras = Math.floor(random() * 7);
  } else {
    diasAtras = Math.floor(random() * 27);
  }

  const base = new Date(inicioDelDia(now).getTime() - diasAtras * DIA);
  base.setHours(10 + Math.floor(random() * 10), Math.floor(random() * 60), 0, 0);
  return base;
}

export function createDemoData(): DemoData {
  const now = new Date();
  const helados: Helado[] = [];
  const partidas: Partida[] = [];
  const ventas: Venta[] = [];
  const eventos: Evento[] = [];

  PRODUCTOS_DEMO.forEach((producto, productoIndex) => {
    const random = mulberry32(1000 + productoIndex * 97);
    const heladoId = `demo-${producto.key}`;
    const fechaLote1 = new Date(now.getTime() - 44 * DIA).toISOString();
    const fechaLote2 = new Date(now.getTime() - 30 * DIA).toISOString();

    // Partidas del producto.
    const lotes = [
      {
        id: `${heladoId}-p1`,
        cantidad: producto.lote1,
        costo: producto.costo,
        fechaIngreso: fechaLote1,
        numero: 1,
      },
      ...(producto.lote2 > 0
        ? [
            {
              id: `${heladoId}-p2`,
              cantidad: producto.lote2,
              costo: Math.round(producto.costo * 1.08),
              fechaIngreso: fechaLote2,
              numero: 2,
            },
          ]
        : []),
    ];

    const partidasProducto: Partida[] = lotes.map((lote) => ({
      id: lote.id,
      heladoId,
      heladoNombre: producto.nombre,
      fechaIngreso: lote.fechaIngreso,
      fechaActivacion: lote.numero === 1 ? lote.fechaIngreso : null,
      fechaAgotada: null,
      cantidadInicial: lote.cantidad,
      cantidadVendida: 0,
      cantidadRemanente: lote.cantidad,
      costoUnitario: lote.costo,
      costoTotal: lote.cantidad * lote.costo,
      estado: lote.numero === 1 ? "en_venta" : "en_espera",
      esDemo: true,
    }));

    // Generar cantidades de venta que sumen el objetivo.
    const cantidades: number[] = [];
    let acumulado = 0;
    while (acumulado < producto.ventasObjetivo) {
      const restante = producto.ventasObjetivo - acumulado;
      const cantidad = Math.min(1 + Math.floor(random() * 4), restante);
      cantidades.push(cantidad);
      acumulado += cantidad;
    }

    const fechas = cantidades
      .map((_, index) => fechaVenta(now, random, index))
      .sort((a, b) => a.getTime() - b.getTime());

    let loteIndex = 0;
    const ultimaVentaPorLote = new Map<string, string>();

    cantidades.forEach((cantidad, index) => {
      const fecha = fechas[index] ?? now;
      const asignaciones: AsignacionPartida[] = [];
      let pendiente = cantidad;

      while (pendiente > 0 && loteIndex < partidasProducto.length) {
        const lote = partidasProducto[loteIndex];
        if (lote.cantidadRemanente <= 0) {
          loteIndex += 1;
          continue;
        }

        const tomar = Math.min(pendiente, lote.cantidadRemanente);
        asignaciones.push({
          partidaId: lote.id,
          cantidad: tomar,
          costoUnitario: lote.costoUnitario,
        });
        lote.cantidadVendida += tomar;
        lote.cantidadRemanente -= tomar;
        pendiente -= tomar;
        ultimaVentaPorLote.set(lote.id, fecha.toISOString());

        if (lote.cantidadRemanente === 0) {
          loteIndex += 1;
        }
      }

      const costoTotal = asignaciones.reduce(
        (acc, a) => acc + a.cantidad * a.costoUnitario,
        0
      );

      ventas.push({
        id: `${heladoId}-v${index + 1}`,
        heladoId,
        heladoNombre: producto.nombre,
        cantidad,
        precioUnitario: producto.venta,
        total: cantidad * producto.venta,
        costoTotal,
        ganancia: cantidad * producto.venta - costoTotal,
        fecha: fecha.toISOString(),
        asignaciones,
        periodoId: null,
        esDemo: true,
      });
    });

    // Estados finales y fechas de activación / agotado.
    let primeraActiva = true;
    partidasProducto.forEach((lote, index) => {
      const ultimaVenta = ultimaVentaPorLote.get(lote.id) ?? null;

      if (lote.cantidadRemanente === 0) {
        lote.estado = "agotada";
        lote.fechaAgotada = ultimaVenta ?? lote.fechaIngreso;
        eventos.push({
          id: `${lote.id}-agotada`,
          tipo: "partida_agotada",
          mensaje: `Se agotó la partida #${index + 1} de ${producto.nombre}.`,
          heladoId,
          partidaId: lote.id,
          fecha: lote.fechaAgotada,
          esDemo: true,
        });
      } else if (primeraActiva) {
        lote.estado = "en_venta";
        lote.fechaActivacion = lote.fechaActivacion ?? lote.fechaIngreso;
        primeraActiva = false;

        if (index > 0) {
          eventos.push({
            id: `${lote.id}-activada`,
            tipo: "partida_activada",
            mensaje: `La partida #${index + 1} de ${producto.nombre} entró en curso.`,
            heladoId,
            partidaId: lote.id,
            fecha: ultimaVenta ?? lote.fechaIngreso,
            esDemo: true,
          });
        }
      } else {
        lote.estado = "en_espera";
      }

      eventos.push({
        id: `${lote.id}-agregada`,
        tipo: "partida_agregada",
        mensaje: `Se agregó la partida #${index + 1} de ${producto.nombre} (${lote.cantidadInicial} u.).`,
        heladoId,
        partidaId: lote.id,
        fecha: lote.fechaIngreso,
        esDemo: true,
      });
    });

    const stockActual = partidasProducto.reduce(
      (acc, p) => acc + p.cantidadRemanente,
      0
    );
    const ventasTotales = partidasProducto.reduce(
      (acc, p) => acc + p.cantidadVendida,
      0
    );
    const ultimoCosto =
      partidasProducto[partidasProducto.length - 1]?.costoUnitario ??
      producto.costo;

    helados.push({
      id: heladoId,
      nombre: producto.nombre,
      tipoBase: producto.tipoBase,
      colores: producto.colores,
      icono: producto.icono,
      precioCosto: ultimoCosto,
      precioVenta: producto.venta,
      stockActual,
      umbralAlerta: producto.umbral,
      ventasTotales,
      creadoEn: fechaLote1,
      esDemo: true,
    });

    partidas.push(...partidasProducto);
  });

  ventas.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  eventos.sort((a, b) => (a.fecha < b.fecha ? 1 : -1));

  return { helados, partidas, ventas, eventos };
}
