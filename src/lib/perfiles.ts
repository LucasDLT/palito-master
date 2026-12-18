"use client";

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
  collection,
  query,
  where,
  getDocs,
  type DocumentData,
} from "firebase/firestore";
import { db } from "./firebase";
import type { PerfilUsuario, RolUsuario, Sucursal } from "@/types";

const COLECCION_USUARIOS = "usuarios";
const COLECCION_SUCURSALES = "sucursales";

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

function desdeDoc(uid: string, data: DocumentData): PerfilUsuario {
  return {
    uid,
    email: String(data.email ?? ""),
    nombre: data.nombre ?? null,
    rol: (data.rol ?? "madre") as RolUsuario,
    madreUid: data.madreUid ?? null,
    sucursalId: data.sucursalId ?? null,
    creadoEn: String(data.creadoEn ?? ""),
    actualizadoEn: data.actualizadoEn ?? null,
    accesoHabilitado:
      typeof data.accesoHabilitado === "boolean" ? data.accesoHabilitado : true,
  };
}

/** Lee el perfil de un usuario. Devuelve null si no existe o no hay Firestore. */
export async function obtenerPerfilFirestore(
  uid: string
): Promise<PerfilUsuario | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, COLECCION_USUARIOS, uid));
  return snap.exists() ? desdeDoc(uid, snap.data()) : null;
}

/**
 * Crea el perfil por defecto ("madre") si todavía no existe.
 * Nunca sobrescribe un rol ya asignado (por ejemplo "sucursal" o "superadmin").
 */
export async function asegurarPerfilFirestore({
  uid,
  email,
  nombre,
}: {
  uid: string;
  email: string;
  nombre?: string | null;
}): Promise<PerfilUsuario> {
  if (!db) {
    return {
      uid,
      email: normalizarEmail(email),
      nombre: nombre ?? null,
      rol: "madre",
      madreUid: null,
      sucursalId: null,
      creadoEn: new Date().toISOString(),
      accesoHabilitado: true,
    };
  }

  const ref = doc(db, COLECCION_USUARIOS, uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return desdeDoc(uid, snap.data());

  const perfil: PerfilUsuario = {
    uid,
    email: normalizarEmail(email),
    nombre: nombre ?? null,
    rol: "madre",
    madreUid: null,
    sucursalId: null,
    creadoEn: new Date().toISOString(),
    actualizadoEn: null,
    accesoHabilitado: true,
  };
  await setDoc(ref, { ...perfil });
  return perfil;
}

/**
 * Acepta una invitación: convierte al usuario en "sucursal" y vincula la
 * sucursal en un único batch atómico. Las reglas validan que el correo
 * invitado coincida con el correo verificado del usuario.
 */
export async function aceptarInvitacionFirestore({
  uid,
  email,
  nombre,
  sucursalId,
  madreUid,
}: {
  uid: string;
  email: string;
  nombre?: string | null;
  sucursalId: string;
  madreUid: string;
}): Promise<PerfilUsuario> {
  if (!db) throw new Error("Firestore no está disponible.");

  const perfil: PerfilUsuario = {
    uid,
    email: normalizarEmail(email),
    nombre: nombre ?? null,
    rol: "sucursal",
    madreUid,
    sucursalId,
    creadoEn: new Date().toISOString(),
    actualizadoEn: null,
    accesoHabilitado: true,
  };

  // Si el usuario ya entró antes, tiene perfil "madre" creado por defecto;
  // en ese caso hacemos update (la regla permite solo esa transición).
  const perfilRef = doc(db, COLECCION_USUARIOS, uid);
  const snap = await getDoc(perfilRef);

  const batch = writeBatch(db);
  if (snap.exists()) {
    batch.update(perfilRef, {
      rol: "sucursal",
      madreUid,
      sucursalId,
      accesoHabilitado: true,
      actualizadoEn: new Date().toISOString(),
    });
  } else {
    batch.set(perfilRef, { ...perfil });
  }
  batch.update(doc(db, COLECCION_SUCURSALES, sucursalId), {
    cuentaUid: uid,
    estadoInvitacion: "vinculada",
    actualizadoEn: new Date().toISOString(),
  });
  await batch.commit();
  return perfil;
}

/** Invitaciones pendientes para el correo del usuario actual. */
export async function listarInvitacionesPendientesFirestore(
  email: string
): Promise<Sucursal[]> {
  if (!db) return [];
  const q = query(
    collection(db, COLECCION_SUCURSALES),
    where("emailInvitado", "==", normalizarEmail(email)),
    where("estadoInvitacion", "==", "pendiente")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Sucursal));
}

/** Actualiza el nombre del perfil propio (único campo editable por el usuario). */
export async function actualizarNombrePerfilFirestore(
  uid: string,
  nombre: string
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, COLECCION_USUARIOS, uid), {
    nombre: nombre.trim() || null,
    actualizadoEn: new Date().toISOString(),
  });
}
