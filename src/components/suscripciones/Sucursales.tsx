"use client";

import { useEffect, useState } from "react";
import { Plus, Building2, Trash2 } from "lucide-react";
import { crearSucursalEnEstado, validarSucursal } from "@/lib/sucursales";
import type { Sucursal } from "@/types";
import { RequierePremium } from "./RequierePremium";
import { useAuth } from "@/lib/auth";
import { ConfirmDialog } from "@/components/ui";

const STORAGE_KEY = "pm_sucursales";

function cargar(ownerId: string): Sucursal[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${ownerId}`);
    return raw ? (JSON.parse(raw) as Sucursal[]) : [];
  } catch {
    return [];
  }
}

function guardar(ownerId: string, items: Sucursal[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${STORAGE_KEY}_${ownerId}`, JSON.stringify(items));
}

export function Sucursales() {
  const { user } = useAuth();
  const ownerId = user?.uid ?? "guest";
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [nombre, setNombre] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [sucursalEliminar, setSucursalEliminar] = useState<string | null>(null);

  useEffect(() => {
    setSucursales(cargar(ownerId));
  }, [ownerId]);

  const persistir = (next: Sucursal[]) => {
    setSucursales(next);
    guardar(ownerId, next);
  };

  const handleAbrir = () => {
    setAbierto(true);
    setError(null);
    setNombre("");
    setDireccion("");
    setCiudad("");
  };

  const handleGuardar = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validarSucursal(nombre);
    if (err) {
      setError(err);
      return;
    }
    const nueva = crearSucursalEnEstado({
      nombre,
      direccion: direccion || null,
      ciudad: ciudad || null,
    });
    persistir([{ ...nueva, ownerId }, ...sucursales]);
    setAbierto(false);
    setNombre("");
    setDireccion("");
    setCiudad("");
  };

  const handleToggleActivo = (id: string) => {
    persistir(sucursales.map((s) => (s.id === id ? { ...s, activo: !s.activo } : s)));
  };

  const handleEliminar = (id: string) => setSucursalEliminar(id);

  const confirmarEliminacion = () => {
    if (!sucursalEliminar) return;
    persistir(sucursales.filter((s) => s.id !== sucursalEliminar));
    setSucursalEliminar(null);
  };

  return (
    <section className="space-y-6">
      <RequierePremium>
        <div className="rounded-2xl border border-app-border bg-app-surface p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold">Sucursales / Ubicaciones</h3>
              <p className="text-app-muted text-sm">Gestioná múltiples puntos de venta. Solo Premium.</p>
            </div>
            <button
              onClick={handleAbrir}
              className="bg-app-surface-2 text-app-text px-3 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-app-surface-2 transition"
            >
              <Plus className="w-4 h-4" /> Nueva sucursal
            </button>
          </div>

          <div className="space-y-3">
            {sucursales.length === 0 && (
              <div className="text-center py-8">
                <Building2 className="w-8 h-8 mx-auto mb-2 text-app-muted" />
                <p className="text-sm text-app-muted">No hay sucursales creadas.</p>
              </div>
            )}

            {sucursales.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-app-border bg-app-surface"
              >
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-app-surface-2 flex items-center justify-center">
                    <Building2 className="w-4 h-4 text-app-muted" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-app-text">{s.nombre}</p>
                    {s.ciudad || s.direccion ? (
                      <p className="text-xs text-app-muted">{[s.ciudad, s.direccion].filter(Boolean).join(" · ")}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-1 rounded text-xs font-bold ${
                      s.activo
                        ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                        : "bg-app-surface-2 text-app-muted"
                    }`}
                  >
                    {s.activo ? "Activa" : "Inactiva"}
                  </span>
                  <button
                    onClick={() => handleToggleActivo(s.id)}
                    className="p-1.5 rounded hover:bg-app-surface-2 transition text-app-muted text-xs"
                    title={s.activo ? "Desactivar" : "Activar"}
                  >
                    {s.activo ? "Desactivar" : "Activar"}
                  </button>
                  <button
                    onClick={() => handleEliminar(s.id)}
                    className="p-1.5 rounded hover:bg-brand-soft transition text-brand-ink"
                    title="Eliminar"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {abierto && (
            <div className="mt-6 rounded-xl border border-app-border bg-app-surface p-5">
              <form onSubmit={handleGuardar} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                    Nombre de la sucursal
                  </label>
                  <input
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej: Sucursal Centro"
                    className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                      Dirección
                    </label>
                    <input
                      value={direccion}
                      onChange={(e) => setDireccion(e.target.value)}
                      placeholder="Calle y altura"
                      className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                      Ciudad
                    </label>
                    <input
                      value={ciudad}
                      onChange={(e) => setCiudad(e.target.value)}
                      placeholder="Ciudad"
                      className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
                    />
                  </div>
                </div>
                {error && <p className="text-xs text-brand-ink">{error}</p>}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    className="px-4 py-2 rounded-lg text-app-text hover:bg-app-surface-2 text-sm font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-brand text-brand-contrast text-sm font-medium hover:bg-brand-hover transition"
                  >
                    Guardar
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        <ConfirmDialog
          open={!!sucursalEliminar}
          onClose={() => setSucursalEliminar(null)}
          onConfirm={confirmarEliminacion}
          title="Eliminar sucursal"
          description={`¿Eliminar “${
            sucursales.find((s) => s.id === sucursalEliminar)?.nombre ?? "esta sucursal"
          }”? Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          cancelLabel="Volver"
        />
      </RequierePremium>
    </section>
  );
}
