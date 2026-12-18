"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth, mensajeAmigable } from "./auth";
import {
  listarSucursalesDeMadreFirestore,
  obtenerSucursalFirestore,
  crearSucursalFirestore,
  actualizarSucursalFirestore,
  eliminarSucursalFirestore,
} from "./sucursales-firestore";
import {
  aceptarInvitacionFirestore,
  listarInvitacionesPendientesFirestore,
} from "./perfiles";
import type { SlotSucursal, Sucursal } from "@/types";

interface NuevaSucursalInput {
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  emailInvitado?: string | null;
  slotTipo?: SlotSucursal;
  addonId?: string | null;
}

interface SucursalesContextValue {
  /** Madre: todas las suyas. Hija: solo la vinculada. Superadmin: vacío. */
  sucursales: Sucursal[];
  /** Invitaciones pendientes para el correo del usuario (no vinculado). */
  invitaciones: Sucursal[];
  miSucursal: Sucursal | null;
  loading: boolean;
  error: string | null;
  crear: (input: NuevaSucursalInput) => Promise<Sucursal | null>;
  actualizar: (id: string, cambios: Partial<Sucursal>) => Promise<void>;
  eliminar: (id: string) => Promise<void>;
  aceptarInvitacion: (sucursal: Sucursal) => Promise<void>;
  recargar: () => Promise<void>;
}

const SucursalesContext = createContext<SucursalesContextValue | null>(null);

export function SucursalesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, perfil, rol, refreshPerfil } = useAuth();
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [invitaciones, setInvitaciones] = useState<Sucursal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const madreUid = perfil?.madreUid ?? null;
  const sucursalId = perfil?.sucursalId ?? null;

  const cargar = useCallback(async () => {
    if (!user || rol === "superadmin") {
      setSucursales([]);
      setInvitaciones([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      if (rol === "sucursal") {
        const propia = sucursalId
          ? await obtenerSucursalFirestore(sucursalId)
          : null;
        setSucursales(propia ? [propia] : []);
        setInvitaciones([]);
      } else {
        const [propias, pendientes] = await Promise.all([
          listarSucursalesDeMadreFirestore(user.uid),
          user.email
            ? listarInvitacionesPendientesFirestore(user.email)
            : Promise.resolve([]),
        ]);
        setSucursales(propias);
        setInvitaciones(pendientes);
      }
    } catch (err) {
      setError(mensajeAmigable(err));
    } finally {
      setLoading(false);
    }
  }, [user, rol, madreUid, sucursalId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const crear = useCallback(
    async (input: NuevaSucursalInput) => {
      if (!user) {
        setError("Iniciá sesión para crear sucursales.");
        return null;
      }
      if (rol === "sucursal") {
        setError("Una sucursal no puede crear otras sucursales.");
        return null;
      }
      try {
        const creada = await crearSucursalFirestore({
          ...input,
          ownerId: user.uid,
        });
        setSucursales((prev) => [creada, ...prev]);
        return creada;
      } catch (err) {
        setError(mensajeAmigable(err));
        return null;
      }
    },
    [user, rol]
  );

  const actualizar = useCallback(
    async (id: string, cambios: Partial<Sucursal>) => {
      if (rol === "sucursal") {
        setError("Las sucursales solo pueden ser administradas por la madre.");
        return;
      }
      try {
        await actualizarSucursalFirestore(id, cambios);
        setSucursales((prev) =>
          prev.map((s) => (s.id === id ? { ...s, ...cambios } : s))
        );
      } catch (err) {
        setError(mensajeAmigable(err));
      }
    },
    [rol]
  );

  const eliminar = useCallback(
    async (id: string) => {
      if (rol === "sucursal") {
        setError("Las sucursales solo pueden ser administradas por la madre.");
        return;
      }
      try {
        await eliminarSucursalFirestore(id);
        setSucursales((prev) => prev.filter((s) => s.id !== id));
      } catch (err) {
        setError(mensajeAmigable(err));
      }
    },
    [rol]
  );

  const aceptarInvitacion = useCallback(
    async (sucursal: Sucursal) => {
      if (!user || !sucursal.ownerId) {
        setError("No se pudo aceptar la invitación.");
        return;
      }
      try {
        await aceptarInvitacionFirestore({
          uid: user.uid,
          email: user.email ?? "",
          nombre: user.displayName ?? null,
          sucursalId: sucursal.id,
          madreUid: sucursal.ownerId,
        });
        setInvitaciones((prev) => prev.filter((s) => s.id !== sucursal.id));
        setSucursales([
          {
            ...sucursal,
            cuentaUid: user.uid,
            estadoInvitacion: "vinculada",
          },
        ]);
        await refreshPerfil();
      } catch (err) {
        setError(mensajeAmigable(err));
      }
    },
    [user, refreshPerfil]
  );

  const value = useMemo<SucursalesContextValue>(
    () => ({
      sucursales,
      invitaciones,
      miSucursal: rol === "sucursal" ? (sucursales[0] ?? null) : null,
      loading,
      error,
      crear,
      actualizar,
      eliminar,
      aceptarInvitacion,
      recargar: cargar,
    }),
    [
      sucursales,
      invitaciones,
      rol,
      loading,
      error,
      crear,
      actualizar,
      eliminar,
      aceptarInvitacion,
      cargar,
    ]
  );

  return (
    <SucursalesContext.Provider value={value}>
      {children}
    </SucursalesContext.Provider>
  );
}

export function useSucursales() {
  const ctx = useContext(SucursalesContext);
  if (!ctx) {
    throw new Error("useSucursales debe usarse dentro de SucursalesProvider");
  }
  return ctx;
}
