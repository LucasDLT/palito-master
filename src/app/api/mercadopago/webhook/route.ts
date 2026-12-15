import { NextResponse } from "next/server";
import crypto from "crypto";
import { getAdminDb } from "@/lib/firebase-admin";
import { getMp, MESES_POR_PLAN, PRECIOS_PLANES } from "@/lib/mp";

function verificarFirma(req: Request, dataId: string): boolean {
  // Permite definir secreto de prueba en *_TEST sin pisar el de producción.
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET_TEST || process.env.MERCADOPAGO_WEBHOOK_SECRET;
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
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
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
    const sinFirma = !req.headers.get("x-signature") || !req.headers.get("x-request-id");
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
      const externalRef = String((p as any).external_reference ?? "");
      const monto = Number((p as any).transaction_amount ?? 0);
      const email = String((p as any).payer?.email ?? "").toLowerCase();

      // idempotencia por id de pago
      const pagoRef = db.collection("pagos").doc(`mp-${dataId}`);
      const pagoSnap = await pagoRef.get();
      if (pagoSnap.exists) {
        return NextResponse.json({ received: true, idempotent: true }, { status: 200 });
      }

      // localizar suscripción
      let susRef = externalRef ? db.collection("suscripciones").doc(externalRef) : null;
      let susSnap = susRef ? await susRef.get() : null;
      if (!susSnap?.exists && email) {
        const q = await db.collection("suscripciones").where("email", "==", email).limit(5).get();
        const candidato = q.docs.find((d) => {
          const s = d.data() as any;
          return s.estado === "pendiente" || s.estado === "activa";
        });
        if (candidato) {
          susRef = candidato.ref;
          susSnap = candidato;
        }
      }

      const suscripcionId = susRef?.id ?? externalRef ?? "";
      const susData = susSnap?.exists ? (susSnap!.data() as any) : null;

      await pagoRef.set({
        id: `mp-${dataId}`,
        suscripcionId,
        monto,
        estado: status === "approved" ? "aprobado" : status === "rejected" ? "rechazado" : "pendiente",
        fecha: new Date().toISOString(),
        referenciaExterna: String(dataId),
        ownerId: susData?.ownerId ?? null,
        email: susData?.email ?? email ?? null,
        fuente: "mercadopago_webhook",
      });

      if (susRef && susSnap?.exists && status === "approved") {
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
      }

      return NextResponse.json({ received: true }, { status: 200 });
    }

    if (type === "preapproval" || type === "subscription_preapproval") {
      const pa = await preapproval.get({ id: dataId });
      const status = String((pa as any).status ?? "");
      const externalRef = String((pa as any).external_reference ?? "");
      const payerEmail = String((pa as any).payer_email ?? "").toLowerCase();
      const nextPayment = (pa as any).auto_recurring?.end_date ?? (pa as any).next_payment_date ?? null;

      let susRef = externalRef ? db.collection("suscripciones").doc(externalRef) : null;
      let susSnap = susRef ? await susRef.get() : null;
      if (!susSnap?.exists) {
        const q = await db.collection("suscripciones").where("mercadoPagoPreapprovalId", "==", dataId).limit(1).get();
        if (!q.empty) {
          susRef = q.docs[0]!.ref;
          susSnap = q.docs[0]!;
        }
      }
      if (!susRef || !susSnap?.exists) {
        return NextResponse.json({ received: true, ignored: true }, { status: 200 });
      }

      const susData = susSnap.data() as any;
      const plan = (susData?.plan as string) || "mensual";
      const meses = MESES_POR_PLAN[plan] ?? 1;
      const ahora = new Date().toISOString();

      const patch: Record<string, unknown> = {
        mercadoPagoPreapprovalId: dataId,
        actualizadoEn: ahora,
      };

      if (status === "authorized") {
        patch.estado = "activa";
        patch.enPeriodoPrueba = false;
        patch.fechaInicio = susData?.fechaInicio ?? ahora;
        patch.fechaProximoPago = nextPayment ? new Date(nextPayment).toISOString() : sumarMeses(ahora, meses);
        patch.fechaCancelacion = null;
      } else if (status === "cancelled") {
        patch.estado = "cancelada";
        patch.enPeriodoPrueba = false;
        patch.fechaCancelacion = ahora;
      } else if (status === "paused") {
        patch.estado = "pausada";
        patch.enPeriodoPrueba = false;
      } else if (status === "pending") {
        // mantener pendiente/prueba
        patch.estado = "pendiente";
      }

      if (payerEmail && !susData?.email) patch.email = payerEmail;
      await susRef.set(patch, { merge: true });
      return NextResponse.json({ received: true }, { status: 200 });
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error: any) {
    console.error("Error en webhook Mercado Pago:", error);
    return NextResponse.json({ error: error?.message || "Error procesando webhook." }, { status: 500 });
  }
}
