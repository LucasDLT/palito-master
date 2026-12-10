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

export type ColoresApp = {
  primario: string;   // ej: "#f43f5e" o "rose-500"
  secundario: string; // ej: "#0ea5e9" o "sky-500"
};

const COLORES_POR_DEFECTO: ColoresApp = {
  primario: "rose-500",
  secundario: "sky-500",
};

interface PersonalizacionContextValue {
  colores: ColoresApp;
  setColores: (colores: Partial<ColoresApp>) => void;
  resetearColores: () => void;
  cargando: boolean;
}

const PersonalizacionContext =
  createContext<PersonalizacionContextValue | null>(null);

export function PersonalizacionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [colores, setColoresState] = useState<ColoresApp>(COLORES_POR_DEFECTO);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    // En modo guest o sin usuario, usamos colores por defecto o localStorage
    if (!user) {
      setCargando(false);
      return;
    }
    // Aquí se podría cargar desde Firestore en una fase posterior
    setCargando(false);
  }, [user]);

  const setColores = useCallback(
    (parcial: Partial<ColoresApp>) => {
      setColoresState((prev) => ({ ...prev, ...parcial }));
    },
    []
  );

  const resetearColores = useCallback(() => {
    setColoresState(COLORES_POR_DEFECTO);
  }, []);

  const valor = useMemo<PersonalizacionContextValue>(
    () => ({ colores, setColores, resetearColores, cargando }),
    [colores, setColores, resetearColores, cargando]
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