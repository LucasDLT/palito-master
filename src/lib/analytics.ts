import type { Venta } from "@/types";

export interface Totales {
  ventas: number;
  unidades: number;
  facturacion: number;
  costo: number;
  ganancia: number;
}

/** Las ventas anuladas se conservan, pero no participan de los totales. */
export function esVentaValida(venta: Venta): boolean {
  return !venta.anulada;
}

export function totalesDeVentas(ventas: Venta[]): Totales {
  return ventas.filter(esVentaValida).reduce<Totales>(
    (acc, v) => {
      acc.ventas += 1;
      acc.unidades += v.cantidad;
      acc.facturacion += v.total;
      acc.costo += v.costoTotal;
      acc.ganancia += v.ganancia;
      return acc;
    },
    { ventas: 0, unidades: 0, facturacion: 0, costo: 0, ganancia: 0 }
  );
}

export function totalesPorHelado(ventas: Venta[]): Map<string, Totales> {
  const mapa = new Map<string, Totales>();
  ventas.filter(esVentaValida).forEach((v) => {
    const actual =
      mapa.get(v.heladoId) ??
      ({ ventas: 0, unidades: 0, facturacion: 0, costo: 0, ganancia: 0 } as Totales);
    actual.ventas += 1;
    actual.unidades += v.cantidad;
    actual.facturacion += v.total;
    actual.costo += v.costoTotal;
    actual.ganancia += v.ganancia;
    mapa.set(v.heladoId, actual);
  });
  return mapa;
}

export interface StatsPartida {
  unidades: number;
  ingreso: number;
  costo: number;
}

/** Ingreso/costo atribuido a cada partida según las asignaciones FIFO. */
export function statsPorPartida(ventas: Venta[]): Map<string, StatsPartida> {
  const mapa = new Map<string, StatsPartida>();
  ventas.filter(esVentaValida).forEach((v) => {
    v.asignaciones.forEach((a) => {
      const actual = mapa.get(a.partidaId) ?? {
        unidades: 0,
        ingreso: 0,
        costo: 0,
      };
      actual.unidades += a.cantidad;
      actual.ingreso += a.cantidad * v.precioUnitario;
      actual.costo += a.cantidad * a.costoUnitario;
      mapa.set(a.partidaId, actual);
    });
  });
  return mapa;
}
