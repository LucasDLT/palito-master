"use client";

import React, { useState } from "react";
import { ChevronDown, Layers, Receipt } from "lucide-react";
import type { Helado, Venta } from "@/types";
import { fechaHora, moneda } from "@/lib/format";
import { EstadoVacio } from "../ui";

export function DetalleVentas({
  ventas,
  helados,
}: {
  ventas: Venta[];
  helados: Helado[];
}) {
  const [visibles, setVisibles] = useState(12);

  const mapaHelados = new Map(helados.map((h) => [h.id, h]));

  return (
    <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-5 sm:p-6">
      <div className="flex items-center gap-2.5 mb-4">
        <span className="p-2.5 rounded-2xl bg-cyan-100 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400">
          <Receipt className="w-5 h-5" />
        </span>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Detalle de ventas
          </h2>
          <p className="text-[11px] text-zinc-400">
            Cada operación con su cantidad, total y ganancia
          </p>
        </div>
      </div>

      {ventas.length === 0 ? (
        <EstadoVacio icono={<Receipt className="w-6 h-6" />}>
          No hay ventas registradas en este período.
        </EstadoVacio>
      ) : (
        <>
          <div className="space-y-2">
            {ventas.slice(0, visibles).map((venta) => {
              const helado = mapaHelados.get(venta.heladoId);
              return (
                <div
                  key={venta.id}
                  className="flex items-center gap-3 rounded-2xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 px-3 py-2.5"
                >
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                    style={{
                      background:
                        helado && helado.colores.length > 1
                          ? `linear-gradient(135deg, ${helado.colores.join(", ")})`
                          : helado?.colores[0] ?? "#f43f5e",
                    }}
                  >
                    {helado?.icono ?? "🍦"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {venta.heladoNombre}
                      <span className="ml-1.5 text-rose-500 font-black">
                        ×{venta.cantidad}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                      <span>{fechaHora(venta.fecha)}</span>
                      {venta.asignaciones.length > 1 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                          <Layers className="w-3 h-3" />
                          {venta.asignaciones.length} partidas
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                      {moneda(venta.total)}
                    </div>
                    <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      +{moneda(venta.ganancia)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {ventas.length > visibles && (
            <button
              onClick={() => setVisibles((v) => v + 20)}
              className="mt-3 w-full flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 py-2 text-[11px] font-bold text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
            >
              <ChevronDown className="w-4 h-4" />
              Ver más ({ventas.length - visibles} restantes)
            </button>
          )}
        </>
      )}
    </div>
  );
}
