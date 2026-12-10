"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAuth } from "./auth";
import {
  crearSuscripcionFirestore,
  obtenerSuscripcionesFirestore,
  cancelarSuscripcionFirestore,
  obtenerPagosDeSuscripcionFirestore,
  guardarMetodoPagoFirestore,
  obtenerMetodosPagoFirestore,
  eliminarMetodoPagoFirestore,
  setMetodoPredeterminadoFirestore,
} from "./suscripciones-firestore";
import {
  crearSuscripcionEnEstado,
  guardarMetodoPagoEnEstado,
  verificarAccesoPremium,
  esCorreoPremiumGratis,
  metodoPredeterminado,
} from "./suscripciones";
import type { Suscripcion, PagoMP, MetodoPagoGuardado, PlanSuscripcionMP } from "@/types";
import type { AccesoPremium as AccesoPremiumTipo } from "@/types";

interface SuscripcionStoreContextValue {
  suscripciones: Suscripcion[];
  pagos: PagoMP[];
  metodosPago: MetodoPagoGuardado[];
  loading: boolean;
  error: string | null;
  verificarAcceso: (email: string) => AccesoPremiumTipo;
  crearSuscripcion: (plan: PlanSuscripcionMP) => Promise<{ suscripcion: Suscripcion; initPoint: string | null } | null>;
  cancelarSuscripcion: (suscripcionId: string) => Promise<void>;
  obtenerPagos: (suscripcionId: string) => Promise<PagoMP[]>;
  agregarMetodoPago: (descripcion: string, esPredeterminado?: boolean) => Promise<MetodoPagoGuardado | null>;
  obtenerMetodoPredeterminado: () => MetodoPagoGuardado | undefined;
  eliminarMetodoPago: (id: string) => Promise<void>;
  recargar: () => Promise<void>;
}

const SuscripcionStoreContext = createContext<SuscripcionStoreContextValue | null>(null);

export function SuscripcionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [suscripciones, setSuscripciones] = useState<Suscripcion[]>([]);
  const [pagos, setPagos] = useState<PagoMP[]>([]);
  const [metodosPago, setMetodosPago] = useState<MetodoPagoGuardado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const email = user?.email ?? null;

  const cargarSuscripciones = useCallback(async () => {
    if (!email) {
      setSuscripciones([]);
      setPagos([]);
      setMetodosPago([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [suscList, metodos] = await Promise.all([
        user ? obtenerSuscripcionesFirestore(user.uid) : Promise.resolve([]),
        user ? obtenerMetodosPagoFirestore(user.uid) : Promise.resolve([]),
      ]);
      setSuscripciones(suscList);
      setMetodosPago(metodos);

      const relevante = suscList.find((s) => s.estado === "activa" || s.estado === "pendiente");
      if (relevante) {
        const pagosList = await obtenerPagosDeSuscripcionFirestore(relevante.id);
        setPagos(pagosList);
      } else {
        setPagos([]);
      }
    } catch (err: any) {
      setError(err.message || "Error cargando suscripciones.");
    } finally {
      setLoading(false);
    }
  }, [email, user]);

  useEffect(() => {
    void cargarSuscripciones();
  }, [cargarSuscripciones]);

  const verificarAcceso = useCallback(
    (emailParam: string): AccesoPremiumTipo => {
      return verificarAccesoPremium({ email: emailParam, suscripciones });
    },
    [suscripciones]
  );

  const crearSuscripcion = useCallback(
    async (plan: PlanSuscripcionMP) => {
      if (!email || !user) {
        setError("Debés iniciar sesión para suscribirte.");
        return null;
      }

      const yaTieneActivaOPrueba = suscripciones.some((s) => {
        const misma = s.email.toLowerCase().trim() === email.toLowerCase().trim();
        if (!misma) return false;
        if (s.estado === "activa") return true;
        if (s.estado === "pendiente" && s.enPeriodoPrueba && new Date(s.fechaProximoPago) > new Date()) return true;
        return false;
      });
      if (yaTieneActivaOPrueba) {
        setError("Ya tenés una suscripción activa o en período de prueba.");
        return null;
      }

      const esGratis = esCorreoPremiumGratis(email);
      const nueva = crearSuscripcionEnEstado({ email, plan, esPremiumGratis: esGratis });

      try {
        const creada = await crearSuscripcionFirestore({ ...nueva, ownerId: user.uid });
        setSuscripciones((prev) => [creada, ...prev]);

        if (esGratis) {
          return { suscripcion: creada, initPoint: null };
        }

        const resp = await fetch("/api/mercadopago/preapproval", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, plan, suscripcionId: creada.id }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || "No se pudo iniciar el pago con Mercado Pago.");
        }

        const initPoint = (data.init_point as string) ?? null;
        const preapprovalId = (data.preapproval_id as string) ?? null;
        if (preapprovalId) {
          setSuscripciones((prev) =>
            prev.map((s) => (s.id === creada.id ? { ...s, mercadoPagoPreapprovalId: preapprovalId } : s))
          );
        }

        return { suscripcion: { ...creada, mercadoPagoPreapprovalId: preapprovalId }, initPoint };
      } catch (err: any) {
        setError(err.message || "No se pudo crear la suscripción.");
        return null;
      }
    },
    [email, user, suscripciones]
  );

  const cancelarSuscripcion = useCallback(
    async (suscripcionId: string) => {
      const suscripcion = suscripciones.find((s) => s.id === suscripcionId);
      if (!suscripcion) {
        setError("No se encontró la suscripción.");
        return;
      }
      try {
        if (suscripcion.mercadoPagoPreapprovalId) {
          await fetch("/api/mercadopago/cancelar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ preapprovalId: suscripcion.mercadoPagoPreapprovalId, suscripcionId }),
          }).catch(() => null);
        }
        await cancelarSuscripcionFirestore(suscripcionId);
        setSuscripciones((prev) =>
          prev.map((s) =>
            s.id === suscripcionId
              ? { ...s, estado: "cancelada", fechaCancelacion: new Date().toISOString(), enPeriodoPrueba: false }
              : s
          )
        );
      } catch (err: any) {
        setError(err.message || "No se pudo cancelar la suscripción.");
      }
    },
    [suscripciones]
  );

  const obtenerPagos = useCallback(async (suscripcionId: string): Promise<PagoMP[]> => {
    try {
      const lista = await obtenerPagosDeSuscripcionFirestore(suscripcionId);
      setPagos(lista);
      return lista;
    } catch (err: any) {
      setError(err.message || "No se pudieron cargar los pagos.");
      return [];
    }
  }, []);

  const agregarMetodoPago = useCallback(
    async (descripcion: string, esPredeterminado = false): Promise<MetodoPagoGuardado | null> => {
      if (!user) {
        setError("Debés iniciar sesión.");
        return null;
      }
      const nuevo = guardarMetodoPagoEnEstado({ descripcion, esPredeterminado });
      try {
        const creada = await guardarMetodoPagoFirestore({ ...nuevo, ownerId: user.uid });
        if (esPredeterminado) {
          await setMetodoPredeterminadoFirestore(user.uid, creada.id);
        }
        setMetodosPago((prev) => [creada, ...prev.filter((m) => m.id !== creada.id)]);
        return creada;
      } catch (err: any) {
        setError(err.message || "No se pudo guardar el método de pago.");
        return null;
      }
    },
    [user]
  );

  const obtenerMetodoPredeterminado = useCallback((): MetodoPagoGuardado | undefined => {
    return metodoPredeterminado(metodosPago);
  }, [metodosPago]);

  const eliminarMetodoPago = useCallback(async (id: string) => {
    try {
      await eliminarMetodoPagoFirestore(id);
      setMetodosPago((prev) => prev.filter((m) => m.id !== id));
    } catch (err: any) {
      setError(err.message || "No se pudo eliminar el método de pago.");
    }
  }, []);

  const recargar = useCallback(async () => {
    await cargarSuscripciones();
  }, [cargarSuscripciones]);

  const value = useMemo<SuscripcionStoreContextValue>(
    () => ({
      suscripciones,
      pagos,
      metodosPago,
      loading,
      error,
      verificarAcceso,
      crearSuscripcion,
      cancelarSuscripcion,
      obtenerPagos,
      agregarMetodoPago,
      obtenerMetodoPredeterminado,
      eliminarMetodoPago,
      recargar,
    }),
    [
      suscripciones,
      pagos,
      metodosPago,
      loading,
      error,
      verificarAcceso,
      crearSuscripcion,
      cancelarSuscripcion,
      obtenerPagos,
      agregarMetodoPago,
      obtenerMetodoPredeterminado,
      eliminarMetodoPago,
      recargar,
    ]
  );

  return <SuscripcionStoreContext.Provider value={value}>{children}</SuscripcionStoreContext.Provider>;
}

export function useSuscripcion() {
  const ctx = useContext(SuscripcionStoreContext);
  if (!ctx) throw new Error("useSuscripcion debe usarse dentro de SuscripcionProvider");
  return ctx;
}
