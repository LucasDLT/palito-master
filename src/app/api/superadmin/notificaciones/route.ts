import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarSuperadmin } from "@/lib/auth-server";

interface Notificacion {
  id: string;
  ownerId: string | null;
  sucursalId: string | null;
  sucursalNombre: string;
  titulo: string;
  detalle: string;
  fecha: string;
  tipo: "evento" | "extra" | "invitacion" | "suscripcion";
  leido: boolean;
  leidoEn?: string | null;
}

const TITULO_EVENTO: Record<string, string> = {
  partida_agregada: "Nueva partida",
  partida_activada: "Partida activada",
  partida_agotada: "Partida agotada",
  partida_reiniciada: "Partida reiniciada",
  periodo_cerrado: "Período cerrado",
  helado_editado: "Helado editado",
  venta_modificada: "Venta modificada",
  venta_anulada: "Venta anulada",
};

/** Lectura de notificaciones derivadas + estado de lectura persistido. */
export async function GET(req: Request) {
  await connection();
  try {
    await verificarSuperadmin(req);
    const db = getAdminDb();
    const [
      leidasSnap,
      sucursalesSnap,
      eventosSnap,
      addonsSnap,
      suscripcionesSnap,
    ] = await Promise.all([
      db.collection("notificacionesSuperadmin").get(),
      db.collection("sucursales").get(),
      db.collection("eventos").orderBy("fecha", "desc").limit(200).get(),
      db.collection("addons").get(),
      db.collection("suscripciones").get(),
    ]);

    const leidas = new Map(
      leidasSnap.docs.map((d) => [d.id, d.data() as { leido?: boolean; leidoEn?: string }])
    );

    const sucursales = sucursalesSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    }));
    const sucursalDeCuenta = new Map<string, string>();
    const sucursalDeOwner = new Map<string, string>();
    sucursales.forEach((s: any) => {
      if (s.cuentaUid) sucursalDeCuenta.set(s.cuentaUid, s.nombre ?? "Sucursal");
      if (s.ownerId && !sucursalDeOwner.has(s.ownerId)) {
        sucursalDeOwner.set(s.ownerId, s.nombre ?? "Sucursal");
      }
    });

    function ubicacion(ownerId: string | null, cuentaUid?: string | null) {
      if (cuentaUid && sucursalDeCuenta.has(cuentaUid)) {
        return {
          sucursalId: cuentaUid,
          sucursalNombre: sucursalDeCuenta.get(cuentaUid)!,
        };
      }
      if (ownerId && sucursalDeOwner.has(ownerId)) {
        return {
          sucursalId: ownerId,
          sucursalNombre: sucursalDeOwner.get(ownerId)!,
        };
      }
      return {
        sucursalId: ownerId,
        sucursalNombre: ownerId ? "Cuenta madre" : "Sin sucursal",
      };
    }

    function state(id: string) {
      const guardado = leidas.get(id);
      return {
        leido: guardado?.leido === true,
        leidoEn: guardado?.leidoEn ?? null,
      };
    }

    const ahora = Date.now();
    const notificaciones: Notificacion[] = [];

    eventosSnap.docs.forEach((d) => {
      const data = d.data();
      const ownerId = String(data?.ownerId ?? "") || null;
      const lugar = ubicacion(ownerId, ownerId);
      notificaciones.push({
        id: `evento-${d.id}`,
        ownerId,
        sucursalId: lugar.sucursalId,
        sucursalNombre: lugar.sucursalNombre,
        titulo: TITULO_EVENTO[String(data?.tipo ?? "")] ?? "Actividad registrada",
        detalle: String(data?.mensaje ?? "Sin detalle"),
        fecha: String(data?.fecha ?? new Date(0).toISOString()),
        tipo: "evento",
        ...state(`evento-${d.id}`),
      });
    });

    addonsSnap.docs.forEach((d) => {
      const data = d.data();
      if (data?.estado !== "pendiente") return;
      const ownerId = String(data?.ownerId ?? "") || null;
      const lugar = ubicacion(ownerId, null);
      notificaciones.push({
        id: `addon-${d.id}`,
        ownerId,
        sucursalId: lugar.sucursalId,
        sucursalNombre: lugar.sucursalNombre,
        titulo: "Sucursal extra pendiente",
        detalle: `${String(data?.nombre ?? "Extra")}: pago inicial ${
          data?.pagoInicialAprobado === true ? "aprobado" : "pendiente"
        }, recurrente ${
          data?.preapprovalAutorizada === true ? "autorizada" : "pendiente"
        }.`,
        fecha: String(data?.creadoEn ?? new Date(0).toISOString()),
        tipo: "extra",
        ...state(`addon-${d.id}`),
      });
    });

    sucursales.forEach((s: any) => {
      if (s.estadoInvitacion !== "pendiente") return;
      const lugar = ubicacion(s.ownerId ?? null, s.cuentaUid ?? null);
      notificaciones.push({
        id: `invitacion-${s.id}`,
        ownerId: s.ownerId ?? null,
        sucursalId: lugar.sucursalId,
        sucursalNombre: lugar.sucursalNombre,
        titulo: "Invitación pendiente",
        detalle: `${s.nombre ?? "Sucursal"} esperando a ${
          s.emailInvitado ?? "la cuenta invitada"
        }.`,
        fecha: String(s.creadoEn ?? new Date(0).toISOString()),
        tipo: "invitacion",
        ...state(`invitacion-${s.id}`),
      });
    });

    suscripcionesSnap.docs.forEach((d) => {
      const data = d.data();
      if (data?.estado !== "activa" || data?.esPremiumGratis === true) return;
      const fecha = new Date(String(data?.fechaProximoPago ?? "")).getTime();
      if (!Number.isFinite(fecha) || fecha - ahora > 7 * 86_400_000) return;
      const ownerId = String(data?.ownerId ?? "") || null;
      const lugar = ubicacion(ownerId, null);
      notificaciones.push({
        id: `suscripcion-${d.id}`,
        ownerId,
        sucursalId: lugar.sucursalId,
        sucursalNombre: lugar.sucursalNombre,
        titulo: "Premium por renovar",
        detalle: `${String(data?.plan ?? "plan")} · ${String(data?.email ?? "")} · ${data?.cambioPlan?.estado ?? "sin cambio"}`,
        fecha: String(data?.fechaProximoPago ?? new Date(0).toISOString()),
        tipo: "suscripcion",
        ...state(`suscripcion-${d.id}`),
      });
    });

    notificaciones.sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    );

    const mapa = new Map<string, {
      sucursalId: string | null;
      sucursalNombre: string;
      items: Notificacion[];
      noLeidas: number;
    }>();
    notificaciones.forEach((n) => {
      const clave = n.sucursalId ?? "sin-sucursal";
      const grupo = mapa.get(clave) ?? {
        sucursalId: n.sucursalId,
        sucursalNombre: n.sucursalNombre,
        items: [],
        noLeidas: 0,
      };
      grupo.items.push(n);
      if (!n.leido) grupo.noLeidas += 1;
      mapa.set(clave, grupo);
    });

    return NextResponse.json({
      ok: true,
      grupos: [...mapa.values()],
      notificaciones,
      totalNoLeidas: notificaciones.filter((n) => !n.leido).length,
      actualizadoEn: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Error en notificaciones de superadmin:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudieron leer las notificaciones." },
      { status: error?.message?.includes("superadmin") ? 403 : 500 }
    );
  }
}

/** Cambia solo el estado de lectura; no responde ni interviene en los datos. */
export async function POST(req: Request) {
  try {
    const { uid } = await verificarSuperadmin(req);
    const body = (await req.json()) as { ids?: string[] };
    const ids = Array.isArray(body.ids)
      ? body.ids
          .filter((id): id is string => typeof id === "string")
          .slice(0, 200)
      : [];
    if (ids.length === 0) {
      return NextResponse.json({ error: "Faltan notificaciones." }, { status: 400 });
    }

    const db = getAdminDb();
    const ahora = new Date().toISOString();
    for (let i = 0; i < ids.length; i += 400) {
      const batch = db.batch();
      ids.slice(i, i + 400).forEach((id) => {
        batch.set(
          db.collection("notificacionesSuperadmin").doc(id),
          { leido: true, leidoEn: ahora, leidoPor: uid, actualizadoEn: ahora },
          { merge: true }
        );
      });
      await batch.commit();
    }

    return NextResponse.json({ ok: true, marcadas: ids.length });
  } catch (error: any) {
    console.error("Error marcando notificaciones:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudieron marcar como leídas." },
      { status: error?.message?.includes("superadmin") ? 403 : 500 }
    );
  }
}
