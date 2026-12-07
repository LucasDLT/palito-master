"use client";

import React, { useState } from "react";
import { CloudUpload, Package, Receipt, Sparkles, Trash2 } from "lucide-react";
import { useAppStore } from "@/lib/app-store";
import { moneda } from "@/lib/format";
import { Boton, Modal } from "./ui";

/**
 * Se muestra cuando un invitado con cambios inicia sesión: le permite
 * importar la sesión en memoria a su cuenta o descartarla.
 */
export function ImportSessionModal() {
  const { pendingImport, importarSesion, descartarImportacion } = useAppStore();
  const [cargando, setCargando] = useState<"importar" | "descartar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!pendingImport) return null;

  const helados = pendingImport.helados.length;
  const ventasValidas = pendingImport.ventas.filter((v) => !v.anulada);
  const ventas = ventasValidas.length;
  const unidades = ventasValidas.reduce((acc, v) => acc + v.cantidad, 0);
  const facturacion = ventasValidas.reduce((acc, v) => acc + v.total, 0);

  async function importar() {
    setCargando("importar");
    setError(null);
    try {
      await importarSesion();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo importar la sesión."
      );
      setCargando(null);
    }
  }

  function descartar() {
    setCargando("descartar");
    descartarImportacion();
    setCargando(null);
  }

  return (
    <Modal
      open
      onClose={descartar}
      bloqueante
      title="¿Importamos esta sesión?"
      subtitle="Iniciaste sesión con cambios hechos como invitado."
      icon={
        <span className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-500">
          <CloudUpload className="w-5 h-5" />
        </span>
      }
      size="md"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Boton
            variante="secondary"
            onClick={descartar}
            cargando={cargando === "descartar"}
          >
            <Trash2 className="w-4 h-4" />
            Empezar de cero
          </Boton>
          <Boton onClick={importar} cargando={cargando === "importar"}>
            <CloudUpload className="w-4 h-4" />
            Importar a mi cuenta
          </Boton>
        </div>
      }
    >
      <div className="space-y-4 text-sm text-zinc-600 dark:text-zinc-300">
        <p>
          Esta sesión tiene datos en memoria (incluidos los ejemplos). Si los
          importás, se guardan en tu cuenta y quedan disponibles en cualquier
          dispositivo.
        </p>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 p-3">
            <Package className="w-4 h-4 text-rose-500 mb-1" />
            <div className="text-lg font-black text-zinc-900 dark:text-zinc-100">{helados}</div>
            <div className="text-[10px] uppercase font-bold text-zinc-400">Helados</div>
          </div>
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 p-3">
            <Receipt className="w-4 h-4 text-cyan-500 mb-1" />
            <div className="text-lg font-black text-zinc-900 dark:text-zinc-100">{ventas}</div>
            <div className="text-[10px] uppercase font-bold text-zinc-400">Ventas</div>
            <div className="text-[10px] text-zinc-400">{unidades} u.</div>
          </div>
          <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-100 dark:border-zinc-800 p-3">
            <Sparkles className="w-4 h-4 text-emerald-500 mb-1" />
            <div className="text-lg font-black text-zinc-900 dark:text-zinc-100">
              {moneda(facturacion)}
            </div>
            <div className="text-[10px] uppercase font-bold text-zinc-400">Facturado</div>
          </div>
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          Si elegís <strong>Empezar de cero</strong>, no se borra nada de tu
          cuenta: simplemente se descarta lo hecho como invitado.
        </p>

        {error && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
