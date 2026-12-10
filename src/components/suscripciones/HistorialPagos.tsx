"use client";

import { useEffect, useState } from "react";
import { useSuscripcion } from "@/lib/suscripciones-store";
import { fechaHora, moneda } from "@/lib/format";

const ESTADO_COLOR: Record<string, string> = {
  pendiente: "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200",
  aprobado: "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200",
  rechazado: "bg-rose-100 dark:bg-rose-900/30 text-rose-800 dark:text-rose-200",
  reembolsado: "bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200",
};

export function HistorialPagos() {
  const { suscripciones, obtenerPagos, pagos } = useSuscripcion();
  const [cargandoPagos, setCargandoPagos] = useState(false);

  const activa = suscripciones.find((s) => s.estado === "activa");

  useEffect(() => {
    if (activa) {
      setCargandoPagos(true);
      void obtenerPagos(activa.id).finally(() => setCargandoPagos(false));
    }
  }, [activa, obtenerPagos]);

  if (!activa) {
    return (
      <section className="space-y-4">
        <h2 className="text-xl font-bold">Historial de pagos</h2>
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-8 text-center">
          <p className="text-zinc-500">No tenés una suscripción activa.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Historial de pagos</h2>
      {cargandoPagos && (
        <div className="animate-pulse h-24 rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      )}
      {!cargandoPagos && pagos.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-8 text-center">
          <p className="text-zinc-500">No hay pagos registrados aún.</p>
        </div>
      )}
      {!cargandoPagos && pagos.length > 0 && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800">
                <th className="px-4 py-3 text-left text-zinc-500 font-medium">
                  Fecha
                </th>
                <th className="px-4 py-3 text-left text-zinc-500 font-medium">
                  Monto
                </th>
                <th className="px-4 py-3 text-left text-zinc-500 font-medium">
                  Estado
                </th>
                <th className="px-4 py-3 text-left text-zinc-500 font-medium">
                  Referencia
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-700">
              {pagos.map((pago) => (
                <tr key={pago.id}>
                  <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                    {fechaHora(pago.fecha)}
                  </td>
                  <td className="px-4 py-3 font-mono text-zinc-800 dark:text-zinc-200">
                    {moneda(pago.monto)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-1 rounded text-xs font-bold ${ESTADO_COLOR[pago.estado]}`}
                    >
                      {pago.estado.charAt(0).toUpperCase() +
                        pago.estado.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-zinc-500 dark:text-zinc-400">
                    {pago.referenciaExterna ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}