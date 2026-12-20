import { getAdminDb } from "./firebase-admin";
import { moneda } from "./format";
import { appBaseUrl } from "./mp";
import { tokenCambioPlan, type DatosTokenCambioPlan } from "./seguridad";
import type {
  AvisoRenovacion,
  CambioPlanPendiente,
  PlanSuscripcionMP,
  Suscripcion,
} from "@/types";

function idAviso(suscripcionId: string, fechaProximoPago: string): string {
  const ciclo = fechaProximoPago.replace(/[:.]/g, "-");
  return `renovacion_${suscripcionId}_${ciclo}`;
}

/**
 * Aviso de renovación 100% interno: se guarda en `notificaciones` y lo lee
 * solo la cuenta madre (o el superadmin, en modo lectura). No hay email.
 */
export async function registrarAvisoRenovacion({
  suscripcion,
  montoFuturo,
  cantidadExtras,
}: {
  suscripcion: Suscripcion;
  montoFuturo: number;
  cantidadExtras: number;
}): Promise<boolean> {
  const ownerId = suscripcion.ownerId;
  if (!ownerId) {
    console.warn("Aviso de renovación omitido: la suscripción no tiene ownerId.");
    return false;
  }

  const cambio: CambioPlanPendiente | null =
    suscripcion.cambioPlan &&
    suscripcion.cambioPlan.estado !== "cancelada" &&
    suscripcion.cambioPlan.estado !== "aplicada"
      ? suscripcion.cambioPlan
      : null;

  const planFuturo = (cambio?.plan ?? suscripcion.plan) as PlanSuscripcionMP;
  const datosBase: Omit<DatosTokenCambioPlan, "accion"> = {
    uid: ownerId,
    suscripcionId: suscripcion.id,
    plan: planFuturo,
    fechaAplicacion: suscripcion.fechaProximoPago,
  };
  const params = new URLSearchParams({
    uid: datosBase.uid,
    suscripcionId: datosBase.suscripcionId,
    plan: datosBase.plan,
    fecha: datosBase.fechaAplicacion,
  });
  const base = appBaseUrl();
  const conToken = (accion: "confirmar" | "cancelar") =>
    `${base}/api/suscripciones/cambiar-plan/${accion}?${params.toString()}&token=${encodeURIComponent(
      tokenCambioPlan({ ...datosBase, accion })
    )}`;

  const detalleCambio = cambio
    ? `Cambio de ${suscripcion.plan} a ${cambio.plan} el ${new Date(
        cambio.fechaAplicacion
      ).toLocaleString("es-AR")}.`
    : `Tu plan ${suscripcion.plan} se renueva automáticamente.`;

  const ahora = new Date().toISOString();
  const aviso: AvisoRenovacion = {
    id: idAviso(suscripcion.id, suscripcion.fechaProximoPago),
    ownerId,
    suscripcionId: suscripcion.id,
    tipo: "renovacion",
    titulo: cambio ? "Cambio de plan por renovar" : "Renovación próxima",
    detalle: `${detalleCambio} Monto: ${moneda(montoFuturo)}.${
      cantidadExtras > 0
        ? ` Incluye ${cantidadExtras} sucursal(es) extra.`
        : ""
    }`,
    montoFuturo,
    cantidadExtras,
    planActual: suscripcion.plan,
    planFuturo,
    fechaAplicacion: cambio?.fechaAplicacion ?? suscripcion.fechaProximoPago,
    fechaProximoPago: suscripcion.fechaProximoPago,
    para: suscripcion.fechaProximoPago,
    cambio: !!cambio,
    cambioEstado: cambio?.estado ?? null,
    leido: false,
    creadoEn: ahora,
    urlConfirmar: cambio?.estado === "pendiente" ? conToken("confirmar") : null,
    urlCancelar: cambio?.estado === "pendiente" ? conToken("cancelar") : null,
  };

  await getAdminDb()
    .collection("notificaciones")
    .doc(aviso.id)
    .set(aviso, { merge: true });

  return true;
}
