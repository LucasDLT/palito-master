import { getAdminDb } from "./firebase-admin";
import { suscripcionVigente } from "./limites";
import type { Addon, Sucursal, Suscripcion } from "@/types";

type Db = ReturnType<typeof getAdminDb>;

/**
 * Las hijas entran en modo solo lectura cuando la madre pierde Premium.
 * Nunca borramos datos: solo cambiamos el flag del perfil.
 */
export async function sincronizarAccesosHijos(
  db: Db,
  madreUid: string,
  habilitado: boolean
): Promise<void> {
  const snap = await db
    .collection("usuarios")
    .where("madreUid", "==", madreUid)
    .get();

  const ahora = new Date().toISOString();
  const writes = snap.docs
    .filter((d) => d.data()?.rol === "sucursal")
    .map((d) =>
      d.ref.update({
        accesoHabilitado: habilitado,
        actualizadoEn: ahora,
      })
    );
  await Promise.all(writes);
}

/** Recalcula el acceso de las hijas a partir de la suscripción de la madre. */
export async function sincronizarAccesoPorMadre(
  db: Db,
  madreUid: string
): Promise<boolean> {
  const snap = await db
    .collection("suscripciones")
    .where("ownerId", "==", madreUid)
    .get();
  const lista = snap.docs.map(
    (d) => ({ id: d.id, ...d.data() } as Suscripcion)
  );
  const habilitado = !!suscripcionVigente(lista);
  await sincronizarAccesosHijos(db, madreUid, habilitado);
  return habilitado;
}

/**
 * Activa el add-on y crea la sucursal vinculada una sola vez.
 * El acceso de la madre se conserva: la hija hereda el Premium de la madre.
 */
export async function activarAddon(
  db: Db,
  addonId: string
): Promise<string | null> {
  const addonRef = db.collection("addons").doc(addonId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(addonRef);
    if (!snap.exists) return null;
    const addon = snap.data() as Addon;
    const ahora = new Date().toISOString();

    let sucursalId = addon.sucursalId ?? null;
    if (!sucursalId) {
      const sucursalRef = db.collection("sucursales").doc();
      const sucursal: Sucursal = {
        id: sucursalRef.id,
        ownerId: addon.ownerId,
        nombre: addon.nombre,
        direccion: addon.direccion ?? null,
        ciudad: addon.ciudad ?? null,
        activo: true,
        creadoEn: ahora,
        emailInvitado: addon.emailInvitado ?? null,
        cuentaUid: null,
        estadoInvitacion: "pendiente",
        slotTipo: "extra",
        addonId: addon.id,
        accesoHasta: null,
        actualizadoEn: ahora,
      };
      tx.set(sucursalRef, sucursal);
      sucursalId = sucursalRef.id;
    } else {
      const sucursalRef = db.collection("sucursales").doc(sucursalId);
      const sucursalSnap = await tx.get(sucursalRef);
      if (sucursalSnap.exists) {
        tx.update(sucursalRef, { activo: true, accesoHasta: null, actualizadoEn: ahora });
      }
    }

    tx.update(addonRef, {
      estado: "activa",
      sucursalId,
      accesoHasta: null,
      motivoCancelacion: null,
      actualizadoEn: ahora,
    });
    return sucursalId;
  });
}

/**
 * Una extra cancelada sigue activa hasta accesoHasta. Después pasa a lectura
 * sin borrar sus datos; la madre puede conservar el plan normal.
 */
export async function sincronizarAccesosPorSucursal(
  db: Db,
  sucursalId: string
): Promise<boolean> {
  const sucSnap = await db.collection("sucursales").doc(sucursalId).get();
  if (!sucSnap.exists) return false;
  const sucursal = sucSnap.data() as Sucursal;
  const ahora = Date.now();
  const habilitado =
    sucursal.activo === true &&
    (!sucursal.accesoHasta || new Date(sucursal.accesoHasta).getTime() > ahora);

  const perfiles = await db
    .collection("usuarios")
    .where("sucursalId", "==", sucursalId)
    .get();
  const actualizadoEn = new Date().toISOString();
  await Promise.all(
    perfiles.docs
      .filter((d) => d.data()?.rol === "sucursal")
      .map((d) =>
        d.ref.update({ accesoHabilitado: habilitado, actualizadoEn })
      )
  );
  return habilitado;
}

/** Cancela un add-on conservando la sucursal hasta su fecha de acceso. */
export async function cancelarAddon(
  db: Db,
  addon: Addon,
  motivo: NonNullable<Addon["motivoCancelacion"]>
): Promise<void> {
  if (addon.estado === "cancelada") return;
  const ahora = new Date().toISOString();
  await db.collection("addons").doc(addon.id).update({
    estado: "cancelada",
    motivoCancelacion: motivo,
    accesoHasta: motivo === "incluida_en_plan" ? null : addon.fechaProximoPago ?? ahora,
    actualizadoEn: ahora,
  });

  if (!addon.sucursalId || motivo === "incluida_en_plan") return;
  await db
    .collection("sucursales")
    .doc(addon.sucursalId)
    .update({
      accesoHasta: addon.fechaProximoPago ?? ahora,
      actualizadoEn: ahora,
    });
}
