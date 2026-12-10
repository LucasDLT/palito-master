"use client";

import type { Sucursal } from "@/types";

/** Genera un ID único para sucursal. */
function nuevoId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

/** Fecha actual en ISO. */
function ahoraISO(): string {
  return new Date().toISOString();
}

/** Crea una sucursal en estado puro. */
export function crearSucursalEnEstado({
  nombre,
  direccion,
  ciudad,
}: {
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
}): Sucursal {
  return {
    id: nuevoId("sucursal"),
    nombre: nombre.trim(),
    direccion: direccion ?? null,
    ciudad: ciudad ?? null,
    activo: true,
    creadoEn: ahoraISO(),
  };
}

/** Valida que el nombre de sucursal no esté vacío. */
export function validarSucursal(nombre: string): string | null {
  if (!nombre || !nombre.trim()) {
    return "El nombre de la sucursal es obligatorio.";
  }
  if (nombre.trim().length < 3) {
    return "El nombre debe tener al menos 3 caracteres.";
  }
  return null;
}

/** Filtra solo las sucursales activas. */
export function sucursalesActivas(sucursales: Sucursal[]): Sucursal[] {
  return sucursales.filter((s) => s.activo);
}

/** Filtra sucursales por dueño (email). */
export function sucursalesDeUsuario(
  sucursales: Sucursal[],
  email: string
): Sucursal[] {
  const emailNormalizado = email.toLowerCase().trim();
  return sucursales.filter(
    (s) => s.ownerId?.toLowerCase().trim() === emailNormalizado
  );
}