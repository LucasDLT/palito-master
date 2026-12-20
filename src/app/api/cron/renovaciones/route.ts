import crypto from "crypto";
import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import {
  getMp,
  appBaseUrl,
  MESES_POR_PLAN,
  PRECIOS_PLANES,
} from "@/lib/mp";
import { registrarAvisoRenovacion } from "@/lib/avisos-renovacion";
import { estaVencida } from "@/lib/suscripciones";
import { LIMITE_POR_PLAN, PRECIO_SUCURSAL_EXTRA } from "@/lib/limites";
import {
  cancelarAddon,
  sincronizarAccesosHijos,
  sincronizarAccesosPorSucursal,
} from "@/lib/acceso-sucursales";
import type {
  Addon,
  CambioProgramado,
  PlanSuscripcionMP,
  Suscripcion,
} from "@/types";

function autorizado(req: Request): boolean {
  const secreto = process.env.CRON_SECRET;
  if (!secreto) return false;
  const cabecera = req.headers.get("authorization") ?? "";
  const valor =
    cabecera.replace(/^Bearer\s+/i, "") ||
    new URL(req.url).searchParams.get("token") ||
    "";
  try {
    const a = Buffer.from(secreto);
    const b = Buffer.from(valor);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function sumarMeses(iso: string, meses: number): string {
  const fecha = new Date(iso);
  const dia = fecha.getUTCDate();
  fecha.setUTCDate(1);
  fecha.setUTCMonth(fecha.getUTCMonth() + meses);
  const ultimoDia = new Date(
    Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 0)
  ).getUTCDate();
  fecha.setUTCDate(Math.min(dia, ultimoDia));
  return fecha.toISOString();
}

function vigente(sus: Suscripcion): boolean {
  if (sus.esPremiumGratis) return true;
  if (sus.estado !== "activa" && !(sus.estado === "pendiente" && sus.enPeriodoPrueba)) {
    return false;
  }
  return !estaVencida(sus);
}

function extrasIncluidasPorCambio(
  planActual: PlanSuscripcionMP,
  planNuevo: PlanSuscripcionMP,
  cantidadExtras: number
): number {
  const diferencia =
    (LIMITE_POR_PLAN[planNuevo] ?? 0) - (LIMITE_POR_PLAN[planActual] ?? 0);
  return Math.max(0, Math.min(cantidadExtras, diferencia));
}

/** Cron diario: avisa 48h antes, aplica cambios y bloquea extras vencidas. */
export async function GET(req: Request) {
  await connection();
  if (!autorizado(req)) {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }

  const db = getAdminDb();
  const ahora = new Date();
  const ahoraISO = ahora.toISOString();
  let avisos = 0;
  let aplicadas = 0;
  let errores = 0;

  try {
    // 1) Acceso de hijas según el estado real de la madre.
    const todasSnap = await db.collection("suscripciones").get();
    const todas = todasSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() } as Suscripcion)
    );
    const accesoPorMadre = new Map<string, boolean>();
    for (const sus of todas) {
      if (!sus.ownerId) continue;
      accesoPorMadre.set(
        sus.ownerId,
        (accesoPorMadre.get(sus.ownerId) ?? false) || vigente(sus)
      );
    }
    await Promise.all(
      [...accesoPorMadre.entries()].map(([uid, habilitado]) =>
        sincronizarAccesosHijos(db, uid, habilitado)
      )
    );

    // 2) Extras canceladas cuyo accesoHasta ya pasó: solo lectura, sin borrar.
    const canceladasSnap = await db
      .collection("addons")
      .where("estado", "==", "cancelada")
      .get();
    for (const doc of canceladasSnap.docs) {
      const addon = doc.data() as Addon;
      if (
        addon.motivoCancelacion === "incluida_en_plan" ||
        !addon.sucursalId ||
        !addon.accesoHasta ||
        new Date(addon.accesoHasta).getTime() > ahora.getTime()
      ) {
        continue;
      }
      await db.collection("sucursales").doc(addon.sucursalId).update({
        activo: false,
        accesoHasta: addon.accesoHasta,
        actualizadoEn: ahoraISO,
      });
      await sincronizarAccesosPorSucursal(db, addon.sucursalId);
    }

    // 3) Avisos y cambios de plan.
    const activas = todas.filter((s) => s.estado === "activa" && !s.esPremiumGratis && s.ownerId);
    for (const sus of activas) {
      const susRef = db.collection("suscripciones").doc(sus.id);
      const proximo = new Date(sus.fechaProximoPago);
      const horas = (proximo.getTime() - ahora.getTime()) / 3_600_000;

      const addonsSnap = await db
        .collection("addons")
        .where("ownerId", "==", sus.ownerId)
        .get();
      const extras = addonsSnap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Addon))
        .filter((a) => a.estado === "activa");

      const cambioRef = db.collection("cambiosProgramados").doc(sus.ownerId!);
      const cambioSnap = await cambioRef.get();
      const cambioDoc = cambioSnap.exists
        ? (cambioSnap.data() as CambioProgramado)
        : null;
      const cambio = sus.cambioPlan;

      // Aplicación del cambio en el corte del periodo.
      if (
        cambioDoc &&
        cambioDoc.estado === "confirmada" &&
        cambioDoc.preapprovalAutorizada === true &&
        cambioDoc.nuevoPreapprovalId &&
        horas <= 0 &&
        !cambio?.aplicadoEn &&
        cambio?.estado !== "aplicada"
      ) {
        try {
          const { preapproval } = getMp();
          if (sus.mercadoPagoPreapprovalId) {
            await preapproval
              .update({
                id: sus.mercadoPagoPreapprovalId,
                body: { status: "cancelled" },
              })
              .catch((error) =>
                console.warn("No se pudo cancelar el preapproval anterior:", error)
              );
          }

          const planNuevo = cambioDoc.planNuevo as PlanSuscripcionMP;
          const precioNuevo = PRECIOS_PLANES[planNuevo] ?? cambioDoc.precioNuevo;
          const base = horas <= 0 ? ahora : proximo;
          const siguientePago = sumarMeses(
            base.toISOString(),
            MESES_POR_PLAN[planNuevo] ?? 1
          );

          const cantidadACancelar = extrasIncluidasPorCambio(
            sus.plan,
            planNuevo,
            extras.length
          );
          for (const addon of extras.slice(0, cantidadACancelar)) {
            if (addon.mercadoPagoPreapprovalId) {
              await preapproval
                .update({
                  id: addon.mercadoPagoPreapprovalId,
                  body: { status: "cancelled" },
                })
                .catch((error) =>
                  console.warn("No se pudo cancelar add-on incluido:", error)
                );
            }
            await cancelarAddon(db, addon, "incluida_en_plan");
            if (addon.sucursalId) {
              await db.collection("sucursales").doc(addon.sucursalId).update({
                activo: true,
                slotTipo: "incluido",
                addonId: null,
                accesoHasta: null,
                actualizadoEn: ahoraISO,
              });
            }
          }

          await susRef.update({
            plan: planNuevo,
            precio: precioNuevo,
            fechaProximoPago: siguientePago,
            mercadoPagoPreapprovalId: cambioDoc.nuevoPreapprovalId,
            aviso48hPara: null,
            aviso48hEn: null,
            cambioPlan: {
              plan: planNuevo,
              precio: precioNuevo,
              estado: "aplicada",
              solicitadoEn: cambioDoc.solicitadoEn,
              fechaAplicacion: cambioDoc.fechaAplicacion,
              confirmadoEn: cambioDoc.confirmadoEn ?? null,
              aplicadoEn: ahoraISO,
              nuevoPreapprovalId: cambioDoc.nuevoPreapprovalId,
              preapprovalAutorizada: true,
            },
            actualizadoEn: ahoraISO,
          });
          await cambioRef.update({
            estado: "aplicada",
            aplicadoEn: ahoraISO,
            actualizadoEn: ahoraISO,
          });
          await sincronizarAccesosHijos(db, sus.ownerId!, true);
          aplicadas += 1;
          continue;
        } catch (error) {
          errores += 1;
          console.error("Error aplicando cambio de plan:", error);
        }
      }

      // Aviso de renovación/recargo, únicamente a la madre.
      if (
        horas <= 48 &&
        horas > -6 &&
        sus.aviso48hPara !== sus.fechaProximoPago
      ) {
        try {
          const cambioActivo =
            cambio && cambio.estado !== "cancelada" && cambio.estado !== "aplicada"
              ? cambio
              : null;
          const planFuturo = (cambioActivo?.plan ?? sus.plan) as PlanSuscripcionMP;
          const canceladas = cambioActivo
            ? extrasIncluidasPorCambio(sus.plan, planFuturo, extras.length)
            : 0;
          const montoFuturo =
            (PRECIOS_PLANES[planFuturo] ?? sus.precio) +
            Math.max(0, extras.length - canceladas) * PRECIO_SUCURSAL_EXTRA;

          const registrado = await registrarAvisoRenovacion({
            suscripcion: sus,
            montoFuturo,
            cantidadExtras: Math.max(0, extras.length - canceladas),
          });
          await susRef.update({
            aviso48hPara: sus.fechaProximoPago,
            aviso48hEn: ahoraISO,
          });
          if (registrado) avisos += 1;
        } catch (error) {
          errores += 1;
          console.error("Error registrando aviso de renovación:", error);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      revisadas: todas.length,
      avisos,
      aplicadas,
      errores,
      ejecutadoEn: ahoraISO,
      appUrl: appBaseUrl(),
    });
  } catch (error: any) {
    console.error("Error en cron de renovaciones:", error);
    return NextResponse.json(
      { error: error?.message ?? "Error procesando renovaciones." },
      { status: 500 }
    );
  }
}
