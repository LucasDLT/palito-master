"use client";

import React, { useState } from "react";
import { AlertTriangle, PackagePlus, TrendingUp } from "lucide-react";
import type { Helado, Partida } from "@/types";
import { moneda } from "@/lib/format";
import { Boton, Modal } from "./ui";

interface AgregarPartidaModalProps {
  helado: Helado;
  partidas: Partida[];
  onClose: () => void;
  onGuardar: (cantidad: number, costoUnitario: number) => Promise<void>;
}

export function AgregarPartidaModal({
  helado,
  partidas,
  onClose,
  onGuardar,
}: AgregarPartidaModalProps) {
  const [cantidad, setCantidad] = useState(50);
  const [costoUnitario, setCostoUnitario] = useState(helado.precioCosto);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remanente = partidas
    .filter((p) => p.heladoId === helado.id && p.estado !== "agotada")
    .reduce((acc, p) => acc + p.cantidadRemanente, 0);

  const inversion = cantidad * costoUnitario;
  const gananciaEstimada = (helado.precioVenta - costoUnitario) * cantidad;
  const enEspera = remanente > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cantidad < 1) {
      setError("La cantidad debe ser mayor a cero.");
      return;
    }
    if (costoUnitario < 0) {
      setError("El costo no puede ser negativo.");
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      await onGuardar(Number(cantidad), Number(costoUnitario));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo agregar la partida."
      );
      setGuardando(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Ingresar nueva partida"
      subtitle={helado.nombre}
      icon={
        <span className="p-2.5 rounded-2xl bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
          <PackagePlus className="w-5 h-5" />
        </span>
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 p-3">
            <span className="text-[10px] uppercase font-bold tracking-wide text-zinc-400 block">
              Stock actual
            </span>
            <span className="text-xl font-black text-zinc-900 dark:text-zinc-100">
              {helado.stockActual} u.
            </span>
            <span className="block text-[10px] text-zinc-400 mt-0.5">
              {remanente} u. de partidas abiertas
            </span>
          </div>
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 p-3">
            <span className="text-[10px] uppercase font-bold tracking-wide text-zinc-400 block">
              Precio de venta
            </span>
            <span className="text-xl font-black text-zinc-900 dark:text-zinc-100">
              {moneda(helado.precioVenta)}
            </span>
            <span className="block text-[10px] text-zinc-400 mt-0.5">por unidad</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Cantidad comprada
            </label>
            <input
              type="number"
              min={1}
              required
              value={cantidad}
              onChange={(e) => setCantidad(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Costo unitario
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-sm">
                $
              </span>
              <input
                type="number"
                min={0}
                required
                value={costoUnitario}
                onChange={(e) => setCostoUnitario(Number(e.target.value))}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-zinc-500">Inversión de la partida</span>
            <span className="font-black text-zinc-900 dark:text-zinc-100">
              {moneda(inversion)}
            </span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-zinc-500 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> Ganancia estimada
            </span>
            <span className="font-black text-emerald-600 dark:text-emerald-400">
              +{moneda(gananciaEstimada)}
            </span>
          </div>
        </div>

        {enEspera && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 px-3.5 py-3 text-xs text-amber-800 dark:text-amber-300 leading-snug">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Todavía quedan <strong>{remanente} unidades</strong> de la partida
              anterior. La nueva partida queda <strong>en espera</strong>: se
              seguirán vendiendo primero las unidades del remanente y contarán para
              la partida anterior. Cuando se agoten, esta partida entra en curso
              automáticamente.
            </span>
          </div>
        )}

        {!enEspera && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 px-3.5 py-2.5 text-[11px] text-emerald-700 dark:text-emerald-300">
            No hay remanente: esta partida entra en curso de inmediato.
          </div>
        )}

        {error && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Boton type="button" variante="secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </Boton>
          <Boton type="submit" variante="success" cargando={guardando}>
            <PackagePlus className="w-4 h-4" />
            Agregar partida
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
