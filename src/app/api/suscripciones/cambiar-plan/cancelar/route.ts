import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { getMp, appBaseUrl } from "@/lib/mp";
import {
  verificarTokenCambioPlan,
  type DatosTokenCambioPlan,
} from "@/lib/seguridad";
import type { CambioProgramado } from "@/types";

function redirectA(ruta: string): NextResponse {
  return NextResponse.redirect(new URL(ruta, appBaseUrl()));
}

/** Cancela el cambio pendiente. No afecta el plan vigente ni los datos. */
export async function GET(req: Request) {
  await connection();
  try {
    const url = new URL(req.url);
    const datos: DatosTokenCambioPlan = {
      uid: url.searchParams.get("uid") ?? "",
      suscripcionId: url.searchParams.get("suscripcionId") ?? "",
      plan: url.searchParams.get("plan") ?? "",
      fechaAplicacion: url.searchParams.get("fecha") ?? "",
      accion: "cancelar",
    };
    const token = url.searchParams.get("token") ?? "";

    if (!datos.uid || !verificarTokenCambioPlan(datos, token)) {
      return redirectA("/suscripciones?cambio=invalido");
    }

    const db = getAdminDb();
    const cambioRef = db.collection("cambiosProgramados").doc(datos.uid);
    const snap = await cambioRef.get();
    if (!snap.exists) {
      return redirectA("/suscripciones?cambio=invalido");
    }
    const cambio = snap.data() as CambioProgramado;
    if (cambio.estado === "aplicada") {
      return redirectA("/suscripciones?cambio=ya_aplicado");
    }

    if (cambio.nuevoPreapprovalId) {
      const { preapproval } = getMp();
      try {
        await preapproval.update({
          id: cambio.nuevoPreapprovalId,
          body: { status: "cancelled" },
        });
      } catch (error) {
        console.warn("No se pudo cancelar el preapproval del cambio:", error);
      }
    }

    const ahora = new Date().toISOString();
    await cambioRef.update({
      estado: "cancelada",
      canceladoEn: ahora,
      actualizadoEn: ahora,
    });
    await db
      .collection("suscripciones")
      .doc(cambio.suscripcionId)
      .update({
        "cambioPlan.estado": "cancelada",
        actualizadoEn: ahora,
      });

    return redirectA("/suscripciones?cambio=cancelada");
  } catch (error) {
    console.error("Error cancelando cambio de plan:", error);
    return redirectA("/suscripciones?cambio=error");
  }
}
