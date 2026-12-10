"use client";

import { useState } from "react";
import { Palette, AlertCircle } from "lucide-react";
import { useColoresApp } from "@/lib/personalizacion";
import { RequierePremium } from "./RequierePremium";

const COLORES_DISPONIBLES: { nombre: string; clase: string; hex: string }[] = [
  { nombre: "Rosa", clase: "rose-500", hex: "#f43f5e" },
  { nombre: "Azul", clase: "sky-500", hex: "#0ea5e9" },
  { nombre: "Esmeralda", clase: "emerald-500", hex: "#10b981" },
  { nombre: "Ámbar", clase: "amber-500", hex: "#f59e0b" },
  { nombre: "Índigo", clase: "indigo-500", hex: "#6366f1" },
  { nombre: "Zinc", clase: "zinc-500", hex: "#717171" },
];

export function PersonalizacionColores() {
  const { colores, setColores, resetearColores, cargando } = useColoresApp();
  const [colorSecundarioSeleccionado, setColorSecundarioSeleccionado] =
    useState<string | null>(null);

  if (cargando) {
    return <div className="animate-pulse h-48 rounded-xl bg-zinc-200 dark:bg-zinc-800" />;
  }

  return (
    <section className="space-y-6">
      <RequierePremium>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold">Personalizar colores</h3>
              <p className="text-zinc-500 text-sm">
                Cambiá los colores principales de la app. Solo Premium.
              </p>
            </div>
            <Palette className="w-6 h-6 text-zinc-500" />
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2 block">
                Color primario
              </label>
              <div className="flex gap-2">
                {COLORES_DISPONIBLES.map((c) => (
                  <button
                    key={c.nombre}
                    onClick={() => setColores({ primario: c.clase })}
                    className={`w-10 h-10 rounded-full border-2 transition ${
                      colores.primario === c.clase
                        ? "ring-2 ring-zinc-900 dark:ring-zinc-100"
                        : "border-transparent hover:border-zinc-200 dark:hover:border-zinc-700"
                    } ${c.clase.replace("500", "")}`}
                    title={c.nombre}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2 block">
                Color secundario
              </label>
              <div className="flex gap-2">
                {COLORES_DISPONIBLES.map((c) => (
                  <button
                    key={c.nombre}
                    onClick={() => setColores({ secundario: c.clase })}
                    className={`w-10 h-10 rounded-full border-2 transition ${
                      colores.secundario === c.clase
                        ? "ring-2 ring-zinc-900 dark:ring-zinc-100"
                        : "border-transparent hover:border-zinc-200 dark:hover:border-zinc-700"
                    } ${c.clase.replace("500", "")}`}
                    title={c.nombre}
                  />
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-100 dark:border-zinc-700">
              <button
                onClick={resetearColores}
                className="text-sm text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
              >
                <AlertCircle className="w-3 h-3 mr-1" />
                Restablecer colores por defecto
              </button>
            </div>
          </div>
        </div>
      </RequierePremium>
    </section>
  );
}