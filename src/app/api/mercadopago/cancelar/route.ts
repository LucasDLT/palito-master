import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { getMp } from "@/lib/mp";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { preapprovalId, suscripcionId } = body as { preapprovalId?: string; suscripcionId?: string };

    if (!preapprovalId && !suscripcionId) {
      return NextResponse.json({ error: "Falta preapprovalId o suscripcionId." }, { status: 400 });
    }

    if (preapprovalId) {
      const { preapproval } = getMp();
      try {
        await preapproval.update({ id: preapprovalId, body: { status: "cancelled" } });
      } catch (e) {
        // si ya estaba cancelada en MP, seguimos igual a reflejar en Firestore
        console.warn("No se pudo cancelar en MP (puede estar ya cancelada):", e);
      }
    }

    if (suscripcionId) {
      const db = getAdminDb();
      await db.collection("suscripciones").doc(suscripcionId).set(
        {
          estado: "cancelada",
          fechaCancelacion: new Date().toISOString(),
          enPeriodoPrueba: false,
          actualizadoEn: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error cancelando preapproval:", error);
    return NextResponse.json({ error: error.message || "No se pudo cancelar la suscripción." }, { status: 500 });
  }
}
