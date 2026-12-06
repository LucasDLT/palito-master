"use client";

import React, { useMemo, useState } from "react";
import { Boxes, Clock3, PackageCheck, PackageX } from "lucide-react";
import type { Helado, Partida, Venta } from "@/types";
import { statsPorPartida } from "@/lib/analytics";
import { fechaCorta, moneda, numero, porcentaje } from "@/lib/format";
import { BarraProgreso, EstadoVacio, Segmentado } from "../ui";

type Filtro = "todas" | "activas" | "agotadas";

function EstadoBadge({ estado }: { estado: Partida["estado"] }) {
  if (estado === "en_venta") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
        <PackageCheck className="w-3 h-3" /> En curso
      </span>
    );
  }
  if (estado === "en_espera") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-300">
        <Clock3 className="w-3 h-3" /> En espera
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-500">
      <PackageX className="w-3 h-3" /> Agotada
    </span>
  );
}

export function PartidasPanel({
  helados,
  partidas,
  ventas,
}: {
  helados: Helado[];
  partidas: Partida[];
  ventas: Venta[];
}) {
  const [filtro, setFiltro] = useState<Filtro>("todas");

  const stats = useMemo(() => statsPorPartida(ventas), [ventas]);
  const mapaHelados = useMemo(
    () => new Map(helados.map((h) => [h.id, h])),
    [helados]
  );

  const filtradas = useMemo(() => {
    const lista = [...partidas].sort((a, b) =>
      b.fechaIngreso.localeCompare(a.fechaIngreso)
    );
    if (filtro === "activas") {
      return lista.filter((p) => p.estado !== "agotada");
    }
    if (filtro === "agotadas") {
      return lista.filter((p) => p.estado === "agotada");
    }
    return lista;
  }, [partidas, filtro]);

  return (
    <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <Boxes className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Partidas y lotes
            </h2>
            <p className="text-[11px] text-zinc-400">
              Remanentes, costos y recuperación por partida (FIFO)
            </p>
          </div>
        </div>
        <Segmentado
          value={filtro}
          onChange={(v) => setFiltro(v)}
          opciones={[
            { value: "todas", label: "Todas" },
            { value: "activas", label: "Activas" },
            { value: "agotadas", label: "Agotadas" },
          ]}
        />
      </div>

      {filtradas.length === 0 ? (
        <EstadoVacio icono={<Boxes className="w-6 h-6" />}>
          No hay partidas con este filtro.
        </EstadoVacio>
      ) : (
        <>
          {/* Tabla en pantallas grandes */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[720px]">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-zinc-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-2 px-2">Helado</th>
                  <th className="py-2 px-2">Ingreso</th>
                  <th className="py-2 px-2 text-center">Estado</th>
                  <th className="py-2 px-2 text-center">Stock</th>
                  <th className="py-2 px-2 text-right">Inversión</th>
                  <th className="py-2 px-2 w-36">Recuperado</th>
                  <th className="py-2 px-2 text-right">Ganancia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filtradas.map((p) => {
                  const helado = mapaHelados.get(p.heladoId);
                  const s = stats.get(p.id);
                  const ingreso = s?.ingreso ?? 0;
                  const ganancia = ingreso - (s?.costo ?? 0);
                  const pct = p.costoTotal > 0 ? (ingreso / p.costoTotal) * 100 : 0;
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition"
                    >
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0"
                            style={{
                              background:
                                helado && helado.colores.length > 1
                                  ? `linear-gradient(135deg, ${helado.colores.join(", ")})`
                                  : helado?.colores[0] ?? "#6366f1",
                            }}
                          >
                            {helado?.icono ?? "🍦"}
                          </span>
                          <span className="font-bold text-zinc-900 dark:text-zinc-100 max-w-[150px] truncate">
                            {p.heladoNombre}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-zinc-500">
                        {fechaCorta(p.fechaIngreso)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <EstadoBadge estado={p.estado} />
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold text-zinc-700 dark:text-zinc-300">
                        {p.cantidadRemanente}
                        <span className="text-zinc-400 font-normal">
                          /{p.cantidadInicial}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right text-zinc-600 dark:text-zinc-300">
                        {moneda(p.costoTotal)}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1.5">
                          <BarraProgreso
                            valor={pct}
                            color={pct >= 100 ? "emerald" : "amber"}
                            className="h-1.5"
                          />
                          <span
                            className={`text-[10px] font-bold w-8 text-right ${
                              pct >= 100
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-zinc-500"
                            }`}
                          >
                            {porcentaje(ingreso, p.costoTotal)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        +{moneda(ganancia)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tarjetas en mobile */}
          <div className="md:hidden space-y-2.5">
            {filtradas.map((p) => {
              const helado = mapaHelados.get(p.heladoId);
              const s = stats.get(p.id);
              const ingreso = s?.ingreso ?? 0;
              const ganancia = ingreso - (s?.costo ?? 0);
              const pct = p.costoTotal > 0 ? (ingreso / p.costoTotal) * 100 : 0;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 p-3"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                      style={{
                        background:
                          helado && helado.colores.length > 1
                            ? `linear-gradient(135deg, ${helado.colores.join(", ")})`
                            : helado?.colores[0] ?? "#6366f1",
                      }}
                    >
                      {helado?.icono ?? "🍦"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {p.heladoNombre}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Ingresó {fechaCorta(p.fechaIngreso)}
                      </div>
                    </div>
                    <EstadoBadge estado={p.estado} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-2.5 text-center">
                    <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 py-1.5">
                      <div className="text-[9px] uppercase font-bold text-zinc-400">
                        Stock
                      </div>
                      <div className="text-sm font-black text-zinc-800 dark:text-zinc-200">
                        {p.cantidadRemanente}
                        <span className="text-[9px] font-normal text-zinc-400">
                          /{p.cantidadInicial}
                        </span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 py-1.5">
                      <div className="text-[9px] uppercase font-bold text-zinc-400">
                        Inversión
                      </div>
                      <div className="text-sm font-black text-zinc-800 dark:text-zinc-200">
                        {moneda(p.costoTotal)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 py-1.5">
                      <div className="text-[9px] uppercase font-bold text-zinc-400">
                        Ganancia
                      </div>
                      <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                        +{moneda(ganancia)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <BarraProgreso
                      valor={pct}
                      color={pct >= 100 ? "emerald" : "amber"}
                      className="h-1.5"
                    />
                    <span className="text-[10px] font-bold text-zinc-500 w-8 text-right">
                      {porcentaje(ingreso, p.costoTotal)}%
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-400 mt-1">
                    {numero(s?.unidades ?? 0)} u. vendidas de esta partida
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
