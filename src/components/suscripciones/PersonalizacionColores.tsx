"use client";

import { AlertCircle, Check, Loader2, Palette } from "lucide-react";
import {
  PRESETS_TEMA,
  useColoresApp,
} from "@/lib/personalizacion";
import { RequierePremium } from "./RequierePremium";

export function PersonalizacionColores() {
  const {
    colores,
    setColores,
    resetearColores,
    cargando,
    guardando,
    error,
    soloLectura,
  } = useColoresApp();

  if (cargando) {
    return (
      <div className="animate-pulse h-48 rounded-xl bg-app-surface-2" />
    );
  }

  return (
    <section className="space-y-6">
      <RequierePremium>
        <div className="rounded-2xl border border-app-border bg-app-surface p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold">Personalizar colores</h3>
              <p className="text-app-muted text-sm">
                {soloLectura
                  ? "Estos colores los define la cuenta madre. No podés modificarlos."
                  : "Elegí los colores de toda la app. Solo Premium."}
              </p>
            </div>
            <Palette className="w-6 h-6 text-app-muted" />
          </div>

          <div className="space-y-6">
            <div>
              <label className="text-sm font-medium text-app-text mb-2 block">
                Combinaciones sugeridas
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PRESETS_TEMA.map((preset) => {
                  const activo =
                    colores.primario === preset.primario &&
                    colores.secundario === preset.secundario;

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={soloLectura}
                      onClick={() =>
                        setColores({
                          primario: preset.primario,
                          secundario: preset.secundario,
                        })
                      }
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        activo
                          ? "border-brand bg-brand-soft text-app-text"
                          : "border-app-border bg-app-surface-2 text-app-muted hover:border-brand"
                      }`}
                    >
                      <span className="flex -space-x-1.5 shrink-0">
                        <span
                          className="w-5 h-5 rounded-full border-2 border-app-surface"
                          style={{ backgroundColor: preset.primario }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border-2 border-app-surface"
                          style={{ backgroundColor: preset.secundario }}
                        />
                      </span>
                      <span className="truncate">{preset.nombre}</span>
                      {activo && <Check className="w-3.5 h-3.5 ml-auto shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="color-primario"
                  className="text-sm font-medium text-app-text mb-2 block"
                >
                  Color primario
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface-2 p-2">
                  <input
                    id="color-primario"
                    type="color"
                    disabled={soloLectura}
                    value={colores.primario}
                    onChange={(e) => setColores({ primario: e.target.value })}
                    className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer p-0"
                    aria-label="Elegir color primario"
                  />
                  <span className="font-mono text-sm uppercase text-app-muted">
                    {colores.primario}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="color-secundario"
                  className="text-sm font-medium text-app-text mb-2 block"
                >
                  Color secundario
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-app-border bg-app-surface-2 p-2">
                  <input
                    id="color-secundario"
                    type="color"
                    disabled={soloLectura}
                    value={colores.secundario}
                    onChange={(e) => setColores({ secundario: e.target.value })}
                    className="w-10 h-10 rounded-lg border-0 bg-transparent cursor-pointer p-0"
                    aria-label="Elegir color secundario"
                  />
                  <span className="font-mono text-sm uppercase text-app-muted">
                    {colores.secundario}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-app-border bg-app-surface-2 p-4">
              <p className="text-xs font-bold text-app-muted uppercase tracking-wide mb-3">
                Vista previa
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-brand-contrast shadow-sm"
                >
                  Botón principal
                </button>
                <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent-ink">
                  Destacado
                </span>
                <span className="rounded-lg border border-brand bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-ink">
                  Borde con tu color
                </span>
              </div>
            </div>

            {guardando && (
              <div className="flex items-center gap-2 text-xs font-semibold text-app-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Guardando…
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs font-semibold rounded-xl border border-brand/30 bg-brand-soft text-brand-ink px-3 py-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-4 border-t border-app-border">
              <button
                type="button"
                disabled={soloLectura}
                onClick={resetearColores}
                className="text-sm font-semibold text-brand hover:underline flex items-center gap-1"
              >
                <AlertCircle className="w-3.5 h-3.5" />
                Restablecer colores por defecto
              </button>
            </div>
          </div>
        </div>
      </RequierePremium>
    </section>
  );
}
