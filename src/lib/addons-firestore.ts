"use client";

import { collection, getDoc, getDocs, doc, query, where } from "firebase/firestore";
import { db } from "./firebase";
import type { Addon } from "@/types";

const COLECCION = "addons";

export async function listarAddonsFirestore(
  ownerId: string
): Promise<Addon[]> {
  if (!db) return [];
  const q = query(collection(db, COLECCION), where("ownerId", "==", ownerId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Addon));
}

export async function obtenerAddonFirestore(
  addonId: string
): Promise<Addon | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, COLECCION, addonId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Addon) : null;
}
