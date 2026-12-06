"use client";

import { useEffect, useState } from "react";

/** Devuelve la fecha actual solo después de montar, para evitar desajustes de hidratación. */
export function useNow(intervaloMs = 60_000): Date | null {
  const [ahora, setAhora] = useState<Date | null>(null);

  useEffect(() => {
    const inicial = setTimeout(() => setAhora(new Date()), 0);
    const timer = setInterval(() => setAhora(new Date()), intervaloMs);
    return () => {
      clearTimeout(inicial);
      clearInterval(timer);
    };
  }, [intervaloMs]);

  return ahora;
}

/** Indica si el componente ya se montó en el cliente. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(id);
  }, []);

  return mounted;
}
