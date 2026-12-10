"use client";

import { useState } from "react";
import { Download, CloudUpload, Save } from "lucide-react";
import { useAppStore } from "@/lib/app-store";
import {
  construirRespaldo,
  descargarRespaldo,
  validarRespaldo,
  resumenRespaldo,
} from "@/lib/exportar-sesion";
import { RequierePremium } from "./RequierePremium";

export function ExportarSesion() {
  const { helados, partidas, ventas, eventos, periodos, prepararImportacion, mode } = useAppStore();
  const [resumen, setResumen] = useState<ReturnType<typeof resumenRespaldo> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archivoOk, setArchivoOk] = useState(false);

  const handleExportar = () => {
    const json = construirRespaldo({ helados, partidas, ventas, eventos, periodos });
    descargarRespaldo(json);
  };

  const handleArchivoSeleccionado = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setError(null);
    setResumen(null);
    setArchivoOk(false);
    if (!file) return;

    const lector = new FileReader();
    lector.onload = (ev) => {
      const texto = String(ev.target?.result ?? "");
      const resultado = validarRespaldo(texto);
      if (!resultado.valido || !resultado.estado) {
        setError(resultado.error ?? "Archivo inválido.");
        return;
      }
      setResumen(resumenRespaldo(resultado.estado));
      setArchivoOk(true);
      // deja lista la importación; el modal global de la app la confirma
      prepararImportacion(resultado.estado);
    };
    lector.readAsText(file);
    e.target.value = "";
  };

  return (
    <section className="space-y-6">
      <RequierePremium>
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold">Exportar / Importar sesión</h3>
              <p className="text-zinc-500 text-sm">
                Descargá un respaldo con todos tus helados, partidas, ventas y períodos. Solo disponible en plan Premium.
              </p>
              {mode !== "cloud" && (
                <p className="text-amber-600 text-xs mt-1">Para importar en la nube necesitás iniciar sesión y tener el correo verificado.</p>
              )}
            </div>
            <Save className="w-6 h-6 text-zinc-500" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={handleExportar}
              className="bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
            >
              <Download className="w-4 h-4" /> Exportar respaldo
            </button>
            <label className="bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition cursor-pointer">
              <CloudUpload className="w-4 h-4" /> Importar respaldo
              <input type="file" accept=".json" className="hidden" onChange={handleArchivoSeleccionado} />
            </label>
          </div>

          {resumen && (
            <div className="mt-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
              <h4 className="text-sm font-bold text-blue-800 dark:text-blue-300 mb-2">Archivo válido</h4>
              <ul className="text-xs text-blue-700 dark:text-blue-400 space-y-1">
                <li>• Helados: {resumen.helados}</li>
                <li>• Partidas: {resumen.partidas}</li>
                <li>• Ventas: {resumen.ventas}</li>
                <li>• Eventos: {resumen.eventos}</li>
                <li>• Períodos: {resumen.periodos}</li>
              </ul>
              {archivoOk && <p className="mt-2 text-xs text-blue-700 dark:text-blue-300">Confirmá la importación en el aviso que apareció en pantalla.</p>}
            </div>
          )}

          {error && (
            <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-sm">
              {error}
            </div>
          )}
        </div>
      </RequierePremium>
    </section>
  );
}
