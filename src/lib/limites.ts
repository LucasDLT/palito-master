import type { PlanSuscripcionMP, Suscripcion } from "@/types";
import { estaVencida } from "./suscripciones";

/** Sucursales incluidas en cada plan. */
export const LIMITE_POR_PLAN: Record<PlanSuscripcionMP, number> = {
  mensual: 1,
  trimestral: 3,
  anual: 5,
};

/** Las cuentas whitelist no se rompen: se equiparan al plan anual. */
export const LIMITE_PREMIUM_GRATIS = 5;

/** Precio mensual de una sucursal extra (primer cobro proporcional). */
export const PRECIO_SUCURSAL_EXTRA = 2490;

export function limiteIncluido(
  suscripcion: Suscripcion | null | undefined
): number {
  if (!suscripcion) return 0;
  if (suscripcion.esPremiumGratis) return LIMITE_PREMIUM_GRATIS;
  return LIMITE_POR_PLAN[suscripcion.plan] ?? 0;
}

/** Suscripción vigente (activa o en prueba) dentro de una lista. */
export function suscripcionVigente(lista: Suscripcion[]): Suscripcion | null {
  return (
    lista.find((s) => s.estado === "activa" && !estaVencida(s)) ??
    lista.find(
      (s) =>
        s.estado === "pendiente" &&
        s.enPeriodoPrueba === true &&
        !estaVencida(s)
    ) ??
    null
  );
}
