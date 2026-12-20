import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import type { AvisoRenovacion } from "@/types";

/** Avisos internos de la cuenta madre (reglas: solo ownerId o superadmin). */
export async function obtenerAvisosRenovacion(
  ownerId: string
): Promise<AvisoRenovacion[]> {
  if (!db) return [];
  const q = query(
    collection(db, "notificaciones"),
    where("ownerId", "==", ownerId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...(d.data() as Omit<AvisoRenovacion, "id">) }))
    .filter((a) => a.tipo === "renovacion")
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
}
