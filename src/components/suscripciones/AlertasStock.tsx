"use client";

import { useMemo } from "react";
import { AlertTriangle, IceCream, PackageCheck } from "lucide-react";
import { useAppStore } from "@/lib/app-store";
import {
  obtenerHeladosStockBajo,
  hayStockBajo,
  contarStockBajo,
  mensajeAlertaStock,
} from "@/lib/alertas-stock";
import { RequierePremium } from "./RequierePremium";

export function AlertasStock() {
  const { helados } = useAppStore();

  const stockBajo = useMemo(() => obtenerHeladosStockBajo(helados), [helados]);
  const hay = hayStockBajo(helados);
  const total = contarStockBajo(helados);

  return (
    <section className="space-y-6">
      <RequierePremium>
        <div className="rounded-2xl border p-6">
          <div className="flex items-center gap-3 mb-4">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                hay ? "bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400" : "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
              }`}
            >
              {hay ? <AlertTriangle className="w-5 h-5" /> : <PackageCheck className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-lg font-bold">
                {hay ? "Alertas de stock bajo" : "Stock bajo control"}
              </h3>
              <p className="text-zinc-500 text-sm">
                {mensajeAlertaStock(total)}
              </p>
            </div>
          </div>

          {!hay ? (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 border border-green-100 dark:border-green-800">
              <IceCream className="w-5 h-5 mr-2 text-green-500" />
              Todos tus helados tienen stock por encima del umbral de alerta.
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                Helados que necesitan reponer:
              </p>
              {stockBajo.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-zinc-100 dark:border-zinc-700 bg-white dark:bg-zinc-800"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-700 flex items-center justify-center text-[10px] font-bold">
                      {h.nombre.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {h.nombre}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Stock actual: {h.stockActual} · Umbral: {h.umbralAlerta}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-1 rounded text-xs font-bold ${
                      h.stockActual === 0
                        ? "bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"
                        : "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {h.stockActual === 0 ? "AGOTADO" : "BAJO"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </RequierePremium>
    </section>
  );
}