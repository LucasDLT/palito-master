"use client";

import type { EstadoApp } from "@/lib/app-store";
import type { Helado, Partida, Venta, Evento, Periodo } from "@/types";

/** Construye un objeto de respaldo con todos los datos de la app. */
export function construirRespaldo(estado: EstadoApp): string {
  const respaldo = {
    version: "1.0.0",
    exportadoEn: new Date().toISOString(),
    helados: estado.helados,
    partidas: estado.partidas,
    ventas: estado.ventas,
    eventos: estado.eventos,
    periodos: estado.periodos,
  };

  return JSON.stringify(respaldo, null, 2);
}

/** Descarga el respaldo como archivo JSON en el navegador. */
export function descargarRespaldo(json: string, nombre?: string): void {
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");

  const fecha = new Date().toISOString().slice(0, 10);
  const nombreArchivo = nombre ?? `palitomaster-respaldo-${fecha}.json`;

  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.style.display = "none";
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}

/** Valida que un archivo JSON subido sea compatible con el esquema de la app. */
export function validarRespaldo(texto: string): {
  valido: boolean;
  estado?: EstadoApp;
  error?: string;
} {
  try {
    const datos = JSON.parse(texto);

    if (!datos || typeof datos !== "object") {
      return { valido: false, error: "El archivo no es un objeto JSON válido." };
    }

    const camposRequeridos = [
      "helados",
      "partidas",
      "ventas",
      "eventos",
      "periodos",
    ] as const;

    for (const campo of camposRequeridos) {
      if (!Array.isArray(datos[campo])) {
        return {
          valido: false,
          error: `Falta el campo requerido "${campo}" o no es un arreglo.`,
        };
      }
    }

    return {
      valido: true,
      estado: datos as EstadoApp,
    };
  } catch {
    return {
      valido: false,
      error: "No se pudo parsear el archivo JSON. Asegurate de que sea un archivo válido.",
    };
  }
}

/** Extrae un resumen legible del respaldo para mostrar al usuario antes de importar. */
export function resumenRespaldo(estado: EstadoApp): {
  helados: number;
  partidas: number;
  ventas: number;
  eventos: number;
  periodos: number;
} {
  return {
    helados: estado.helados.length,
    partidas: estado.partidas.length,
    ventas: estado.ventas.length,
    eventos: estado.eventos.length,
    periodos: estado.periodos.length,
  };
}