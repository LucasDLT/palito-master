"use client";

import { useCallback } from "react";
import { useSuscripcion } from "./suscripciones-store";
import { useAuth } from "./auth";
import type { AccesoPremium } from "@/types";

/** Hook que verifica si el usuario logueado tiene acceso premium. */
export function useRequierePremium(): {
  tieneAcceso: boolean;
  motivo: AccesoPremium["motivo"];
  suscripcion: AccesoPremium["suscripcion"];
  loading: boolean;
} {
  const { user } = useAuth();
  const { verificarAccesoEfectivo, loading } = useSuscripcion();

  const acceso = useCallback((): AccesoPremium => {
    if (!user) {
      return { tieneAcceso: false, motivo: "sin_acceso", suscripcion: null };
    }
    return verificarAccesoEfectivo(user.email ?? "");
  }, [user, verificarAccesoEfectivo]);

  const estado = acceso();

  return {
    tieneAcceso: estado.tieneAcceso,
    motivo: estado.motivo,
    suscripcion: estado.suscripcion ?? null,
    loading,
  };
}

/** Mensaje amigable según el motivo de falta de acceso. */
export function mensajeSinPremium(motivo: AccesoPremium["motivo"]): string {
  switch (motivo) {
    case "premium_gratis":
      return "Ya tenés acceso Premium.";
    case "suscripcion_activa":
      return "Tu suscripción está activa.";
    case "sin_acceso":
    default:
      return "Esta función requiere iniciar sesión con un correo verificado y una suscripción Premium. Podés activarla desde el menú de usuario.";
  }
}