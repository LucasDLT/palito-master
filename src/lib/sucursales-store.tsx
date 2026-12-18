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
import { listarAddonsFirestore } from "./addons-firestore";
import type { Addon, SlotSucursal, Sucursal } from "@/types";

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
  /** Add-ons de sucursal extra de la madre. */
  addons: Addon[];
  miSucursal: Sucursal | null;
  loading: boolean;
  error: string | null;
  crear: (input: NuevaSucursalInput) => Promise<Sucursal | null>;
  actualizar: (id: string, cambios: Partial<Sucursal>) => Promise<void>;
  eliminar: (id: string) => Promise<void>;
  aceptarInvitacion: (sucursal: Sucursal) => Promise<void>;
  crearExtra: (input: NuevaSucursalInput) => Promise<{
    initPoint: string | null;
    initPointRecurrente: string | null;
    sinPago: boolean;
    proporcional?: number;
    fechaProximoPago?: string;
    mensaje?: string;
  } | null>;
  cancelarExtra: (addonId: string) => Promise<void>;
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
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const madreUid = perfil?.madreUid ?? null;
  const sucursalId = perfil?.sucursalId ?? null;

  const cargar = useCallback(async () => {
    if (!user || rol === "superadmin") {
      setSucursales([]);
      setInvitaciones([]);
      setAddons([]);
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
        setAddons([]);
      } else {
        const [propias, pendientes, listaAddons] = await Promise.all([
          listarSucursalesDeMadreFirestore(user.uid),
          user.email
            ? listarInvitacionesPendientesFirestore(user.email)
            : Promise.resolve([]),
          listarAddonsFirestore(user.uid),
        ]);
        setSucursales(propias);
        setInvitaciones(pendientes);
        setAddons(listaAddons);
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

  const crearExtra = useCallback(
    async (input: NuevaSucursalInput) => {
      if (!user) {
        setError("Iniciá sesión para agregar una sucursal extra.");
        return null;
      }
      try {
        const token = await user.getIdToken();
        const resp = await fetch("/api/sucursales/extra", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            nombre: input.nombre,
            direccion: input.direccion ?? null,
            ciudad: input.ciudad ?? null,
            emailInvitado: input.emailInvitado ?? null,
          }),
        });
        const data = (await resp.json()) as {
          error?: string;
          initPoint?: string | null;
          initPointRecurrente?: string | null;
          sinPago?: boolean;
          proporcional?: number;
          fechaProximoPago?: string;
          mensaje?: string;
        };
        if (!resp.ok) {
          throw new Error(data.error ?? "No se pudo iniciar el pago.");
        }
        await cargar();
        return {
          initPoint: data.initPoint ?? null,
          initPointRecurrente: data.initPointRecurrente ?? null,
          sinPago: data.sinPago === true,
          proporcional: data.proporcional,
          fechaProximoPago: data.fechaProximoPago,
          mensaje: data.mensaje,
        };
      } catch (err) {
        setError(mensajeAmigable(err));
        return null;
      }
    },
    [user, cargar]
  );

  const cancelarExtra = useCallback(
    async (addonId: string) => {
      if (!user) return;
      try {
        const token = await user.getIdToken();
        const resp = await fetch("/api/sucursales/extra/cancelar", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ addonId }),
        });
        const data = (await resp.json()) as { error?: string };
        if (!resp.ok) throw new Error(data.error ?? "No se pudo cancelar.");
        await cargar();
      } catch (err) {
        setError(mensajeAmigable(err));
      }
    },
    [user, cargar]
  );

  const value = useMemo<SucursalesContextValue>(
    () => ({
      sucursales,
      invitaciones,
      addons,
      miSucursal: rol === "sucursal" ? (sucursales[0] ?? null) : null,
      loading,
      error,
      crear,
      actualizar,
      eliminar,
      aceptarInvitacion,
      crearExtra,
      cancelarExtra,
      recargar: cargar,
    }),
    [
      sucursales,
      invitaciones,
      addons,
      rol,
      loading,
      error,
      crear,
      actualizar,
      eliminar,
      aceptarInvitacion,
      crearExtra,
      cancelarExtra,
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
