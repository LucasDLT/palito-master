"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./auth";
import { useRequierePremium } from "./premium";
import { db } from "./firebase";
import {
  guardarTemaFirestore,
  obtenerTemaFirestore,
} from "./personalizacion-firestore";

/** Colores en hexadecimal. Se guardan como preferencia del dueño. */
export type ColoresApp = {
  primario: string;
  secundario: string;
};

export type PresetTema = {
  id: string;
  nombre: string;
  primario: string;
  secundario: string;
};

export const PRESETS_TEMA: PresetTema[] = [
  { id: "rosa-ambar", nombre: "Rosa y ámbar", primario: "#f43f5e", secundario: "#f59e0b" },
  { id: "azul-cian", nombre: "Azul y cian", primario: "#0ea5e9", secundario: "#06b6d4" },
  { id: "esmeralda-ambar", nombre: "Esmeralda y ámbar", primario: "#10b981", secundario: "#f59e0b" },
  { id: "indigo-violeta", nombre: "Índigo y violeta", primario: "#6366f1", secundario: "#a855f7" },
  { id: "ambar-naranja", nombre: "Ámbar y naranja", primario: "#f59e0b", secundario: "#f97316" },
  { id: "fucsia-violeta", nombre: "Fucsia y violeta", primario: "#d946ef", secundario: "#8b5cf6" },
];

export const TEMA_POR_DEFECTO: ColoresApp = {
  primario: PRESETS_TEMA[0].primario,
  secundario: PRESETS_TEMA[0].secundario,
};

interface PersonalizacionContextValue {
  /** Colores efectivamente aplicados (default si no hay Premium). */
  colores: ColoresApp;
  /** Preferencia guardada, aunque esté temporalmente sin Premium. */
  coloresGuardados: ColoresApp;
  setColores: (colores: Partial<ColoresApp>) => void;
  resetearColores: () => void;
  /** Sucursal: hereda el tema de la madre y no puede editarlo. */
  soloLectura: boolean;
  cargando: boolean;
  guardando: boolean;
  error: string | null;
}

const PersonalizacionContext =
  createContext<PersonalizacionContextValue | null>(null);

export function esHexValido(color: unknown): color is string {
  return typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color.trim());
}

function normalizarColor(color: unknown, fallback: string): string {
  if (typeof color !== "string") return fallback;
  const limpio = color.trim();
  const conHash = limpio.startsWith("#") ? limpio : `#${limpio}`;
  return esHexValido(conHash) ? conHash.toLowerCase() : fallback;
}

function claveCache(uid?: string | null): string {
  return uid ? `pm_personalizacion_${uid}` : "pm_personalizacion_guest";
}

function leerCache(uid?: string | null): ColoresApp | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(claveCache(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ColoresApp>;
    const primario = normalizarColor(parsed.primario, "");
    const secundario = normalizarColor(parsed.secundario, "");
    if (!primario || !secundario) return null;
    return { primario, secundario };
  } catch {
    return null;
  }
}

function escribirCache(uid: string | null, colores: ColoresApp): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(claveCache(uid), JSON.stringify(colores));
  } catch {
    // localStorage puede estar lleno o bloqueado; no rompe la app.
  }
}

function luminancia(hex: string): number {
  const value = hex.replace("#", "");
  const canales = [0, 2, 4].map((inicio) => {
    const c = parseInt(value.slice(inicio, inicio + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * canales[0] + 0.7152 * canales[1] + 0.0722 * canales[2];
}

/** Texto legible encima del color dado. */
export function colorContraste(hex: string): string {
  return luminancia(hex) > 0.42 ? "#18181b" : "#ffffff";
}

export function PersonalizacionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, rol, perfil } = useAuth();
  const { tieneAcceso, loading: cargandoAcceso } = useRequierePremium();
  const uid = user?.uid ?? null;
  /** La sucursal usa el tema de su madre y no puede modificarlo. */
  const soloLectura = rol === "sucursal";
  const uidTema = soloLectura ? (perfil?.madreUid ?? uid) : uid;

  const [preferencia, setPreferencia] = useState<ColoresApp>(TEMA_POR_DEFECTO);
  const [cargandoTema, setCargandoTema] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preferenciaRef = useRef(preferencia);
  const uidRef = useRef(uidTema);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendienteRef = useRef<{ uid: string; colores: ColoresApp } | null>(null);

  useEffect(() => {
    uidRef.current = uidTema;
    preferenciaRef.current = preferencia;
  }, [uidTema, preferencia]);

  useEffect(() => {
    let activo = true;

    void (async () => {
      const cache = leerCache(uidTema);
      const inicial = cache ?? TEMA_POR_DEFECTO;
      preferenciaRef.current = inicial;
      setPreferencia(inicial);

      if (uidTema && db) {
        try {
          const remoto = await obtenerTemaFirestore(uidTema);
          if (activo && remoto) {
            escribirCache(uidTema, remoto);
            preferenciaRef.current = remoto;
            setPreferencia(remoto);
          }
        } catch {
          // Sin conexión usamos cache/default; el tema sigue funcionando.
        }
      }

      if (activo) setCargandoTema(false);
    })();

    return () => {
      activo = false;
    };
  }, [uidTema]);

  const ejecutarGuardado = useCallback(async () => {
    const pendiente = pendienteRef.current;
    if (!pendiente) return;

    pendienteRef.current = null;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    try {
      await guardarTemaFirestore(pendiente.uid, pendiente.colores);
      setError(null);
    } catch {
      setError(
        "No se pudo guardar el tema en la nube. Los colores quedaron aplicados en este dispositivo."
      );
    } finally {
      setGuardando(false);
    }
  }, []);

  // Si cambia el usuario o se desmonta el provider, no perdemos una escritura pendiente.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      const pendiente = pendienteRef.current;
      pendienteRef.current = null;
      if (pendiente?.uid) {
        void guardarTemaFirestore(pendiente.uid, pendiente.colores).catch(
          () => undefined
        );
      }
    };
  }, [uidTema]);

  const persistir = useCallback(
    (colores: ColoresApp) => {
      escribirCache(uidRef.current, colores);
      if (!uidRef.current || !db || soloLectura) return;

      pendienteRef.current = { uid: uidRef.current, colores };
      setGuardando(true);
      setError(null);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void ejecutarGuardado();
      }, 400);
    },
    [ejecutarGuardado, soloLectura]
  );

  const setColores = useCallback(
    (parcial: Partial<ColoresApp>) => {
      if (soloLectura || (user && !tieneAcceso)) return;

      const anterior = preferenciaRef.current;
      const siguiente: ColoresApp = {
        primario: normalizarColor(parcial.primario, anterior.primario),
        secundario: normalizarColor(parcial.secundario, anterior.secundario),
      };

      preferenciaRef.current = siguiente;
      setPreferencia(siguiente);
      persistir(siguiente);
    },
    [user, tieneAcceso, persistir, soloLectura]
  );

  const resetearColores = useCallback(() => {
    if (soloLectura || (user && !tieneAcceso)) return;

    preferenciaRef.current = TEMA_POR_DEFECTO;
    setPreferencia(TEMA_POR_DEFECTO);
    persistir(TEMA_POR_DEFECTO);
  }, [user, tieneAcceso, persistir, soloLectura]);

  // Mientras carga la suscripción mantenemos la preferencia en cache para evitar parpadeos.
  const coloresEfectivos = useMemo<ColoresApp>(() => {
    if (cargandoAcceso) return preferencia;
    return tieneAcceso ? preferencia : TEMA_POR_DEFECTO;
  }, [preferencia, tieneAcceso, cargandoAcceso]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.style.setProperty("--app-primary", coloresEfectivos.primario);
    root.style.setProperty("--app-secondary", coloresEfectivos.secundario);
    root.style.setProperty(
      "--app-primary-contrast",
      colorContraste(coloresEfectivos.primario)
    );
    root.style.setProperty(
      "--app-secondary-contrast",
      colorContraste(coloresEfectivos.secundario)
    );
  }, [coloresEfectivos.primario, coloresEfectivos.secundario]);

  const valor = useMemo<PersonalizacionContextValue>(
    () => ({
      colores: coloresEfectivos,
      coloresGuardados: preferencia,
      setColores,
      resetearColores,
      soloLectura,
      cargando: cargandoTema || cargandoAcceso,
      guardando,
      error,
    }),
    [
      coloresEfectivos,
      preferencia,
      setColores,
      resetearColores,
      soloLectura,
      cargandoTema,
      cargandoAcceso,
      guardando,
      error,
    ]
  );

  return (
    <PersonalizacionContext.Provider value={valor}>
      {children}
    </PersonalizacionContext.Provider>
  );
}

export function useColoresApp() {
  const ctx = useContext(PersonalizacionContext);
  if (!ctx) {
    throw new Error("useColoresApp debe usarse dentro de PersonalizacionProvider");
  }
  return ctx;
}
