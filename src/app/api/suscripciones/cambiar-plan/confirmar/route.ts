import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import { getMp, appBaseUrl, MESES_POR_PLAN, PRECIOS_PLANES } from "@/lib/mp";
import {
  verificarTokenCambioPlan,
  type DatosTokenCambioPlan,
} from "@/lib/seguridad";
import type { CambioProgramado, PlanSuscripcionMP, Suscripcion } from "@/types";

function redirectA(ruta: string): NextResponse {
  return NextResponse.redirect(new URL(ruta, appBaseUrl()));
}

interface DatosConfirmacion {
  uid: string;
  suscripcionId: string;
  plan: string;
  fechaAplicacion: string;
}

type Resultado = {
  ok: boolean;
  initPoint?: string;
  error?: string;
  status?: number;
};

/** Crea el nuevo preapproval y deja el cambio listo para aplicarse en el corte. */
async function confirmarCambio(datos: DatosConfirmacion): Promise<Resultado> {
  const db = getAdminDb();
  const cambioRef = db.collection("cambiosProgramados").doc(datos.uid);
  const cambioSnap = await cambioRef.get();
  if (!cambioSnap.exists) {
    return { ok: false, error: "No hay un cambio solicitado.", status: 404 };
  }
  const cambio = cambioSnap.data() as CambioProgramado;
  if (
    cambio.estado !== "pendiente" ||
    cambio.suscripcionId !== datos.suscripcionId ||
    cambio.ownerId !== datos.uid
  ) {
    return { ok: false, error: "El cambio ya no está pendiente.", status: 409 };
  }
  if (!(datos.plan in PRECIOS_PLANES)) {
    return { ok: false, error: "Plan no válido.", status: 400 };
  }

  const susRef = db.collection("suscripciones").doc(datos.suscripcionId);
  const susSnap = await susRef.get();
  if (!susSnap.exists) {
    return { ok: false, error: "No se encontró la suscripción.", status: 404 };
  }
  const sus = susSnap.data() as Suscripcion;
  if (sus.ownerId !== datos.uid) {
    return { ok: false, error: "No podés confirmar esta suscripción.", status: 403 };
  }

  const plan = datos.plan as PlanSuscripcionMP;
  const payerEmail = process.env.MERCADOPAGO_PAYER_EMAIL_TEST || sus.email;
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
    return { ok: false, error: "Mercado Pago no devolvió el link de autorización.", status: 502 };
  }

  const ahora = new Date().toISOString();
  await cambioRef.update({
    estado: "confirmada",
    confirmadoEn: ahora,
    nuevoPreapprovalId: preapprovalId,
    preapprovalInitPoint: initPoint,
    preapprovalAutorizada: false,
    actualizadoEn: ahora,
  });
  await susRef.update({
    "cambioPlan.estado": "confirmada",
    "cambioPlan.confirmadoEn": ahora,
    "cambioPlan.nuevoPreapprovalId": preapprovalId,
    "cambioPlan.preapprovalInitPoint": initPoint,
    "cambioPlan.preapprovalAutorizada": false,
    actualizadoEn: ahora,
  });

  return { ok: true, initPoint };
}

/** Confirma desde la app con el token del usuario y devuelve el link de MP. */
export async function POST(req: Request) {
  await connection();
  try {
    const { uid } = await verificarToken(req);
    const body = (await req.json()) as { suscripcionId?: string };
    const cambioSnap = await getAdminDb()
      .collection("cambiosProgramados")
      .doc(uid)
      .get();
    if (!cambioSnap.exists) {
      return NextResponse.json({ error: "No hay un cambio solicitado." }, { status: 404 });
    }
    const cambio = cambioSnap.data() as CambioProgramado;
    if (
      body.suscripcionId &&
      body.suscripcionId !== cambio.suscripcionId
    ) {
      return NextResponse.json({ error: "Cambio no válido." }, { status: 409 });
    }

    const resultado = await confirmarCambio({
      uid,
      suscripcionId: cambio.suscripcionId,
      plan: cambio.planNuevo,
      fechaAplicacion: cambio.fechaAplicacion,
    });
    if (!resultado.ok) {
      return NextResponse.json(
        { error: resultado.error ?? "No se pudo confirmar." },
        { status: resultado.status ?? 500 }
      );
    }
    return NextResponse.json({
      ok: true,
      initPoint: resultado.initPoint,
      mensaje: "Autorizá el nuevo cobro en Mercado Pago.",
    });
  } catch (error: any) {
    console.error("Error confirmando cambio de plan:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo confirmar el cambio." },
      { status: 500 }
    );
  }
}

/** Compatibilidad: link firmado que antes se enviaba por email. */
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

    const resultado = await confirmarCambio(datos);
    if (!resultado.ok || !resultado.initPoint) {
      return redirectA(
        `/suscripciones?cambio=${
          resultado.status === 409 ? "ya_aplicado" : "error"
        }`
      );
    }
    return NextResponse.redirect(resultado.initPoint);
  } catch (error) {
    console.error("Error confirmando cambio de plan:", error);
    return redirectA("/suscripciones?cambio=error");
  }
}
