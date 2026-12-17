import { doc, getDoc, setDoc, type DocumentData } from "firebase/firestore";
import { db } from "./firebase";

const COLECCION = "personalizacion";

export type TemaGuardado = {
  primario: string;
  secundario: string;
};

function esHexValido(color: unknown): color is string {
  return typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color);
}

/** Lee el tema guardado de un dueño. Devuelve null si no existe o es inválido. */
export async function obtenerTemaFirestore(ownerId: string): Promise<TemaGuardado | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, COLECCION, ownerId));
  if (!snap.exists()) return null;

  const data = snap.data() as DocumentData;
  if (!esHexValido(data.primario) || !esHexValido(data.secundario)) return null;

  return {
    primario: data.primario.toLowerCase(),
    secundario: data.secundario.toLowerCase(),
  };
}

/** Guarda (o crea) el tema del dueño. La regla exige ownerId == id del doc. */
export async function guardarTemaFirestore(
  ownerId: string,
  colores: TemaGuardado
): Promise<void> {
  if (!db) throw new Error("Firestore no está disponible.");
  if (!esHexValido(colores.primario) || !esHexValido(colores.secundario)) {
    throw new Error("Los colores deben ser valores hexadecimales válidos.");
  }

  const datos: DocumentData = {
    ownerId,
    primario: colores.primario.toLowerCase(),
    secundario: colores.secundario.toLowerCase(),
    actualizadoEn: new Date().toISOString(),
  };

  await setDoc(doc(db, COLECCION, ownerId), datos, { merge: true });
}
