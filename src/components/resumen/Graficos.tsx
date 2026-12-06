"use client";

import React from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { PieChart as PieIcon } from "lucide-react";
import { EstadoVacio } from "../ui";
import { useMounted } from "@/lib/hooks";
import { numero, porcentaje } from "@/lib/format";

export interface DatoGrafico {
  name: string;
  value: number;
  color: string;
}

interface GraficosResumenProps {
  datosTipo: DatoGrafico[];
  datosSabores: DatoGrafico[];
  totalUnidades: number;
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  payload?: DatoGrafico;
}

function TooltipDonut({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  total: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const valor = item?.value ?? 0;
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 shadow-xl text-xs">
      <div className="font-bold text-zinc-900 dark:text-zinc-100">
        {item?.name ?? "—"}
      </div>
      <div className="text-zinc-500 dark:text-zinc-400">
        {numero(valor)} u. · {porcentaje(valor, total)}%
      </div>
    </div>
  );
}

function Donut({
  titulo,
  descripcion,
  datos,
  centroLabel,
  centroValor,
  cargado,
}: {
  titulo: string;
  descripcion: string;
  datos: DatoGrafico[];
  centroLabel: string;
  centroValor: string;
  cargado: boolean;
}) {
  const total = datos.reduce((acc, d) => acc + d.value, 0);
  const visibles = datos.filter((d) => d.value > 0);

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4">
      <div className="mb-2">
        <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">{titulo}</h3>
        <p className="text-[11px] text-zinc-400">{descripcion}</p>
      </div>

      {visibles.length === 0 ? (
        <EstadoVacio icono={<PieIcon className="w-6 h-6" />}>
          Sin ventas en el período.
        </EstadoVacio>
      ) : (
        <>
          <div className="relative h-[200px] w-full">
            {cargado ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={datos}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="88%"
                    paddingAngle={2}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {datos.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<TooltipDonut total={total} />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-full border-8 border-zinc-100 dark:border-zinc-800 animate-pulse" />
            )}

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-zinc-900 dark:text-zinc-100 leading-none">
                {centroValor}
              </span>
              <span className="text-[10px] uppercase tracking-wider font-bold text-zinc-400 mt-1">
                {centroLabel}
              </span>
            </div>
          </div>

          <div className="mt-2 space-y-1.5">
            {datos.map((d) => (
              <div
                key={d.name}
                className="flex items-center gap-2 text-[11px]"
                title={`${d.name}: ${d.value} u.`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: d.color }}
                />
                <span className="flex-1 truncate text-zinc-600 dark:text-zinc-300">
                  {d.name}
                </span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {numero(d.value)} u.
                </span>
                <span className="text-zinc-400 w-8 text-right">
                  {porcentaje(d.value, total)}%
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function GraficosResumen({
  datosTipo,
  datosSabores,
  totalUnidades,
}: GraficosResumenProps) {
  const cargado = useMounted();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Donut
        titulo="Agua vs. crema"
        descripcion="Mix de unidades vendidas por base"
        datos={datosTipo}
        centroLabel="unidades"
        centroValor={numero(totalUnidades)}
        cargado={cargado}
      />
      <Donut
        titulo="Participación por sabor"
        descripcion="Top 5 del período + otros"
        datos={datosSabores}
        centroLabel="unidades"
        centroValor={numero(totalUnidades)}
        cargado={cargado}
      />
    </div>
  );
}
