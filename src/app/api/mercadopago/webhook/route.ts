import { NextResponse } from "next/server";
import crypto from "crypto";
import { getAdminDb } from "@/lib/firebase-admin";
import { getMp, MESES_POR_PLAN, PRECIOS_PLANES } from "@/lib/mp";
import { PRECIO_SUCURSAL_EXTRA } from "@/lib/limites";
import {
  activarAddon,
  cancelarAddon,
  sincronizarAccesoPorMadre,
} from "@/lib/acceso-sucursales";
import type { Addon, CambioProgramado } from "@/types";

function verificarFirma(req: Request, dataId: string): boolean {
  // Permite definir secreto de prueba en *_TEST sin pisar el de producción.
  const secret =
    process.env.MERCADOPAGO_WEBHOOK_SECRET_TEST ||
    process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret) return true; // si no está configurado, no bloqueamos (pero se recomienda)
  const signature = req.headers.get("x-signature");
  const requestId = req.headers.get("x-request-id");
  if (!signature || !requestId) return false;

  const parts = Object.fromEntries(
    signature.split(",").map((p) => {
      const [k, v] = p.trim().split("=");
      return [k, v];
    })
  );
  const ts = parts["ts"];
  const hash = parts["v1"];
  if (!ts || !hash) return false;

  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(manifest)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(hash));
  } catch {
    return false;
  }
}

function sumarMeses(iso: string, meses: number): string {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + meses);
  return d.toISOString();
}

/** Compatibilidad con referencias viejas sin prefijo. */
function resolverReferencia(ref: string): {
  tipo: "base" | "extra" | "pago_inicial" | "cambio";
  id: string;
  suscripcionId?: string;
} {
  if (ref.startsWith("extra:")) return { tipo: "extra", id: ref.slice(6) };
  if (ref.startsWith("pago_inicial:"))
    return { tipo: "pago_inicial", id: ref.slice(13) };
  if (ref.startsWith("base:")) return { tipo: "base", id: ref.slice(5) };
  if (ref.startsWith("cambio:")) {
    const partes = ref.slice(7).split(":");
    return {
      tipo: "cambio",
      id: partes[0] ?? "",
      suscripcionId: partes[1] ?? "",
    };
  }
  return { tipo: "base", id: ref };
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const type = body?.type || body?.topic;
    const dataId = String(body?.data?.id ?? body?.id ?? "");
    if (!type || !dataId) {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    // El simulador del panel de MP usa IDs ficticios (123456) y puede no enviar
    // firma o enviar una firma que no coincide con el secreto real. Con el flag
    // de prueba activo, solo confirmamos recepción para no consultar un ID inexistente.
    const sinFirma =
      !req.headers.get("x-signature") || !req.headers.get("x-request-id");
    const esSimuladorMP =
      dataId === "123456" ||
      String(body?.id ?? "") === "123456" ||
      String(body?.data?.id ?? "") === "123456";
    if (
      process.env.MERCADOPAGO_ALLOW_UNSIGNED_WEBHOOK_TEST === "true" &&
      (sinFirma || esSimuladorMP)
    ) {
      return NextResponse.json(
        { received: true, simulated: true, type, dataId },
        { status: 200 }
      );
    }

    if (!verificarFirma(req, dataId)) {
      return NextResponse.json({ error: "Firma inválida." }, { status: 401 });
    }

    const db = getAdminDb();
    const { payment, preapproval } = getMp();

    if (type === "payment") {
      const p = await payment.get({ id: dataId });
      const status = String((p as any).status ?? "");
      const referencia = resolverReferencia(
        String((p as any).external_reference ?? "")
      );
      const monto = Number((p as any).transaction_amount ?? 0);
      const email = String((p as any).payer?.email ?? "").toLowerCase();

      // idempotencia por id de pago
      const pagoRef = db.collection("pagos").doc(`mp-${dataId}`);
      const pagoSnap = await pagoRef.get();
      if (pagoSnap.exists) {
        return NextResponse.json({ received: true, idempotent: true }, { status: 200 });
      }

      let ownerId: string | null = null;
      let suscripcionId = "";
      let addonId: string | null = null;
      let susRef: FirebaseFirestore.DocumentReference | null = null;
      let susData: any = null;

      if (referencia.tipo === "base") {
        susRef = db.collection("suscripciones").doc(referencia.id);
        const snap = await susRef.get();
        if (!snap.exists && email) {
          const q = await db
            .collection("suscripciones")
            .where("email", "==", email)
            .limit(5)
            .get();
          const candidato = q.docs.find((d) => {
            const s = d.data() as any;
            return s.estado === "pendiente" || s.estado === "activa";
          });
          if (candidato) {
            susRef = candidato.ref;
            susData = candidato.data();
          }
        } else if (snap.exists) {
          susData = snap.data();
        }
        suscripcionId = susRef?.id ?? referencia.id ?? "";
        ownerId = susData?.ownerId ?? null;
      } else if (
        referencia.tipo === "extra" ||
        referencia.tipo === "pago_inicial"
      ) {
        const addonRef = db.collection("addons").doc(referencia.id);
        const addonSnap = await addonRef.get();
        if (!addonSnap.exists) {
          return NextResponse.json({ received: true, ignored: true }, { status: 200 });
        }
        const addon = addonSnap.data() as Addon;
        ownerId = addon.ownerId;
        addonId = addon.id;
        const q = await db
          .collection("suscripciones")
          .where("ownerId", "==", addon.ownerId)
          .get();
        suscripcionId =
          q.docs.find((d) => d.data()?.estado === "activa")?.id ?? "";

        if (status === "approved") {
          const ahora = new Date().toISOString();
          if (referencia.tipo === "pago_inicial") {
            // Flujo preferido: primer cobro proporcional ya pagado. Se activa
            // cuando también esté autorizado el recurrente que empieza en el
            // próximo vencimiento de la madre.
            await addonRef.update({
              pagoInicialAprobado: true,
              pagoInicialId: `mp-${dataId}`,
              actualizadoEn: ahora,
            });
            if (addon.preapprovalAutorizada === true) {
              await activarAddon(db, addon.id);
            }
          } else {
            // Legacy: el preapproval arrancaba con un cobro reducido. MP no
            // permite cambiar frecuencia, solo monto y moneda.
            if (!addon.tarifaCompleta && addon.mercadoPagoPreapprovalId) {
              try {
                await preapproval.update({
                  id: addon.mercadoPagoPreapprovalId,
                  body: {
                    auto_recurring: {
                      transaction_amount: PRECIO_SUCURSAL_EXTRA,
                      currency_id: "ARS",
                    },
                  },
                });
                await addonRef.update({
                  tarifaCompleta: true,
                  precio: PRECIO_SUCURSAL_EXTRA,
                  pagoInicialAprobado: true,
                  fechaProximoPago: sumarMeses(ahora, 1),
                  actualizadoEn: ahora,
                });
              } catch (error) {
                console.error("No se pudo ajustar la tarifa completa:", error);
                await addonRef.update({
                  error:
                    "No se pudo ajustar el cobro mensual. Revisar preapproval en Mercado Pago.",
                  actualizadoEn: ahora,
                });
              }
            } else {
              await addonRef.update({
                pagoInicialAprobado: true,
                fechaProximoPago: sumarMeses(ahora, 1),
                actualizadoEn: ahora,
              });
            }
            if (
              addon.preapprovalAutorizada === true ||
              addon.tarifaCompleta === true
            ) {
              await activarAddon(db, addon.id);
            }
          }
        }
      }

      await pagoRef.set({
        id: `mp-${dataId}`,
        suscripcionId,
        addonId,
        monto,
        estado:
          status === "approved"
            ? "aprobado"
            : status === "rejected"
            ? "rechazado"
            : "pendiente",
        fecha: new Date().toISOString(),
        referenciaExterna: String(dataId),
        ownerId,
        email: susData?.email ?? email ?? null,
        tipo:
          referencia.tipo === "pago_inicial"
            ? "pago_inicial"
            : referencia.tipo === "extra"
            ? "extra"
            : "base",
        fuente: "mercadopago_webhook",
      });

      if (
        referencia.tipo === "base" &&
        susRef &&
        susData &&
        status === "approved"
      ) {
        const plan = (susData?.plan as string) || "mensual";
        const meses = MESES_POR_PLAN[plan] ?? 1;
        const ahora = new Date().toISOString();
        await susRef.set(
          {
            estado: "activa",
            enPeriodoPrueba: false,
            fechaInicio: susData?.fechaInicio ?? ahora,
            fechaProximoPago: sumarMeses(ahora, meses),
            fechaCancelacion: null,
            precio: susData?.precio ?? PRECIOS_PLANES[plan] ?? 0,
            actualizadoEn: ahora,
          },
          { merge: true }
        );
        if (ownerId) {
          await sincronizarAccesoPorMadre(db, ownerId);
        }
      }

      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (type === "preapproval" || type === "subscription_preapproval") {
      const pa = await preapproval.get({ id: dataId });
      const status = String((pa as any).status ?? "");
      const referencia = resolverReferencia(
        String((pa as any).external_reference ?? "")
      );
      const payerEmail = String((pa as any).payer_email ?? "").toLowerCase();
      const nextPayment =
        (pa as any).auto_recurring?.end_date ??
        (pa as any).next_payment_date ??
        null;
      const ahora = new Date().toISOString();

      if (referencia.tipo === "cambio") {
        const uid = referencia.id;
        const suscripcionId = referencia.suscripcionId ?? "";
        if (!uid || !suscripcionId) {
          return NextResponse.json({ received: true, ignored: true }, { status: 200 });
        }
        const cambioRef = db.collection("cambiosProgramados").doc(uid);
        const cambioSnap = await cambioRef.get();
        if (
          !cambioSnap.exists ||
          (cambioSnap.data() as CambioProgramado).suscripcionId !== suscripcionId
        ) {
          return NextResponse.json({ received: true, ignored: true }, { status: 200 });
        }

        const patch: Record<string, unknown> = {
          nuevoPreapprovalId: dataId,
          actualizadoEn: ahora,
        };
        if (status === "authorized") {
          patch.preapprovalAutorizada = true;
          await db.collection("suscripciones").doc(suscripcionId).update({
            "cambioPlan.preapprovalAutorizada": true,
            "cambioPlan.nuevoPreapprovalId": dataId,
            actualizadoEn: ahora,
          });
        } else if (status === "cancelled") {
          patch.preapprovalAutorizada = false;
          if ((cambioSnap.data() as CambioProgramado).estado === "confirmada") {
            patch.estado = "pendiente";
          }
        } else if (status === "paused") {
          patch.preapprovalAutorizada = false;
        }
        await cambioRef.update(patch);
        return NextResponse.json({ received: true }, { status: 200 });
      }

      if (referencia.tipo === "extra") {
        const addonRef = db.collection("addons").doc(referencia.id);
        const snap = await addonRef.get();
        if (!snap.exists) {
          return NextResponse.json({ received: true, ignored: true }, { status: 200 });
        }
        const addon = snap.data() as Addon;
        const patch: Record<string, unknown> = {
          mercadoPagoPreapprovalId: dataId,
          actualizadoEn: ahora,
        };

        if (status === "authorized") {
          patch.preapprovalAutorizada = true;
          patch.fechaProximoPago = nextPayment
            ? new Date(nextPayment).toISOString()
            : addon.fechaProximoPago;
          if (addon.pagoInicialAprobado === true) {
            await activarAddon(db, addon.id);
          } else {
            patch.estado = "pendiente";
          }
        } else if (status === "cancelled") {
          await cancelarAddon(db, addon, "mp");
          if (addon.sucursalId) {
            await db
              .collection("sucursales")
              .doc(addon.sucursalId)
              .update({ actualizadoEn: ahora });
          }
        } else if (status === "paused") {
          patch.preapprovalAutorizada = false;
          patch.estado = "pendiente";
        }

        await addonRef.update(patch);
        return NextResponse.json({ received: true }, { status: 200 });
      }

      let susRef = db.collection("suscripciones").doc(referencia.id);
      let susSnap = await susRef.get();
      if (!susSnap.exists) {
        const q = await db
          .collection("suscripciones")
          .where("mercadoPagoPreapprovalId", "==", dataId)
          .limit(1)
          .get();
        if (!q.empty) {
          susRef = q.docs[0]!.ref;
          susSnap = q.docs[0]!;
        }
      }
      if (!susSnap.exists) {
        return NextResponse.json({ received: true, ignored: true }, { status: 200 });
      }

      const susData = susSnap.data() as any;
      const plan = (susData?.plan as string) || "mensual";
      const meses = MESES_POR_PLAN[plan] ?? 1;
      const patch: Record<string, unknown> = {
        mercadoPagoPreapprovalId: dataId,
        actualizadoEn: ahora,
      };

      if (status === "authorized") {
        patch.estado = "activa";
        patch.enPeriodoPrueba = false;
        patch.fechaInicio = susData?.fechaInicio ?? ahora;
        patch.fechaProximoPago = nextPayment
          ? new Date(nextPayment).toISOString()
          : sumarMeses(ahora, meses);
        patch.fechaCancelacion = null;
      } else if (status === "cancelled") {
        patch.estado = "cancelada";
        patch.enPeriodoPrueba = false;
        patch.fechaCancelacion = ahora;
      } else if (status === "paused") {
        patch.estado = "pausada";
        patch.enPeriodoPrueba = false;
      } else if (status === "pending") {
        patch.estado = "pendiente";
      }

      if (payerEmail && !susData?.email) patch.email = payerEmail;
      await susRef.set(patch, { merge: true });
      if (susData?.ownerId) {
        await sincronizarAccesoPorMadre(db, String(susData.ownerId));
      }
      return NextResponse.json({ received: true }, { status: 200 });
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error: any) {
    console.error("Error en webhook Mercado Pago:", error);
    return NextResponse.json(
      { error: error?.message || "Error procesando webhook." },
      { status: 500 }
    );
  }
}
