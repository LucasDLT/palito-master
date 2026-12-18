import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarSuperadmin } from "@/lib/auth-server";
import { suscripcionVigente } from "@/lib/limites";
import type { Sucursal, Suscripcion } from "@/types";

interface Conteos {
  helados: number;
  partidas: number;
  ventas: number;
  eventos: number;
  periodos: number;
}

const COLECCIONES: (keyof Conteos)[] = [
  "helados",
  "partidas",
  "ventas",
  "eventos",
  "periodos",
];

/** Solo lectura: devuelve el estado global sin exponer escrituras. */
export async function GET(req: Request) {
  await connection();
  try {
    await verificarSuperadmin(req);
    const db = getAdminDb();

    const [sucursalesSnap, usuariosSnap, suscripcionesSnap, addonsSnap, ...datosSnaps] =
      await Promise.all([
        db.collection("sucursales").get(),
        db.collection("usuarios").get(),
        db.collection("suscripciones").get(),
        db.collection("addons").get(),
        ...COLECCIONES.map((nombre) => db.collection(nombre).get()),
      ]);

    const usuarios = new Map<
      string,
      { email: string | null; rol: string; madreUid?: string | null; accesoHabilitado?: boolean | null }
    >();
    usuariosSnap.docs.forEach((d) => {
      const data = d.data();
      usuarios.set(d.id, {
        email: data?.email ?? null,
        rol: String(data?.rol ?? "madre"),
        madreUid: data?.madreUid ?? null,
        accesoHabilitado: data?.accesoHabilitado ?? null,
      });
    });

    const suscripcionesPorOwner = new Map<string, Suscripcion[]>();
    suscripcionesSnap.docs.forEach((d) => {
      const sus = { id: d.id, ...d.data() } as Suscripcion;
      if (!sus.ownerId) return;
      const lista = suscripcionesPorOwner.get(sus.ownerId) ?? [];
      lista.push(sus);
      suscripcionesPorOwner.set(sus.ownerId, lista);
    });

    const addonesPorOwner = new Map<string, number>();
    addonsSnap.docs.forEach((d) => {
      const ownerId = String(d.data()?.ownerId ?? "");
      if (!ownerId) return;
      addonesPorOwner.set(ownerId, (addonesPorOwner.get(ownerId) ?? 0) + 1);
    });

    const conteosPorOwner = new Map<string, Conteos>();
    datosSnaps.forEach((snap, indice) => {
      const clave = COLECCIONES[indice];
      snap.docs.forEach((d) => {
        const ownerId = String(d.data()?.ownerId ?? "");
        if (!ownerId) return;
        const conteo = conteosPorOwner.get(ownerId) ?? {
          helados: 0,
          partidas: 0,
          ventas: 0,
          eventos: 0,
          periodos: 0,
        };
        conteo[clave] += 1;
        conteosPorOwner.set(ownerId, conteo);
      });
    });

    const sucursales = sucursalesSnap.docs.map((d) => {
      const sucursal = { id: d.id, ...d.data() } as Sucursal;
      const ownerId = sucursal.ownerId ?? "";
      const cuentaUid = sucursal.cuentaUid ?? ownerId;
      const madre = usuarios.get(ownerId);
      const hija = sucursal.cuentaUid
        ? usuarios.get(sucursal.cuentaUid)
        : null;
      const suscripcion = suscripcionVigente(
        suscripcionesPorOwner.get(ownerId) ?? []
      );
      const conteo: Conteos = conteosPorOwner.get(cuentaUid) ?? {
        helados: 0,
        partidas: 0,
        ventas: 0,
        eventos: 0,
        periodos: 0,
      };

      return {
        ...sucursal,
        ownerEmail: madre?.email ?? null,
        cuentaEmail: hija?.email ?? null,
        cuentaUid,
        plan: suscripcion?.plan ?? null,
        suscripcionEstado: suscripcion?.estado ?? "sin_suscripcion",
        premiumGratis: suscripcion?.esPremiumGratis === true,
        accesoHabilitado: sucursal.cuentaUid
          ? hija?.accesoHabilitado ?? null
          : null,
        extras: addonesPorOwner.get(ownerId) ?? 0,
        conteo,
      };
    });

    return NextResponse.json({
      ok: true,
      sucursales,
      totales: {
        sucursales: sucursales.length,
        activas: sucursales.filter((s) => s.activo).length,
        invitacionesPendientes: sucursales.filter(
          (s) => s.estadoInvitacion === "pendiente"
        ).length,
        extras: sucursales.filter((s) => s.slotTipo === "extra").length,
      },
      actualizadoEn: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Error en datos de superadmin:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudieron leer los datos." },
      { status: error?.message?.includes("superadmin") ? 403 : 500 }
    );
  }
}
