"use client";

import { useCallback, useMemo, useState } from "react";
import { Crown, Download, FileText, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/lib/app-store";
import { useAuth } from "@/lib/auth";
import { descargarInformePdf } from "@/lib/informe-pdf";
import { useColoresApp } from "@/lib/personalizacion";
import { useRequierePremium } from "@/lib/premium";
import { Boton, Toasts, type ToastItem, type ToastTipo } from "@/components/ui";

export function ExportarSesion() {
  const router = useRouter();
  const { user } = useAuth();
  const { helados, partidas, ventas, eventos, periodos } = useAppStore();
  const { colores } = useColoresApp();
  const { tieneAcceso, loading: cargandoAcceso } = useRequierePremium();

  const [opcion, setOpcion] = useState("actual");
  const [generando, setGenerando] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((mensaje: string, tipo: ToastTipo = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const periodosOrdenados = useMemo(
    () => [...periodos].sort((a, b) => b.fechaCierre.localeCompare(a.fechaCierre)),
    [periodos]
  );
  const ultimoPeriodo = periodosOrdenados[0] ?? null;

  const periodoSeleccionado = useMemo(() => {
    if (!tieneAcceso) return ultimoPeriodo;
    if (opcion === "actual") return null;
    return periodos.find((p) => p.id === opcion) ?? null;
  }, [tieneAcceso, ultimoPeriodo, opcion, periodos]);

  const etiquetaPeriodo = periodoSeleccionado
    ? `${periodoSeleccionado.nombre} · ${periodoSeleccionado.detalle.length} sabores`
    : "Estado actual (en vivo)";

  const handleDescargar = useCallback(async () => {
    setGenerando(true);
    pushToast("Generando informe PDF…", "info");
    try {
      await descargarInformePdf({
        estado: { helados, partidas, ventas, eventos, periodos },
        periodo: periodoSeleccionado,
        colores,
        owner: { email: user?.email, nombre: user?.displayName },
      });
      pushToast("Informe PDF descargado.", "success");
    } catch {
      pushToast("No se pudo generar el PDF. Intentá de nuevo.", "error");
    } finally {
      setGenerando(false);
    }
  }, [
    colores,
    eventos,
    helados,
    partidas,
    periodoSeleccionado,
    periodos,
    pushToast,
    user,
    ventas,
  ]);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-app-border bg-app-surface p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold">Descargar informe</h3>
            <p className="text-app-muted text-sm">
              Un PDF con resumen, tablas y los colores de tu app. Listo para
              imprimir o compartir.
            </p>
          </div>
          <FileText className="w-6 h-6 text-app-muted shrink-0" />
        </div>

        {cargandoAcceso ? (
          <div className="flex items-center gap-2 text-xs font-semibold text-app-muted mb-4">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando opciones…
          </div>
        ) : tieneAcceso ? (
          <div className="mb-5">
            <label
              htmlFor="periodo-informe"
              className="block text-sm font-medium text-app-text mb-2"
            >
              Período a incluir
            </label>
            <select
              id="periodo-informe"
              value={opcion}
              onChange={(e) => setOpcion(e.target.value)}
              className="w-full rounded-xl border border-app-border bg-app-surface px-3 py-2.5 text-sm font-semibold text-app-text outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="actual">Estado actual (en vivo)</option>
              {periodosOrdenados.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} · hasta {new Date(p.fechaCierre).toLocaleDateString("es-AR")}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="mb-5 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <Lock className="w-4 h-4 text-brand-ink shrink-0" />
            <span className="text-xs font-bold text-brand-ink">
              Informe del último período: {etiquetaPeriodo}
            </span>
            <button
              type="button"
              onClick={() => router.push("/suscripciones")}
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-ink hover:underline"
            >
              <Crown className="w-3.5 h-3.5" /> Elegí cualquier período con Premium
            </button>
          </div>
        )}

        <Boton
          onClick={() => void handleDescargar()}
          cargando={generando}
          className="w-full sm:w-auto"
        >
          {!generando && <Download className="w-4 h-4" />}
          Descargar informe PDF
        </Boton>
      </div>

      <Toasts toasts={toasts} />
    </section>
  );
}
