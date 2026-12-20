import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import { getMp, appBaseUrl } from "@/lib/mp";
import {
  verificarTokenCambioPlan,
  type DatosTokenCambioPlan,
} from "@/lib/seguridad";
import type { CambioProgramado } from "@/types";

function redirectA(ruta: string): NextResponse {
  return NextResponse.redirect(new URL(ruta, appBaseUrl()));
}

type Resultado = { ok: boolean; error?: string; status?: number };

/** Cancela el cambio pendiente. No afecta el plan vigente ni los datos. */
async function cancelarCambio(
  uid: string,
  suscripcionId?: string
): Promise<Resultado> {
  const db = getAdminDb();
  const cambioRef = db.collection("cambiosProgramados").doc(uid);
  const snap = await cambioRef.get();
  if (!snap.exists) {
    return { ok: false, error: "No hay un cambio solicitado.", status: 404 };
  }
  const cambio = snap.data() as CambioProgramado;
  if (cambio.ownerId !== uid) {
    return { ok: false, error: "No podés cancelar este cambio.", status: 403 };
  }
  if (suscripcionId && cambio.suscripcionId !== suscripcionId) {
    return { ok: false, error: "Cambio no válido.", status: 409 };
  }
  if (cambio.estado === "aplicada") {
    return { ok: false, error: "Ese cambio ya fue aplicado.", status: 409 };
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
  await db.collection("suscripciones").doc(cambio.suscripcionId).update({
    "cambioPlan.estado": "cancelada",
    "cambioPlan.preapprovalAutorizada": false,
    actualizadoEn: ahora,
  });

  return { ok: true };
}

/** Cancela desde la app con el token del usuario. */
export async function POST(req: Request) {
  await connection();
  try {
    const { uid } = await verificarToken(req);
    const body = (await req.json().catch(() => ({}))) as {
      suscripcionId?: string;
    };
    const resultado = await cancelarCambio(uid, body.suscripcionId);
    if (!resultado.ok) {
      return NextResponse.json(
        { error: resultado.error ?? "No se pudo cancelar." },
        { status: resultado.status ?? 500 }
      );
    }
    return NextResponse.json({
      ok: true,
      mensaje: "Cambio cancelado. Tu plan actual sigue vigente.",
    });
  } catch (error: any) {
    console.error("Error cancelando cambio de plan:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo cancelar el cambio." },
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
      accion: "cancelar",
    };
    const token = url.searchParams.get("token") ?? "";

    if (!datos.uid || !verificarTokenCambioPlan(datos, token)) {
      return redirectA("/suscripciones?cambio=invalido");
    }

    const resultado = await cancelarCambio(datos.uid, datos.suscripcionId);
    if (!resultado.ok) {
      return redirectA(
        `/suscripciones?cambio=${
          resultado.status === 409 && resultado.error?.includes("aplicado")
            ? "ya_aplicado"
            : "invalido"
        }`
      );
    }
    return redirectA("/suscripciones?cambio=cancelada");
  } catch (error) {
    console.error("Error cancelando cambio de plan:", error);
    return redirectA("/suscripciones?cambio=error");
  }
}
