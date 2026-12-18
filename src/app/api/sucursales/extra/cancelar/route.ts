import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import { getMp } from "@/lib/mp";
import { cancelarAddon } from "@/lib/acceso-sucursales";
import type { Addon } from "@/types";

/** Cancela el add-on. La sucursal sigue activa hasta accesoHasta. */
export async function POST(req: Request) {
  try {
    const { uid } = await verificarToken(req);
    const body = (await req.json()) as { addonId?: string };
    if (!body.addonId) {
      return NextResponse.json({ error: "Falta addonId." }, { status: 400 });
    }

    const db = getAdminDb();
    const addonRef = db.collection("addons").doc(body.addonId);
    const snap = await addonRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "El add-on no existe." }, { status: 404 });
    }
    const addon = snap.data() as Addon;
    if (addon.ownerId !== uid) {
      return NextResponse.json({ error: "No es tu add-on." }, { status: 403 });
    }
    if (addon.estado === "cancelada") {
      return NextResponse.json({ received: true, idempotent: true });
    }

    if (addon.mercadoPagoPreapprovalId) {
      const { preapproval } = getMp();
      try {
        await preapproval.update({
          id: addon.mercadoPagoPreapprovalId,
          body: { status: "cancelled" },
        });
      } catch (error) {
        console.warn("No se pudo cancelar en MP (puede estar ya cancelada):", error);
      }
    }

    await cancelarAddon(db, addon, "usuario");
    const accesoHasta = addon.fechaProximoPago ?? new Date().toISOString();

    return NextResponse.json({ received: true, accesoHasta });
  } catch (error: any) {
    console.error("Error cancelando add-on:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo cancelar el add-on." },
      { status: 500 }
    );
  }
}
