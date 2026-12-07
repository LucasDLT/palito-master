"use client";

import React, { useState } from "react";
import {
  Archive,
  Ban,
  CalendarCheck2,
  ChevronDown,
  History,
  PackagePlus,
  PackageX,
  PencilLine,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import type { Evento, Periodo } from "@/types";
import { fechaCompleta, fechaHora, moneda, numero } from "@/lib/format";
import { EstadoVacio } from "../ui";

function IconoEvento({ tipo }: { tipo: Evento["tipo"] }) {
  const base = "w-3.5 h-3.5";
  if (tipo === "partida_activada")
    return <PlayCircle className={`${base} text-emerald-500`} />;
  if (tipo === "partida_agotada")
    return <PackageX className={`${base} text-amber-500`} />;
  if (tipo === "partida_reiniciada")
    return <RotateCcw className={`${base} text-rose-500`} />;
  if (tipo === "periodo_cerrado")
    return <Archive className={`${base} text-indigo-500`} />;
  if (tipo === "helado_editado")
    return <PencilLine className={`${base} text-cyan-500`} />;
  if (tipo === "venta_modificada")
    return <PencilLine className={`${base} text-amber-500`} />;
  if (tipo === "venta_anulada")
    return <Ban className={`${base} text-rose-500`} />;
  return <PackagePlus className={`${base} text-cyan-500`} />;
}

export function HistorialPanel({
  periodos,
  eventos,
}: {
  periodos: Periodo[];
  eventos: Evento[];
}) {
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());

  function alternar(id: string) {
    setAbiertos((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else copia.add(id);
      return copia;
    });
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="p-2.5 rounded-2xl bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <History className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Períodos cerrados
            </h2>
            <p className="text-[11px] text-zinc-400">
              Historial archivado, sin perder ventas
            </p>
          </div>
        </div>

        {periodos.length === 0 ? (
          <EstadoVacio icono={<CalendarCheck2 className="w-6 h-6" />}>
            Todavía no cerraste ningún período.
          </EstadoVacio>
        ) : (
          <div className="space-y-2">
            {periodos.map((p) => {
              const abierto = abiertos.has(p.id);
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 overflow-hidden"
                >
                  <button
                    onClick={() => alternar(p.id)}
                    className="w-full flex items-center gap-2 p-3 text-left hover:bg-zinc-100/60 dark:hover:bg-zinc-800/50 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {p.nombre}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Cerrado el {fechaCompleta(p.fechaCierre)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-black text-zinc-900 dark:text-zinc-100">
                        {numero(p.unidades)} u.
                      </div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        +{moneda(p.ganancia)}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 transition-transform ${
                        abierto ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {abierto && (
                    <div className="px-3 pb-3 space-y-1.5 border-t border-zinc-100 dark:border-zinc-800 pt-2">
                      <div className="flex justify-between text-[11px] text-zinc-500">
                        <span>Facturación</span>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                          {moneda(p.facturacion)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-zinc-500">
                        <span>Costo</span>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                          {moneda(p.costo)}
                        </span>
                      </div>
                      {p.detalle.map((d) => (
                        <div
                          key={d.heladoId}
                          className="flex justify-between text-[11px] text-zinc-500 border-t border-dashed border-zinc-200 dark:border-zinc-700 pt-1"
                        >
                          <span className="truncate">
                            {d.heladoNombre} · {d.unidades} u.
                          </span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            +{moneda(d.ganancia)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-5 sm:p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="p-2.5 rounded-2xl bg-cyan-100 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400">
            <History className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Historial de eventos
            </h2>
            <p className="text-[11px] text-zinc-400">
              Partidas, ediciones, reinicios y ventas anuladas
            </p>
          </div>
        </div>

        {eventos.length === 0 ? (
          <EstadoVacio icono={<History className="w-6 h-6" />}>
            Sin eventos registrados.
          </EstadoVacio>
        ) : (
          <div className="relative pl-4 space-y-3 before:absolute before:left-1.5 before:top-1 before:bottom-1 before:w-px before:bg-zinc-200 dark:before:bg-zinc-800">
            {eventos.slice(0, 12).map((e) => (
              <div key={e.id} className="relative">
                <span className="absolute -left-4 top-1 w-3 h-3 rounded-full bg-white dark:bg-zinc-900 border-2 border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                  <span className="w-1 h-1 rounded-full bg-zinc-400" />
                </span>
                <div className="rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 px-2.5 py-2">
                  <div className="flex items-start gap-1.5">
                    <IconoEvento tipo={e.tipo} />
                    <div className="min-w-0">
                      <p className="text-[11px] text-zinc-700 dark:text-zinc-300 leading-snug">
                        {e.mensaje}
                      </p>
                      <span className="text-[9px] text-zinc-400">
                        {fechaHora(e.fecha)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
