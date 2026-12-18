"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { crearSucursalEnEstado } from "./sucursales";
import { normalizarEmail } from "./perfiles";
import type { SlotSucursal, Sucursal } from "@/types";

const COLECCION = "sucursales";

function desdeDoc(id: string, data: Record<string, unknown>): Sucursal {
  return { id, ...data } as Sucursal;
}

/** Todas las sucursales de una madre. */
export async function listarSucursalesDeMadreFirestore(
  ownerId: string
): Promise<Sucursal[]> {
  if (!db) return [];
  const q = query(
    collection(db, COLECCION),
    where("ownerId", "==", ownerId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => desdeDoc(d.id, d.data()));
}

export async function obtenerSucursalFirestore(
  sucursalId: string
): Promise<Sucursal | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, COLECCION, sucursalId));
  return snap.exists() ? desdeDoc(snap.id, snap.data()) : null;
}

/** Crea una sucursal en Firestore con su invitación inicial. */
export async function crearSucursalFirestore({
  ownerId,
  nombre,
  direccion,
  ciudad,
  emailInvitado,
  slotTipo = "incluido",
  addonId = null,
}: {
  ownerId: string;
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  emailInvitado?: string | null;
  slotTipo?: SlotSucursal;
  addonId?: string | null;
}): Promise<Sucursal> {
  if (!db) throw new Error("Firestore no está disponible.");

  const base = crearSucursalEnEstado({ nombre, direccion, ciudad });
  const datos: Sucursal = {
    ...base,
    ownerId,
    emailInvitado: emailInvitado ? normalizarEmail(emailInvitado) : null,
    cuentaUid: null,
    estadoInvitacion: "pendiente",
    slotTipo,
    addonId,
    accesoHasta: null,
    actualizadoEn: null,
  };

  const ref = await addDoc(collection(db, COLECCION), { ...datos });
  return { ...datos, id: ref.id };
}

export async function actualizarSucursalFirestore(
  sucursalId: string,
  cambios: Partial<Sucursal>
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, COLECCION, sucursalId), {
    ...cambios,
    actualizadoEn: new Date().toISOString(),
  });
}

export async function eliminarSucursalFirestore(
  sucursalId: string
): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, COLECCION, sucursalId));
}
