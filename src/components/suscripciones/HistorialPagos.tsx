"use client";

import { useEffect, useState } from "react";
import { useSuscripcion } from "@/lib/suscripciones-store";
import { fechaHora, moneda } from "@/lib/format";

const ESTADO_COLOR: Record<string, string> = {
  pendiente: "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200",
  aprobado: "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200",
  rechazado: "bg-brand-soft text-brand-ink-ink",
  reembolsado: "bg-app-surface-2 text-app-text",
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
        <div className="rounded-xl border border-dashed border-app-border bg-app-surface p-8 text-center">
          <p className="text-app-muted">No tenés una suscripción activa.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Historial de pagos</h2>
      {cargandoPagos && (
        <div className="animate-pulse h-24 rounded-xl bg-app-surface-2" />
      )}
      {!cargandoPagos && pagos.length === 0 && (
        <div className="rounded-xl border border-dashed border-app-border bg-app-surface p-8 text-center">
          <p className="text-app-muted">No hay pagos registrados aún.</p>
        </div>
      )}
      {!cargandoPagos && pagos.length > 0 && (
        <div className="rounded-xl border border-app-border bg-app-surface overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-app-border bg-app-surface-2">
                <th className="px-4 py-3 text-left text-app-muted font-medium">
                  Fecha
                </th>
                <th className="px-4 py-3 text-left text-app-muted font-medium">
                  Monto
                </th>
                <th className="px-4 py-3 text-left text-app-muted font-medium">
                  Estado
                </th>
                <th className="px-4 py-3 text-left text-app-muted font-medium">
                  Referencia
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border">
              {pagos.map((pago) => (
                <tr key={pago.id}>
                  <td className="px-4 py-3 text-app-muted">
                    {fechaHora(pago.fecha)}
                  </td>
                  <td className="px-4 py-3 font-mono text-app-text">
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
                  <td className="px-4 py-3 text-app-muted">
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