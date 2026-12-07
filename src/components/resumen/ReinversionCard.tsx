"use client";

import React, { useMemo, useState } from "react";
import {
  BadgeCheck,
  Coins,
  PackagePlus,
  PiggyBank,
  RotateCcw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { Helado, Partida, Venta } from "@/types";
import { moneda, numero, porcentaje } from "@/lib/format";
import { BarraProgreso, Segmentado } from "../ui";

interface ReinversionCardProps {
  helados: Helado[];
  partidas: Partida[];
  ventas: Venta[];
}

interface StatsPartida {
  unidades: number;
  ingreso: number;
  costo: number;
}

export function ReinversionCard({
  helados,
  partidas,
  ventas,
}: ReinversionCardProps) {
  const [modo, setModo] = useState<"total" | "partida">("total");
  const [heladoSel, setHeladoSel] = useState("");
  const [partidaSel, setPartidaSel] = useState("");

  const statsPorPartida = useMemo(() => {
    const mapa = new Map<string, StatsPartida>();
    ventas.forEach((v) => {
      if (v.anulada) return;
      v.asignaciones.forEach((a) => {
        const actual = mapa.get(a.partidaId) ?? {
          unidades: 0,
          ingreso: 0,
          costo: 0,
        };
        actual.unidades += a.cantidad;
        actual.ingreso += a.cantidad * v.precioUnitario;
        actual.costo += a.cantidad * a.costoUnitario;
        mapa.set(a.partidaId, actual);
      });
    });
    return mapa;
  }, [ventas]);

  const conPartidas = useMemo(
    () => helados.filter((h) => partidas.some((p) => p.heladoId === h.id)),
    [helados, partidas]
  );

  const heladoEfectivo =
    conPartidas.find((h) => h.id === heladoSel) ?? conPartidas[0];
  const partidasHelado = useMemo(
    () =>
      partidas
        .filter((p) => p.heladoId === heladoEfectivo?.id)
        .sort((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso)),
    [partidas, heladoEfectivo?.id]
  );
  const partidaActiva =
    partidasHelado.find((p) => p.estado === "en_venta") ?? partidasHelado[0];
  const partidaEfectiva =
    partidasHelado.find((p) => p.id === partidaSel) ?? partidaActiva;

  const totalInversion = partidas.reduce((acc, p) => acc + p.costoTotal, 0);
  const ventasValidas = ventas.filter((v) => !v.anulada);
  const totalIngreso = ventasValidas.reduce((acc, v) => acc + v.total, 0);
  const totalGanancia = ventasValidas.reduce((acc, v) => acc + v.ganancia, 0);
  const totalUnidades = ventasValidas.reduce((acc, v) => acc + v.cantidad, 0);
  const precioPromedio = totalUnidades > 0 ? totalIngreso / totalUnidades : 0;

  const partidasOrdenadas = [...partidas].sort((a, b) =>
    b.fechaIngreso.localeCompare(a.fechaIngreso)
  );
  const costoReferencia =
    partidasOrdenadas[0]?.costoUnitario ??
    helados[0]?.precioCosto ??
    0;
  const costoPromedioPartida =
    partidas.length > 0 ? totalInversion / partidas.length : 0;

  const inversion =
    modo === "total" ? totalInversion : partidaEfectiva?.costoTotal ?? 0;
  const ingreso =
    modo === "total"
      ? totalIngreso
      : statsPorPartida.get(partidaEfectiva?.id ?? "")?.ingreso ?? 0;
  const ganancia =
    modo === "total"
      ? totalGanancia
      : ingreso - (statsPorPartida.get(partidaEfectiva?.id ?? "")?.costo ?? 0);
  const recuperadoPct = inversion > 0 ? (ingreso / inversion) * 100 : 0;
  const faltan = Math.max(0, inversion - ingreso);
  const precioReferencia =
    modo === "total"
      ? precioPromedio
      : heladoEfectivo?.precioVenta ?? precioPromedio;
  const unidadesFaltantes =
    faltan > 0 && precioReferencia > 0
      ? Math.ceil(faltan / precioReferencia)
      : 0;

  const costoReferenciaRecompra =
    modo === "total"
      ? costoReferencia
      : partidaEfectiva?.costoUnitario ?? costoReferencia;
  const costoPartidaRecompra =
    modo === "total"
      ? costoPromedioPartida
      : partidaEfectiva?.costoTotal ?? costoPromedioPartida;

  const recompraUnidades =
    costoReferenciaRecompra > 0
      ? Math.floor(Math.max(0, ganancia) / costoReferenciaRecompra)
      : 0;
  const recompraPartidas =
    costoPartidaRecompra > 0
      ? Math.floor(Math.max(0, ganancia) / costoPartidaRecompra)
      : 0;

  const recuperada = ingreso >= inversion && inversion > 0;

  return (
    <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="p-2.5 rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <PiggyBank className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Reinversión
            </h2>
            <p className="text-[11px] text-zinc-400">
              ¿Ya recuperaste la inversión? ¿Podés comprar otra partida?
            </p>
          </div>
        </div>
        <Segmentado
          value={modo}
          onChange={(v) => setModo(v)}
          opciones={[
            { value: "total", label: "Total acumulado" },
            { value: "partida", label: "Por partida" },
          ]}
        />
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {modo === "partida" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-zinc-400 mb-1">
                Helado
              </label>
              <select
                value={heladoEfectivo?.id ?? ""}
                onChange={(e) => {
                  setHeladoSel(e.target.value);
                  setPartidaSel("");
                }}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
              >
                {conPartidas.length === 0 && <option value="">Sin partidas</option>}
                {conPartidas.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wide text-zinc-400 mb-1">
                Partida
              </label>
              <select
                value={partidaEfectiva?.id ?? ""}
                onChange={(e) => setPartidaSel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs font-semibold"
              >
                {partidasHelado.length === 0 && <option value="">Sin partidas</option>}
                {partidasHelado.map((p) => (
                  <option key={p.id} value={p.id}>
                    {new Date(p.fechaIngreso).toLocaleDateString("es-AR", {
                      day: "2-digit",
                      month: "short",
                    })}{" "}
                    · {p.cantidadInicial} u. ·{" "}
                    {p.estado === "en_venta"
                      ? "en curso"
                      : p.estado === "en_espera"
                      ? "en espera"
                      : "agotada"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {inversion === 0 ? (
          <div className="p-6 text-center text-sm text-zinc-400 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800">
            Todavía no hay partidas registradas para calcular la reinversión.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                  <TrendingUp className="w-3.5 h-3.5" /> Ganancia
                </div>
                <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  +{moneda(ganancia)}
                </div>
              </div>
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-500">
                  <Coins className="w-3.5 h-3.5" /> Inversión
                </div>
                <div className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-zinc-100">
                  {moneda(inversion)}
                </div>
              </div>
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-500">
                  <Wallet className="w-3.5 h-3.5" /> Ingresos
                </div>
                <div className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-zinc-100">
                  {moneda(ingreso)}
                </div>
              </div>
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-500">
                  <RotateCcw className="w-3.5 h-3.5" /> Recuperado
                </div>
                <div
                  className={`text-xl sm:text-2xl font-black ${
                    recuperada
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {porcentaje(ingreso, inversion)}%
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-500 mb-1.5">
                <span>Recuperación de la inversión</span>
                <span>
                  {moneda(ingreso)} / {moneda(inversion)}
                </span>
              </div>
              <BarraProgreso
                valor={recuperadoPct}
                color={recuperada ? "emerald" : "amber"}
                className="h-2.5"
              />
              <p className="text-[11px] text-zinc-500 mt-1.5">
                {recuperada
                  ? "La inversión ya está cubierta con las ventas."
                  : `Faltan ${moneda(faltan)} para recuperar la inversión${
                      unidadesFaltantes > 0
                        ? ` (~${numero(unidadesFaltantes)} unidades a ${moneda(
                            precioReferencia
                          )})`
                        : ""
                    }.`}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className={`rounded-2xl border p-3.5 ${
                  recompraPartidas > 0
                    ? "border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/70 dark:bg-emerald-950/20"
                    : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/30"
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-zinc-500 mb-1">
                  <PackagePlus className="w-3.5 h-3.5" /> Capacidad de recompra
                </div>
                <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {numero(recompraUnidades)} unidades
                </div>
                <div className="text-[11px] text-zinc-500">
                  {recompraPartidas > 0
                    ? `o ${numero(recompraPartidas)} partida${
                        recompraPartidas === 1 ? "" : "s"
                      } completa${recompraPartidas === 1 ? "" : "s"}`
                    : "Todavía no alcanza para una partida completa"}
                </div>
              </div>

              <div
                className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${
                  recuperada
                    ? "border-emerald-200 dark:border-emerald-900/40 bg-emerald-50 dark:bg-emerald-950/20"
                    : "border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/20"
                }`}
              >
                {recuperada ? (
                  <BadgeCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Coins className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="text-[11px] leading-snug text-zinc-700 dark:text-zinc-300">
                  {recuperada ? (
                    <>
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        Inversión recuperada.
                      </strong>{" "}
                      Con la ganancia podés costear nueva mercadería sin poner plata
                      de tu bolsillo.
                    </>
                  ) : (
                    <>
                      <strong className="text-amber-700 dark:text-amber-300">
                        Aún no recuperaste la inversión.
                      </strong>{" "}
                      Seguí vendiendo: faltan {moneda(faltan)} de ingresos.
                    </>
                  )}
                </div>
              </div>
            </div>

            <p className="text-[10px] text-zinc-400">
              {modo === "total"
                ? "El total acumulado incluye también las ventas archivadas en períodos cerrados."
                : "La ganancia se calcula solo con las unidades vendidas de esta partida (FIFO)."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
