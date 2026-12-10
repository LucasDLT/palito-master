"use client";

import type { Helado } from "@/types";

/** Filtra los helados cuyo stockActual es menor o igual al umbralAlerta. */
export function obtenerHeladosStockBajo(helados: Helado[]): Helado[] {
  return helados.filter((h) => h.stockActual <= h.umbralAlerta);
}

/** Indica si hay al menos un helado con stock bajo. */
export function hayStockBajo(helados: Helado[]): boolean {
  return helados.some((h) => h.stockActual <= h.umbralAlerta);
}

/** Cuenta cuántos helados están en stock bajo. */
export function contarStockBajo(helados: Helado[]): number {
  return helados.filter((h) => h.stockActual <= h.umbralAlerta).length;
}

/** Genera un mensaje resumido de alerta de stock. */
export function mensajeAlertaStock(cantidad: number): string {
  if (cantidad === 0) return "Todo tu stock está dentro de los niveles normales.";
  if (cantidad === 1) return "Tenés 1 helado con stock bajo o agotado.";
  return `Tenés ${cantidad} helados con stock bajo o agotado.`;
}