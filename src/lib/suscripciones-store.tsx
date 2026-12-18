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
import { mensajeAmigable } from "./auth";
import type { Suscripcion, PagoMP, MetodoPagoGuardado, PlanSuscripcionMP } from "@/types";
import type { AccesoPremium as AccesoPremiumTipo } from "@/types";

interface SuscripcionStoreContextValue {
  suscripciones: Suscripcion[];
  pagos: PagoMP[];
  metodosPago: MetodoPagoGuardado[];
  loading: boolean;
  error: string | null;
  verificarAcceso: (email: string) => AccesoPremiumTipo;
  /** Hija: acceso heredado de la suscripción de su madre. */
  verificarAccesoEfectivo: (email: string) => AccesoPremiumTipo;
  suscripcionesMadre: Suscripcion[];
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
  const { user, perfil, rol } = useAuth();
  const [suscripciones, setSuscripciones] = useState<Suscripcion[]>([]);
  const [suscripcionesMadre, setSuscripcionesMadre] = useState<Suscripcion[]>([]);
  const [pagos, setPagos] = useState<PagoMP[]>([]);
  const [metodosPago, setMetodosPago] = useState<MetodoPagoGuardado[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const email = user?.email ?? null;

  const cargarSuscripciones = useCallback(async () => {
    if (!email) {
      setSuscripciones([]);
      setSuscripcionesMadre([]);
      setPagos([]);
      setMetodosPago([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const madreUid = rol === "sucursal" ? perfil?.madreUid : null;
      const [suscList, metodos, listaMadre] = await Promise.all([
        user ? obtenerSuscripcionesFirestore(user.uid) : Promise.resolve([]),
        user ? obtenerMetodosPagoFirestore(user.uid) : Promise.resolve([]),
        madreUid
          ? obtenerSuscripcionesFirestore(madreUid).catch(() => [] as Suscripcion[])
          : Promise.resolve([] as Suscripcion[]),
      ]);
      setSuscripciones(suscList);
      setSuscripcionesMadre(listaMadre);
      setMetodosPago(metodos);

      const relevante = suscList.find((s) => s.estado === "activa" || s.estado === "pendiente");
      if (relevante && user) {
        const pagosList = await obtenerPagosDeSuscripcionFirestore(relevante.id, user.uid);
        setPagos(pagosList);
      } else {
        setPagos([]);
      }
    } catch (err: any) {
      setError(mensajeAmigable(err));
    } finally {
      setLoading(false);
    }
  }, [email, user, rol, perfil?.madreUid]);

  useEffect(() => {
    void cargarSuscripciones();
  }, [cargarSuscripciones]);

  const verificarAcceso = useCallback(
    (emailParam: string): AccesoPremiumTipo => {
      return verificarAccesoPremium({ email: emailParam, suscripciones });
    },
    [suscripciones]
  );

  const verificarAccesoEfectivo = useCallback(
    (emailParam: string): AccesoPremiumTipo => {
      if (rol === "sucursal" && suscripcionesMadre.length > 0) {
        const correoMadre = suscripcionesMadre[0].email ?? emailParam;
        return verificarAccesoPremium({
          email: correoMadre,
          suscripciones: suscripcionesMadre,
        });
      }
      return verificarAcceso(emailParam);
    },
    [rol, suscripcionesMadre, verificarAcceso]
  );

  const crearSuscripcion = useCallback(
    async (plan: PlanSuscripcionMP) => {
      if (!email || !user) {
        setError("Debés iniciar sesión para suscribirte.");
        return null;
      }

      const propia = suscripciones.filter(
        (s) => s.email.toLowerCase().trim() === email.toLowerCase().trim()
      );
      const activa = propia.find((s) => s.estado === "activa");
      const pendienteVigente = propia.find(
        (s) => s.estado === "pendiente" && s.enPeriodoPrueba && new Date(s.fechaProximoPago) > new Date()
      );

      if (activa) {
        setError("Ya tenés una suscripción activa.");
        return null;
      }

      // Si ya hay una pendiente en prueba, reusar: reintentar el pago en lugar de bloquear
      if (pendienteVigente) {
        try {
          const resp = await fetch("/api/mercadopago/preapproval", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, plan, suscripcionId: pendienteVigente.id }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            throw new Error(data?.error || "No se pudo iniciar el pago con Mercado Pago.");
          }
          const initPoint = (data.init_point as string) ?? null;
          const preapprovalId = (data.preapproval_id as string) ?? null;
          if (preapprovalId) {
            setSuscripciones((prev) =>
              prev.map((s) => (s.id === pendienteVigente.id ? { ...s, mercadoPagoPreapprovalId: preapprovalId, plan } : s))
            );
          }
          return { suscripcion: { ...pendienteVigente, mercadoPagoPreapprovalId: preapprovalId, plan }, initPoint };
        } catch (err: any) {
          setError(mensajeAmigable(err));
          return null;
        }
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
          throw new Error(data?.error || "No se pudo iniciar el pago con Mercado Pago. Intentá de nuevo en unos minutos.");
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
        setError(mensajeAmigable(err));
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
        setError(mensajeAmigable(err));
      }
    },
    [suscripciones]
  );

  const obtenerPagos = useCallback(async (suscripcionId: string): Promise<PagoMP[]> => {
    if (!user) return [];
    try {
      const lista = await obtenerPagosDeSuscripcionFirestore(suscripcionId, user.uid);
      setPagos(lista);
      return lista;
    } catch (err: any) {
      setError(mensajeAmigable(err));
      return [];
    }
  }, [user]);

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
        setError(mensajeAmigable(err));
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
      setError(mensajeAmigable(err));
    }
  }, []);

  const recargar = useCallback(async () => {
    await cargarSuscripciones();
  }, [cargarSuscripciones]);

  // Si la cancelación se hizo desde Mercado Pago, al volver a la pestaña se
  // refresca el estado y los planes vuelven a habilitarse.
  useEffect(() => {
    const alVolver = () => void cargarSuscripciones();
    window.addEventListener("focus", alVolver);
    return () => window.removeEventListener("focus", alVolver);
  }, [cargarSuscripciones]);

  const value = useMemo<SuscripcionStoreContextValue>(
    () => ({
      suscripciones,
      pagos,
      metodosPago,
      loading,
      error,
      verificarAcceso,
      verificarAccesoEfectivo,
      suscripcionesMadre,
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
      suscripcionesMadre,
      loading,
      error,
      verificarAcceso,
      verificarAccesoEfectivo,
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
