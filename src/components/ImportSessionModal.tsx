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
        <span className="p-2.5 rounded-2xl bg-brand-soft text-brand-ink">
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
      <div className="space-y-4 text-sm text-app-text">
        <p>
          Esta sesión tiene datos en memoria (incluidos los ejemplos). Si los
          importás, se guardan en tu cuenta y quedan disponibles en cualquier
          dispositivo.
        </p>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-app-surface-2/50 border border-app-border p-3">
            <Package className="w-4 h-4 text-brand mb-1" />
            <div className="text-lg font-black text-app-text">{helados}</div>
            <div className="text-[10px] uppercase font-bold text-app-muted">Helados</div>
          </div>
          <div className="rounded-2xl bg-app-surface-2/50 border border-app-border p-3">
            <Receipt className="w-4 h-4 text-cyan-500 mb-1" />
            <div className="text-lg font-black text-app-text">{ventas}</div>
            <div className="text-[10px] uppercase font-bold text-app-muted">Ventas</div>
            <div className="text-[10px] text-app-muted">{unidades} u.</div>
          </div>
          <div className="rounded-2xl bg-app-surface-2/50 border border-app-border p-3">
            <Sparkles className="w-4 h-4 text-emerald-500 mb-1" />
            <div className="text-lg font-black text-app-text">
              {moneda(facturacion)}
            </div>
            <div className="text-[10px] uppercase font-bold text-app-muted">Facturado</div>
          </div>
        </div>

        <p className="text-xs text-app-muted leading-relaxed">
          Si elegís <strong>Empezar de cero</strong>, no se borra nada de tu
          cuenta: simplemente se descarta lo hecho como invitado.
        </p>

        {error && (
          <div className="text-xs font-semibold text-brand-ink bg-brand-soft border border-brand/30 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
