import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { getMp, appBaseUrl, MESES_POR_PLAN, PRECIOS_PLANES } from "@/lib/mp";
import {
  verificarTokenCambioPlan,
  type DatosTokenCambioPlan,
} from "@/lib/seguridad";
import type { CambioProgramado, PlanSuscripcionMP, Suscripcion } from "@/types";

function redirectA(ruta: string): NextResponse {
  return NextResponse.redirect(new URL(ruta, appBaseUrl()));
}

/** Confirma por email el cambio y envía a la madre a autorizar el nuevo cargo. */
export async function GET(req: Request) {
  await connection();
  try {
    const url = new URL(req.url);
    const datos: DatosTokenCambioPlan = {
      uid: url.searchParams.get("uid") ?? "",
      suscripcionId: url.searchParams.get("suscripcionId") ?? "",
      plan: url.searchParams.get("plan") ?? "",
      fechaAplicacion: url.searchParams.get("fecha") ?? "",
      accion: "confirmar",
    };
    const token = url.searchParams.get("token") ?? "";

    if (!datos.uid || !datos.suscripcionId || !verificarTokenCambioPlan(datos, token)) {
      return redirectA("/suscripciones?cambio=invalido");
    }
    if (!(datos.plan in PRECIOS_PLANES)) {
      return redirectA("/suscripciones?cambio=invalido");
    }

    const db = getAdminDb();
    const cambioRef = db.collection("cambiosProgramados").doc(datos.uid);
    const cambioSnap = await cambioRef.get();
    if (
      !cambioSnap.exists ||
      (cambioSnap.data() as CambioProgramado).estado !== "pendiente" ||
      (cambioSnap.data() as CambioProgramado).suscripcionId !== datos.suscripcionId
    ) {
      return redirectA("/suscripciones?cambio=invalido");
    }

    const susRef = db.collection("suscripciones").doc(datos.suscripcionId);
    const susSnap = await susRef.get();
    if (!susSnap.exists) {
      return redirectA("/suscripciones?cambio=invalido");
    }
    const sus = susSnap.data() as Suscripcion;
    const plan = datos.plan as PlanSuscripcionMP;
    const payerEmail =
      process.env.MERCADOPAGO_PAYER_EMAIL_TEST || sus.email;

    const { preapproval } = getMp();
    const resultado = await preapproval.create({
      body: {
        reason: `Cambio de plan a ${plan} - PalitoMaster`,
        external_reference: `cambio:${datos.uid}:${datos.suscripcionId}`,
        payer_email: payerEmail,
        back_url: `${appBaseUrl()}/suscripciones/exito`,
        status: "pending",
        auto_recurring: {
          frequency: MESES_POR_PLAN[plan] ?? 1,
          frequency_type: "months",
          transaction_amount: PRECIOS_PLANES[plan],
          currency_id: "ARS",
          start_date: datos.fechaAplicacion,
        },
      },
    });

    const preapprovalId = resultado.id ? String(resultado.id) : null;
    const usingTest = !!process.env.MERCADOPAGO_ACCESS_TOKEN_TEST;
    const initPoint = usingTest
      ? (resultado as any).sandbox_init_point ?? (resultado as any).init_point
      : (resultado as any).init_point ?? (resultado as any).sandbox_init_point;
    if (!initPoint || !preapprovalId) {
      return redirectA("/suscripciones?cambio=error");
    }

    const ahora = new Date().toISOString();
    await cambioRef.update({
      estado: "confirmada",
      confirmadoEn: ahora,
      nuevoPreapprovalId: preapprovalId,
      preapprovalAutorizada: false,
      actualizadoEn: ahora,
    });
    await susRef.update({
      "cambioPlan.estado": "confirmada",
      "cambioPlan.confirmadoEn": ahora,
      "cambioPlan.nuevoPreapprovalId": preapprovalId,
      "cambioPlan.preapprovalAutorizada": false,
      actualizadoEn: ahora,
    });

    return NextResponse.redirect(String(initPoint));
  } catch (error) {
    console.error("Error confirmando cambio de plan:", error);
    return redirectA("/suscripciones?cambio=error");
  }
}
