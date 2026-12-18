import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarSuperadmin } from "@/lib/auth-server";

const COLECCIONES = [
  "usuarios",
  "suscripciones",
  "pagos",
  "sucursales",
  "addons",
  "cambiosProgramados",
  "notificaciones",
  "notificacionesSuperadmin",
  "contactos",
  "helados",
  "partidas",
  "ventas",
  "eventos",
  "periodos",
  "personalizacion",
];

/** Backup técnico oculto: solo responde JSON a un superadmin verificado. */
export async function GET(req: Request) {
  await connection();
  try {
    await verificarSuperadmin(req);
    const db = getAdminDb();
    const snaps = await Promise.all(
      COLECCIONES.map((nombre) => db.collection(nombre).get())
    );
    const respuesta: Record<string, unknown> = {
      formato: "palitomaster-backup-v1",
      exportadoEn: new Date().toISOString(),
    };
    COLECCIONES.forEach((nombre, indice) => {
      respuesta[nombre] = snaps[indice].docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
    });
    return NextResponse.json(respuesta, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: any) {
    console.error("Error en backup de superadmin:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo generar el backup." },
      { status: error?.message?.includes("superadmin") ? 403 : 500 }
    );
  }
}
