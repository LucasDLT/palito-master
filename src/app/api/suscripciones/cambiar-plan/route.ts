import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import { PRECIOS_PLANES } from "@/lib/mp";
import type {
  CambioProgramado,
  PlanSuscripcionMP,
  Suscripcion,
} from "@/types";

/** Solicita un cambio de plan que se aplicará al próximo vencimiento. */
export async function POST(req: Request) {
  try {
    const { uid } = await verificarToken(req);
    const body = (await req.json()) as { plan?: string };
    const plan = String(body.plan ?? "") as PlanSuscripcionMP;
    if (!(plan in PRECIOS_PLANES)) {
      return NextResponse.json({ error: "Plan no válido." }, { status: 400 });
    }

    const db = getAdminDb();
    const snap = await db
      .collection("suscripciones")
      .where("ownerId", "==", uid)
      .get();
    const activa = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as Suscripcion))
      .find((s) => s.estado === "activa" && !s.esPremiumGratis);

    if (!activa) {
      return NextResponse.json(
        { error: "No tenés una suscripción activa para cambiar." },
        { status: 404 }
      );
    }
    if (activa.plan === plan) {
      return NextResponse.json(
        { error: "Ya estás en ese plan." },
        { status: 400 }
      );
    }
    if (
      activa.cambioPlan &&
      (activa.cambioPlan.estado === "pendiente" ||
        activa.cambioPlan.estado === "confirmada")
    ) {
      return NextResponse.json(
        { error: "Ya tenés un cambio pendiente. Confirmalo o cancelalo desde el email." },
        { status: 409 }
      );
    }

    const ahora = new Date().toISOString();
    const precio = PRECIOS_PLANES[plan];
    const fechaAplicacion = activa.fechaProximoPago;

    const cambio: CambioProgramado = {
      uid,
      ownerId: uid,
      suscripcionId: activa.id,
      planActual: activa.plan,
      planNuevo: plan,
      precioNuevo: precio,
      fechaAplicacion,
      estado: "pendiente",
      solicitadoEn: ahora,
      confirmadoEn: null,
      aplicadoEn: null,
      canceladoEn: null,
      nuevoPreapprovalId: null,
      preapprovalAutorizada: false,
      actualizadoEn: ahora,
    };

    await db.collection("cambiosProgramados").doc(uid).set(cambio);
    await db.collection("suscripciones").doc(activa.id).update({
      cambioPlan: {
        plan,
        precio,
        estado: "pendiente",
        solicitadoEn: ahora,
        fechaAplicacion,
        confirmadoEn: null,
        aplicadoEn: null,
        nuevoPreapprovalId: null,
        preapprovalAutorizada: false,
      },
      actualizadoEn: ahora,
    });

    return NextResponse.json({
      ok: true,
      plan,
      precio,
      fechaAplicacion,
      mensaje:
        "Te enviamos un email a la cuenta madre para confirmar o cancelar el cambio.",
    });
  } catch (error: any) {
    console.error("Error solicitando cambio de plan:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo solicitar el cambio." },
      { status: 500 }
    );
  }
}
