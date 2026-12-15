import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { db } from "./firebase";
import type { Suscripcion, PagoMP, MetodoPagoGuardado } from "@/types";
import { nuevoId } from "./suscripciones";

const COLECCIONES = {
  suscripciones: "suscripciones",
  pagos: "pagos",
  metodosPago: "metodos_pago",
} as const;

export async function crearSuscripcionFirestore(
  suscripcion: Omit<Suscripcion, "id"> & { id?: string }
): Promise<Suscripcion> {
  if (!db) throw new Error("Firestore no está disponible.");
  const id = suscripcion.id ?? nuevoId("suscripcion");
  const ref = doc(db, COLECCIONES.suscripciones, id);
  const datos: DocumentData = { ...suscripcion, id };
  await setDoc(ref, datos);
  return { id, ...suscripcion } as Suscripcion;
}

/** Obtiene suscripciones por ownerId (compatible con reglas). */
export async function obtenerSuscripcionesFirestore(ownerId: string): Promise<Suscripcion[]> {
  if (!db) throw new Error("Firestore no está disponible.");
  const q = query(collection(db, COLECCIONES.suscripciones), where("ownerId", "==", ownerId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Suscripcion, "id">) }));
}

export async function obtenerSuscripcionPorIdFirestore(id: string): Promise<Suscripcion | null> {
  if (!db) throw new Error("Firestore no está disponible.");
  const ref = doc(db, COLECCIONES.suscripciones, id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<Suscripcion, "id">) };
}

export async function actualizarSuscripcionFirestore(
  id: string,
  parcial: Partial<Pick<Suscripcion, "estado" | "fechaProximoPago" | "fechaCancelacion" | "mercadoPagoCustomerId" | "mercadoPagoPreapprovalId" | "enPeriodoPrueba" | "precio" | "plan">>
): Promise<void> {
  if (!db) throw new Error("Firestore no está disponible.");
  await updateDoc(doc(db, COLECCIONES.suscripciones, id), parcial as DocumentData);
}

export async function registrarPagoFirestore(pago: Omit<PagoMP, "id"> & { id?: string }): Promise<PagoMP> {
  if (!db) throw new Error("Firestore no está disponible.");
  const id = pago.id ?? nuevoId("pago");
  const ref = doc(db, COLECCIONES.pagos, id);
  const datos: DocumentData = { ...pago, id };
  await setDoc(ref, datos);
  return { id, ...pago } as PagoMP;
}

export async function obtenerPagosDeSuscripcionFirestore(
  suscripcionId: string,
  ownerId: string
): Promise<PagoMP[]> {
  if (!db) throw new Error("Firestore no está disponible.");
  // Filtramos por ownerId para cumplir las reglas de Firestore (el query debe
  // estar acotado al dueño; filtrar solo por suscripcionId provoca permission-denied).
  const q = query(
    collection(db, COLECCIONES.pagos),
    where("ownerId", "==", ownerId),
    where("suscripcionId", "==", suscripcionId)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PagoMP, "id">) }));
}

export async function guardarMetodoPagoFirestore(
  metodo: Omit<MetodoPagoGuardado, "id"> & { id?: string }
): Promise<MetodoPagoGuardado> {
  if (!db) throw new Error("Firestore no está disponible.");
  const id = metodo.id ?? nuevoId("metodo");
  const ref = doc(db, COLECCIONES.metodosPago, id);
  const datos: DocumentData = { ...metodo, id };
  await setDoc(ref, datos);
  return { id, ...metodo } as MetodoPagoGuardado;
}

export async function obtenerMetodosPagoFirestore(ownerId: string): Promise<MetodoPagoGuardado[]> {
  if (!db) throw new Error("Firestore no está disponible.");
  const q = query(collection(db, COLECCIONES.metodosPago), where("ownerId", "==", ownerId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MetodoPagoGuardado, "id">) }));
}

export async function eliminarMetodoPagoFirestore(id: string): Promise<void> {
  if (!db) throw new Error("Firestore no está disponible.");
  await deleteDoc(doc(db, COLECCIONES.metodosPago, id));
}

export async function setMetodoPredeterminadoFirestore(ownerId: string, metodoId: string): Promise<void> {
  if (!db) throw new Error("Firestore no está disponible.");
  const batch = writeBatch(db);
  const metodos = await obtenerMetodosPagoFirestore(ownerId);
  for (const m of metodos) {
    if (m.esPredeterminado) {
      batch.update(doc(db, COLECCIONES.metodosPago, m.id), { esPredeterminado: false });
    }
  }
  batch.update(doc(db, COLECCIONES.metodosPago, metodoId), { esPredeterminado: true });
  await batch.commit();
}

export async function cancelarSuscripcionFirestore(id: string): Promise<void> {
  if (!db) throw new Error("Firestore no está disponible.");
  await updateDoc(doc(db, COLECCIONES.suscripciones, id), {
    estado: "cancelada",
    fechaCancelacion: new Date().toISOString(),
    enPeriodoPrueba: false,
  });
}
