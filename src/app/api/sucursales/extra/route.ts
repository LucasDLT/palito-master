import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import { getMp, appBaseUrl } from "@/lib/mp";
import { DIAS_POR_PLAN } from "@/lib/suscripciones";
import { PRECIO_SUCURSAL_EXTRA, suscripcionVigente } from "@/lib/limites";
import type { Addon, PlanSuscripcionMP, Sucursal, Suscripcion } from "@/types";

/**
 * Sucursal extra: primer cobro proporcional (Checkout Pro) + recurrente
 * mensual completo que arranca exactamente en el vencimiento de la madre.
 * Ambos cargos se hacen con la cuenta madre como pagador.
 */
export async function POST(req: Request) {
  try {
    const { uid, email } = await verificarToken(req);
    const body = (await req.json()) as {
      nombre?: string;
      direccion?: string | null;
      ciudad?: string | null;
      emailInvitado?: string | null;
    };

    const nombre = String(body.nombre ?? "").trim();
    if (nombre.length < 3) {
      return NextResponse.json(
        { error: "El nombre debe tener al menos 3 caracteres." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const perfilSnap = await db.collection("usuarios").doc(uid).get();
    const rol = perfilSnap.exists
      ? String(perfilSnap.data()?.rol ?? "madre")
      : "madre";
    if (rol === "sucursal" || rol === "superadmin") {
      return NextResponse.json(
        { error: "Solo la cuenta madre puede agregar sucursales." },
        { status: 403 }
      );
    }

    const susSnap = await db
      .collection("suscripciones")
      .where("ownerId", "==", uid)
      .get();
    const lista = susSnap.docs.map(
      (d) => ({ id: d.id, ...d.data() } as Suscripcion)
    );
    const suscripcion = suscripcionVigente(lista);
    if (!suscripcion) {
      return NextResponse.json(
        { error: "Necesitás una suscripción vigente para agregar una extra." },
        { status: 402 }
      );
    }

    const ahora = new Date();
    const fin = new Date(suscripcion.fechaProximoPago);
    const diasRestantes = Math.max(
      1,
      Math.ceil((fin.getTime() - ahora.getTime()) / 86_400_000)
    );
    const diasTotales =
      DIAS_POR_PLAN[suscripcion.plan as PlanSuscripcionMP] ?? 30;
    const diasCiclo = Math.min(diasRestantes, diasTotales);
    const proporcional = Math.max(
      1,
      Math.round((PRECIO_SUCURSAL_EXTRA * diasCiclo) / diasTotales)
    );

    const addonRef = db.collection("addons").doc();
    const emailInvitado = body.emailInvitado
      ? String(body.emailInvitado).trim().toLowerCase()
      : null;
    const payerEmail =
      process.env.MERCADOPAGO_PAYER_EMAIL_TEST || email || suscripcion.email;

    const addon: Addon = {
      id: addonRef.id,
      ownerId: uid,
      tipo: "sucursal_extra",
      nombre,
      direccion: body.direccion ?? null,
      ciudad: body.ciudad ?? null,
      emailInvitado,
      sucursalId: null,
      precio: PRECIO_SUCURSAL_EXTRA,
      precioInicial: proporcional,
      estado: "pendiente",
      fechaInicio: ahora.toISOString(),
      fechaProximoPago: fin.toISOString(),
      mercadoPagoPreapprovalId: null,
      mercadoPagoPreapprovalInitPoint: null,
      mercadoPagoPreferenceId: null,
      pagoInicialId: null,
      pagoInicialAprobado: false,
      preapprovalAutorizada: false,
      tarifaCompleta: true,
      motivoCancelacion: null,
      accesoHasta: null,
      error: null,
      creadoEn: ahora.toISOString(),
      actualizadoEn: null,
    };
    await addonRef.set(addon);

    // Cuentas whitelist: mismos beneficios, sin pasar por Mercado Pago.
    if (suscripcion.esPremiumGratis) {
      const sucursalRef = db.collection("sucursales").doc();
      const sucursal: Sucursal = {
        id: sucursalRef.id,
        ownerId: uid,
        nombre,
        direccion: body.direccion ?? null,
        ciudad: body.ciudad ?? null,
        activo: true,
        creadoEn: ahora.toISOString(),
        emailInvitado,
        cuentaUid: null,
        estadoInvitacion: "pendiente",
        slotTipo: "extra",
        addonId: addonRef.id,
        accesoHasta: null,
        actualizadoEn: ahora.toISOString(),
      };
      await sucursalRef.set(sucursal);
      await addonRef.update({
        estado: "activa",
        sucursalId: sucursalRef.id,
        precioInicial: 0,
        pagoInicialAprobado: true,
        preapprovalAutorizada: true,
        actualizadoEn: ahora.toISOString(),
      });
      return NextResponse.json({ sinPago: true, initPoint: null, addonId: addonRef.id });
    }

    const { preapproval, preference } = getMp();
    const base = appBaseUrl();
    const usandoTest = !!process.env.MERCADOPAGO_ACCESS_TOKEN_TEST;

    // Recurrente: $2.490 mensuales desde el próximo vencimiento de la madre.
    const resultadoRecurrente = await preapproval.create({
      body: {
        reason: `Sucursal extra ${nombre} - PalitoMaster`,
        external_reference: `extra:${addonRef.id}`,
        payer_email: payerEmail,
        back_url: `${base}/suscripciones/exito`,
        status: "pending",
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: PRECIO_SUCURSAL_EXTRA,
          currency_id: "ARS",
          start_date: fin.toISOString(),
        },
      },
    });
    const preapprovalId = resultadoRecurrente.id
      ? String(resultadoRecurrente.id)
      : null;
    const initRecurrente = usandoTest
      ? (resultadoRecurrente as any).sandbox_init_point ??
        (resultadoRecurrente as any).init_point
      : (resultadoRecurrente as any).init_point ??
        (resultadoRecurrente as any).sandbox_init_point;

    // Primer cobro: proporcional a los días que faltan del ciclo actual.
    const resultadoPago = await preference.create({
      body: {
        items: [
          {
            id: `sucursal-extra-${addonRef.id}`,
            title: `Sucursal extra ${nombre} - primer cobro proporcional`,
            quantity: 1,
            currency_id: "ARS",
            unit_price: proporcional,
          },
        ],
        external_reference: `pago_inicial:${addonRef.id}`,
        payer: { email: payerEmail },
        back_urls: {
          success: `${base}/suscripciones/exito`,
          failure: `${base}/suscripciones/falla`,
          pending: `${base}/suscripciones/pendiente`,
        },
        auto_return: "approved",
        binary_mode: true,
        statement_descriptor: "PalitoMaster",
      },
    });
    const preferenceId = resultadoPago.id ? String(resultadoPago.id) : null;
    const initPago = usandoTest
      ? (resultadoPago as any).sandbox_init_point ?? (resultadoPago as any).init_point
      : (resultadoPago as any).init_point ?? (resultadoPago as any).sandbox_init_point;

    await addonRef.update({
      mercadoPagoPreapprovalId: preapprovalId,
      mercadoPagoPreapprovalInitPoint: initRecurrente ?? null,
      mercadoPagoPreferenceId: preferenceId,
      actualizadoEn: ahora.toISOString(),
    });

    return NextResponse.json({
      sinPago: false,
      initPoint: initPago ?? null,
      initPointRecurrente: initRecurrente ?? null,
      addonId: addonRef.id,
      proporcional,
      diasCiclo,
      fechaProximoPago: fin.toISOString(),
      mensaje:
        "Primero pagá el proporcional y después autorizá el cobro mensual que arranca en el vencimiento.",
    });
  } catch (error: any) {
    console.error("Error creando sucursal extra:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo iniciar el pago." },
      { status: 500 }
    );
  }
}
