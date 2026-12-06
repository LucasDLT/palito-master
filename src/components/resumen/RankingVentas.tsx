"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, Crown, Trophy } from "lucide-react";
import { moneda, numero, porcentaje } from "@/lib/format";
import { BarraProgreso, EstadoVacio, Segmentado } from "../ui";

export interface FilaRanking {
  heladoId: string;
  nombre: string;
  icono: string;
  colores: string[];
  tipoBase: "agua" | "crema";
  unidades: number;
  facturacion: number;
  ganancia: number;
}

type Orden = "unidades" | "facturacion" | "ganancia";

export function RankingVentas({
  filas,
  totalUnidades,
}: {
  filas: FilaRanking[];
  totalUnidades: number;
}) {
  const [orden, setOrden] = useState<Orden>("unidades");

  const ordenadas = useMemo(
    () => [...filas].sort((a, b) => b[orden] - a[orden]),
    [filas, orden]
  );

  const mejor = ordenadas[0];
  const maxValor = mejor ? mejor[orden] : 0;

  return (
    <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-500">
            <BarChart3 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Qué se vendió
            </h2>
            <p className="text-[11px] text-zinc-400">
              Ranking por unidades, ingresos o ganancia
            </p>
          </div>
        </div>
        <Segmentado
          value={orden}
          onChange={(v) => setOrden(v)}
          opciones={[
            { value: "unidades", label: "Unidades" },
            { value: "facturacion", label: "Ingresos" },
            { value: "ganancia", label: "Ganancia" },
          ]}
        />
      </div>

      {ordenadas.length === 0 ? (
        <EstadoVacio icono={<BarChart3 className="w-6 h-6" />}>
          No hay ventas en este período.
        </EstadoVacio>
      ) : (
        <>
          {mejor && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-gradient-to-r from-amber-50 to-rose-50 dark:from-amber-950/20 dark:to-rose-950/20 px-4 py-3">
              <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                  <Crown className="w-3 h-3" /> El más vendido del período
                </div>
                <div className="text-sm font-black text-zinc-900 dark:text-zinc-100 truncate">
                  {mejor.nombre}
                </div>
              </div>
              <div className="ml-auto text-right shrink-0">
                <div className="text-lg font-black text-amber-600 dark:text-amber-400">
                  {numero(mejor.unidades)} u.
                </div>
                <div className="text-[10px] text-zinc-500">
                  {porcentaje(mejor.unidades, totalUnidades)}% del total
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {ordenadas.map((fila, index) => {
              const valor = fila[orden];
              const pctBarra = maxValor > 0 ? (valor / maxValor) * 100 : 0;
              return (
                <div
                  key={fila.heladoId}
                  className="rounded-2xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                        index === 0
                          ? "bg-amber-400 text-white"
                          : index === 1
                          ? "bg-zinc-300 dark:bg-zinc-600 text-zinc-700 dark:text-zinc-200"
                          : index === 2
                          ? "bg-amber-700/70 text-white"
                          : "bg-zinc-100 dark:bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0"
                      style={{
                        background:
                          fila.colores.length > 1
                            ? `linear-gradient(135deg, ${fila.colores.join(", ")})`
                            : fila.colores[0] ?? "#f43f5e",
                      }}
                    >
                      {fila.icono}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                          {fila.nombre}
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            fila.tipoBase === "agua"
                              ? "bg-cyan-100 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300"
                              : "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {fila.tipoBase}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-1">
                        <span className="font-bold text-zinc-700 dark:text-zinc-300">
                          {numero(fila.unidades)} u.
                        </span>
                        <span className="text-zinc-300 dark:text-zinc-600">•</span>
                        <span>{moneda(fila.facturacion)}</span>
                        <span className="text-zinc-300 dark:text-zinc-600">•</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          +{moneda(fila.ganancia)}
                        </span>
                      </div>
                      <BarraProgreso
                        valor={pctBarra}
                        color={index === 0 ? "rose" : "cyan"}
                        className="mt-1.5 h-1.5"
                      />
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                        {porcentaje(fila.unidades, totalUnidades)}%
                      </div>
                      <div className="text-[9px] text-zinc-400 uppercase font-bold">
                        del total
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
