"use client";

import React, { useMemo, useState } from "react";
import {
  Archive,
  Ban,
  ChevronDown,
  Layers,
  Pencil,
  Receipt,
} from "lucide-react";
import type { EditarVentaInput, Helado, Venta } from "@/types";
import { fechaHora, moneda } from "@/lib/format";
import { ConfirmDialog, EstadoVacio, Segmentado } from "../ui";
import { EditarVentaModal } from "./EditarVentaModal";

type Filtro = "todas" | "abiertas" | "archivadas" | "anuladas";

function EtiquetaVenta({ venta }: { venta: Venta }) {
  if (venta.anulada) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-md bg-rose-100 dark:bg-rose-950/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700 dark:text-rose-300">
        <Ban className="w-3 h-3" /> Anulada
      </span>
    );
  }
  return (
    <>
      {venta.periodoId && (
        <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
          <Archive className="w-3 h-3" /> Archivada
        </span>
      )}
      {venta.modificada && (
        <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-300">
          <Pencil className="w-3 h-3" /> Modificada
        </span>
      )}
    </>
  );
}

export function DetalleVentas({
  ventas,
  helados,
  onEditarVenta,
  onAnularVenta,
}: {
  ventas: Venta[];
  helados: Helado[];
  onEditarVenta: (ventaId: string, input: EditarVentaInput) => Promise<void>;
  onAnularVenta: (ventaId: string) => Promise<void>;
}) {
  const [visibles, setVisibles] = useState(12);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [ventaEditar, setVentaEditar] = useState<Venta | null>(null);
  const [ventaAnular, setVentaAnular] = useState<Venta | null>(null);

  const mapaHelados = useMemo(
    () => new Map(helados.map((h) => [h.id, h])),
    [helados]
  );

  const filtradas = useMemo(() => {
    const ordenadas = [...ventas].sort((a, b) =>
      b.fecha.localeCompare(a.fecha)
    );
    if (filtro === "abiertas") {
      return ordenadas.filter((v) => !v.anulada && !v.periodoId);
    }
    if (filtro === "archivadas") {
      return ordenadas.filter((v) => !v.anulada && Boolean(v.periodoId));
    }
    if (filtro === "anuladas") {
      return ordenadas.filter((v) => v.anulada);
    }
    return ordenadas;
  }, [ventas, filtro]);

  const anuladas = ventas.filter((v) => v.anulada).length;

  return (
    <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2.5 rounded-2xl bg-cyan-100 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-400">
            <Receipt className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Historial de ventas
            </h2>
            <p className="text-[11px] text-zinc-400">
              Abiertas, archivadas y anuladas · {ventas.length} en total
              {anuladas > 0 ? ` · ${anuladas} anuladas` : ""}
            </p>
          </div>
        </div>

        <Segmentado
          value={filtro}
          onChange={(v) => {
            setFiltro(v);
            setVisibles(12);
          }}
          opciones={[
            { value: "todas", label: "Todas" },
            { value: "abiertas", label: "Abiertas" },
            { value: "archivadas", label: "Archivadas" },
            { value: "anuladas", label: "Anuladas" },
          ]}
        />
      </div>

      {filtradas.length === 0 ? (
        <EstadoVacio icono={<Receipt className="w-6 h-6" />}>
          No hay ventas con este filtro.
        </EstadoVacio>
      ) : (
        <>
          <div className="space-y-2">
            {filtradas.slice(0, visibles).map((venta) => {
              const helado = mapaHelados.get(venta.heladoId);
              return (
                <div
                  key={venta.id}
                  className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${
                    venta.anulada
                      ? "border-rose-100 dark:border-rose-950/40 bg-rose-50/40 dark:bg-rose-950/10 opacity-70"
                      : "border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30"
                  }`}
                >
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                    style={{
                      background:
                        helado && helado.colores.length > 1
                          ? `linear-gradient(135deg, ${helado.colores.join(", ")})`
                          : helado?.colores[0] ?? "#f43f5e",
                    }}
                  >
                    {helado?.icono ?? "🍦"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-bold truncate ${
                        venta.anulada
                          ? "text-zinc-500 line-through"
                          : "text-zinc-900 dark:text-zinc-100"
                      }`}
                    >
                      {venta.heladoNombre}
                      <span className="ml-1.5 text-rose-500 font-black no-underline">
                        ×{venta.cantidad}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                      <span>{fechaHora(venta.fecha)}</span>
                      <span>· {moneda(venta.precioUnitario)} / u.</span>
                      {venta.asignaciones.length > 1 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                          <Layers className="w-3 h-3" />
                          {venta.asignaciones.length} partidas
                        </span>
                      )}
                      <EtiquetaVenta venta={venta} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-xs font-black ${
                        venta.anulada
                          ? "text-zinc-400 line-through"
                          : "text-zinc-900 dark:text-zinc-100"
                      }`}
                    >
                      {moneda(venta.total)}
                    </div>
                    <div
                      className={`text-[10px] font-semibold ${
                        venta.anulada
                          ? "text-zinc-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {venta.anulada ? "No cuenta" : `+${moneda(venta.ganancia)}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setVentaEditar(venta)}
                      disabled={Boolean(venta.anulada)}
                      aria-label="Editar venta"
                      title="Editar venta"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-cyan-600 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 disabled:opacity-30 disabled:cursor-not-allowed transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setVentaAnular(venta)}
                      disabled={Boolean(venta.anulada)}
                      aria-label="Anular venta"
                      title="Anular venta"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-30 disabled:cursor-not-allowed transition"
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filtradas.length > visibles && (
            <button
              onClick={() => setVisibles((v) => v + 20)}
              className="mt-3 w-full flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 py-2 text-[11px] font-bold text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
            >
              <ChevronDown className="w-4 h-4" />
              Ver más ({filtradas.length - visibles} restantes)
            </button>
          )}
        </>
      )}

      {ventaEditar && (
        <EditarVentaModal
          key={ventaEditar.id}
          venta={ventaEditar}
          onClose={() => setVentaEditar(null)}
          onGuardar={(input) => onEditarVenta(ventaEditar.id, input)}
        />
      )}

      <ConfirmDialog
        open={Boolean(ventaAnular)}
        onClose={() => setVentaAnular(null)}
        onConfirm={async () => {
          if (!ventaAnular) return;
          await onAnularVenta(ventaAnular.id);
          setVentaAnular(null);
        }}
        title="Anular venta"
        confirmLabel="Anular venta"
        palabraConfirmacion="ANULAR"
        description={
          ventaAnular ? (
            <>
              Se anulará la venta de{" "}
              <strong>
                {ventaAnular.cantidad} u. de {ventaAnular.heladoNombre}
              </strong>{" "}
              por {moneda(ventaAnular.total)}. Las unidades vuelven a sus partidas,
              se recalculan el stock, las estadísticas y el período cerrado si estaba
              archivada. La venta no se borra: queda visible como{" "}
              <strong>Anulada</strong>.
            </>
          ) : (
            ""
          )
        }
      />
    </div>
  );
}
