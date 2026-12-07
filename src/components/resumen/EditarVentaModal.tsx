"use client";

import React, { useState } from "react";
import { Ban, Pencil, Save } from "lucide-react";
import type { EditarVentaInput, Venta } from "@/types";
import {
  aInputFechaHora,
  deInputFechaHora,
  fechaHora,
  moneda,
} from "@/lib/format";
import { Boton, Modal } from "../ui";

interface EditarVentaModalProps {
  venta: Venta;
  onClose: () => void;
  onGuardar: (input: EditarVentaInput) => Promise<void>;
}

export function EditarVentaModal({
  venta,
  onClose,
  onGuardar,
}: EditarVentaModalProps) {
  const [cantidad, setCantidad] = useState(venta.cantidad);
  const [precioUnitario, setPrecioUnitario] = useState(venta.precioUnitario);
  const [fecha, setFecha] = useState(aInputFechaHora(venta.fecha));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = Math.max(0, cantidad) * Math.max(0, precioUnitario);
  const diferenciaUnidades = cantidad - venta.cantidad;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cantidad < 1) {
      setError("La cantidad debe ser mayor a cero.");
      return;
    }
    if (precioUnitario < 0) {
      setError("El precio no puede ser negativo.");
      return;
    }
    const fechaISO = deInputFechaHora(fecha);
    if (!fechaISO) {
      setError("Ingresá una fecha y hora válidas.");
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      await onGuardar({
        cantidad: Number(cantidad),
        precioUnitario: Number(precioUnitario),
        fecha: fechaISO,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la venta."
      );
      setGuardando(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Editar venta"
      subtitle={venta.heladoNombre}
      icon={
        <span className="p-2.5 rounded-2xl bg-cyan-100 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400">
          <Pencil className="w-5 h-5" />
        </span>
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-[11px] text-zinc-500">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 px-3 py-2">
            <span className="block text-[9px] uppercase font-bold text-zinc-400">
              Registrada
            </span>
            {fechaHora(venta.fecha)}
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 px-3 py-2">
            <span className="block text-[9px] uppercase font-bold text-zinc-400">
              Estado
            </span>
            {venta.periodoId ? "Archivada" : "Abierta"}
            {venta.modificada ? " · Modificada" : ""}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Cantidad
            </label>
            <input
              type="number"
              min={1}
              required
              value={cantidad}
              onChange={(e) => setCantidad(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-bold"
            />
            {diferenciaUnidades !== 0 && (
              <p className="text-[10px] mt-1 text-zinc-400">
                {diferenciaUnidades > 0
                  ? `Se toman ${diferenciaUnidades} u. adicionales por FIFO.`
                  : `Se devuelven ${Math.abs(diferenciaUnidades)} u. a sus partidas.`}
              </p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
              Precio unitario
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-sm">
                $
              </span>
              <input
                type="number"
                min={0}
                required
                value={precioUnitario}
                onChange={(e) => setPrecioUnitario(Number(e.target.value))}
                className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
            Fecha y hora
          </label>
          <input
            type="datetime-local"
            required
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold"
          />
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-zinc-500">Total anterior</span>
            <span className="font-bold text-zinc-600 dark:text-zinc-400">
              {moneda(venta.total)}
            </span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-zinc-500">Total nuevo</span>
            <span className="font-black text-zinc-900 dark:text-zinc-100">
              {moneda(total)}
            </span>
          </div>
        </div>

        {venta.periodoId && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50 dark:bg-indigo-950/20 px-3.5 py-3 text-[11px] text-indigo-700 dark:text-indigo-300 leading-snug">
            <Ban className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Esta venta pertenece a un período cerrado. Al guardar se recalcularán
              los totales de ese período y la venta quedará marcada como modificada.
            </span>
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
          <Boton type="submit" cargando={guardando}>
            <Save className="w-4 h-4" />
            Guardar cambios
          </Boton>
        </div>
      </form>
    </Modal>
  );
}
