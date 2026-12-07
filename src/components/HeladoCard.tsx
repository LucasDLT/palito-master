"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import type { Helado, Partida, ResultadoVenta } from "@/types";
import { moneda } from "@/lib/format";
import { PaletaPreview } from "./PaletaPreview";

interface HeladoCardProps {
  helado: Helado;
  partidas: Partida[];
  onVender: (heladoId: string, cantidad: number) => Promise<ResultadoVenta>;
  onAbrirPartida: (helado: Helado) => void;
  onEditar: (helado: Helado) => void;
}

export function HeladoCard({
  helado,
  partidas,
  onVender,
  onAbrirPartida,
  onEditar,
}: HeladoCardProps) {
  const [cantidad, setCantidad] = useState(1);
  const [vendiendo, setVendiendo] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const sinStock = helado.stockActual <= 0;
  const esAlertaStock = helado.stockActual <= helado.umbralAlerta;
  const gananciaUnitaria = helado.precioVenta - helado.precioCosto;

  const partidasHelado = partidas.filter((p) => p.heladoId === helado.id);
  const activa = partidasHelado
    .filter((p) => p.estado === "en_venta" && p.cantidadRemanente > 0)
    .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso))[0];
  const enEspera = partidasHelado.filter(
    (p) => p.estado === "en_espera" && p.cantidadRemanente > 0
  ).length;

  const maximo = Math.max(1, helado.stockActual);
  const cantidadSegura = Math.min(Math.max(1, cantidad), maximo);

  function fijarCantidad(valor: number) {
    const n = Number.isFinite(valor) ? Math.floor(valor) : 1;
    setCantidad(Math.min(Math.max(1, n), maximo));
  }

  function mostrarFeedback(mensaje: string) {
    setFeedback(mensaje);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setFeedback(null), 2500);
  }

  async function vender(n: number) {
    if (sinStock || vendiendo) return;
    const unidades = Math.min(n, helado.stockActual);
    if (unidades < 1) return;

    setError(null);
    setVendiendo(true);
    try {
      await onVender(helado.id, unidades);
      setCantidad(1);
      mostrarFeedback(
        `${unidades} ${unidades === 1 ? "unidad vendida" : "unidades vendidas"}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar la venta.");
    } finally {
      setVendiendo(false);
    }
  }

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between relative overflow-hidden">
      {esAlertaStock && (
        <div
          className={`absolute top-0 left-0 right-0 py-1 px-3 text-center text-[11px] font-bold flex items-center justify-center gap-1.5 z-10 ${
            sinStock
              ? "bg-rose-500 text-white"
              : "bg-amber-500 text-white"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          {sinStock
            ? "¡SIN STOCK! Comprá una nueva partida"
            : `¡Quedan pocas unidades! (${helado.stockActual} restantes)`}
        </div>
      )}

      <div className={esAlertaStock ? "pt-5" : ""}>
        <div className="flex items-start gap-3">
          <PaletaPreview colores={helado.colores} icono={helado.icono} tamaño="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                  helado.tipoBase === "agua"
                    ? "bg-cyan-100 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300"
                    : "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                }`}
              >
                {helado.tipoBase}
              </span>
              {helado.esDemo && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                  Ejemplo
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-1 leading-tight line-clamp-2">
              {helado.nombre}
            </h3>
            <div className="text-[11px] text-zinc-400 flex items-center gap-1 mt-0.5">
              <TrendingUp className="w-3 h-3 text-emerald-500" />
              <span>Margen: {moneda(gananciaUnitaria)} / u.</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onEditar(helado)}
            aria-label={`Editar ${helado.nombre}`}
            title="Editar helado"
            className="shrink-0 p-1.5 rounded-lg text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-4 bg-zinc-50 dark:bg-zinc-800/40 p-3 rounded-2xl border border-zinc-100 dark:border-zinc-800 text-xs">
          <div>
            <span className="text-zinc-400 block font-medium text-[10px] uppercase tracking-wide">
              Ventas del período
            </span>
            <span className="text-xl font-black text-rose-500">
              {helado.ventasTotales}
              <span className="text-[10px] font-normal text-zinc-400"> u.</span>
            </span>
          </div>
          <div className="text-right">
            <span className="text-zinc-400 block font-medium text-[10px] uppercase tracking-wide">
              Stock disponible
            </span>
            <span
              className={`text-xl font-black ${
                sinStock
                  ? "text-rose-500"
                  : esAlertaStock
                  ? "text-amber-500"
                  : "text-zinc-800 dark:text-zinc-200"
              }`}
            >
              {helado.stockActual}
              <span className="text-[10px] font-normal text-zinc-400"> u.</span>
            </span>
          </div>
        </div>

        <div className="mt-3 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center justify-between gap-2">
          <span className="truncate">
            {activa ? (
              <>
                Partida en curso:{" "}
                <strong className="text-zinc-700 dark:text-zinc-300">
                  {activa.cantidadRemanente} u.
                </strong>
                {enEspera > 0 && (
                  <span className="text-amber-600 dark:text-amber-400">
                    {" "}
                    · {enEspera} en espera
                  </span>
                )}
              </>
            ) : sinStock ? (
              <span className="text-rose-500 font-semibold">Sin partida activa</span>
            ) : (
              "—"
            )}
          </span>
          <span className="shrink-0">
            PVP <strong className="text-zinc-800 dark:text-zinc-200">{moneda(helado.precioVenta)}</strong>
          </span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
        {/* Selector de cantidad */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden bg-white dark:bg-zinc-800">
            <button
              type="button"
              aria-label="Restar uno"
              onClick={() => fijarCantidad(cantidadSegura - 1)}
              disabled={sinStock || cantidadSegura <= 1}
              className="px-2.5 py-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-40"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={1}
              max={maximo}
              value={cantidadSegura}
              disabled={sinStock}
              onChange={(e) => fijarCantidad(Number(e.target.value))}
              className="w-14 py-2 bg-transparent text-center text-sm font-black text-zinc-900 dark:text-zinc-100 focus:outline-none disabled:opacity-40 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              aria-label="Cantidad a vender"
            />
            <button
              type="button"
              aria-label="Sumar uno"
              onClick={() => fijarCantidad(cantidadSegura + 1)}
              disabled={sinStock || cantidadSegura >= helado.stockActual}
              className="px-2.5 py-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {[1, 5, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => fijarCantidad(n)}
                disabled={sinStock || helado.stockActual < n}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition disabled:opacity-40 ${
                  cantidadSegura === n
                    ? "bg-rose-500 text-white border-rose-500"
                    : "bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`grid gap-2 ${
            cantidadSegura > 1 ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          <button
            onClick={() => vender(1)}
            disabled={sinStock || vendiendo}
            className="py-2.5 px-3 rounded-2xl font-bold text-xs shadow-md shadow-rose-500/20 transition-all flex items-center justify-center gap-1.5 bg-rose-500 hover:bg-rose-600 text-white active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingCart className="w-4 h-4" />
            {vendiendo ? "Registrando..." : sinStock ? "Agotado" : "Vender +1"}
          </button>
          {cantidadSegura > 1 && (
            <button
              onClick={() => vender(cantidadSegura)}
              disabled={sinStock || vendiendo}
              className="py-2.5 px-3 rounded-2xl font-bold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-rose-500 dark:hover:bg-rose-500 dark:hover:text-white active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShoppingCart className="w-4 h-4" />
              {vendiendo ? "..." : `Vender ${cantidadSegura}`}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAbrirPartida(helado)}
          className="w-full py-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-[11px] font-bold text-zinc-500 dark:text-zinc-400 hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/10 transition flex items-center justify-center gap-1.5"
        >
          <PackagePlus className="w-3.5 h-3.5" />
          Ingresar nueva partida
        </button>

        {feedback && (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {feedback}
          </div>
        )}
        {error && (
          <div className="flex items-start gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
