"use client";

import React, { useMemo, useState } from "react";
import {
  Banknote,
  BarChart3,
  CalendarRange,
  Coins,
  History,
  Receipt,
  RotateCcw,
  ShoppingBasket,
  TrendingUp,
} from "lucide-react";
import type {
  EditarVentaInput,
  Evento,
  Helado,
  Partida,
  Periodo,
  Venta,
} from "@/types";
import { totalesDeVentas, totalesPorHelado } from "@/lib/analytics";
import {
  dentroDeRango,
  etiquetaPeriodo,
  moneda,
  numero,
  rangoPeriodo,
  type PeriodoCalendario,
} from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useColoresApp } from "@/lib/personalizacion";
import {
  ConfirmDialog,
  EstadoVacio,
  Segmentado,
  TarjetaKPI,
  type ToastTipo,
} from "@/components/ui";
import { GraficosResumen, type DatoGrafico } from "./resumen/Graficos";
import { ReinversionCard } from "./resumen/ReinversionCard";
import { RankingVentas, type FilaRanking } from "./resumen/RankingVentas";
import { DetalleVentas } from "./resumen/DetalleVentas";
import { PartidasPanel } from "./resumen/PartidasPanel";
import { HistorialPanel } from "./resumen/HistorialPanel";
import { ReiniciarPartidaModal } from "./resumen/ReiniciarPartidaModal";

interface ResumenVentasProps {
  helados: Helado[];
  partidas: Partida[];
  ventas: Venta[];
  eventos: Evento[];
  periodos: Periodo[];
  onCerrarPeriodo: (scope: "global" | string) => Promise<Periodo>;
  onReiniciarPartida: (heladoId: string, partidaId: string) => Promise<void>;
  onEditarVenta: (ventaId: string, input: EditarVentaInput) => Promise<void>;
  onAnularVenta: (ventaId: string) => Promise<void>;
  onAviso: (mensaje: string, tipo?: ToastTipo) => void;
}

export function ResumenVentas({
  helados,
  partidas,
  ventas,
  eventos,
  periodos,
  onCerrarPeriodo,
  onReiniciarPartida,
  onEditarVenta,
  onAnularVenta,
  onAviso,
}: ResumenVentasProps) {
  const [periodo, setPeriodo] = useState<PeriodoCalendario>("dia");
  const [confirmacionGlobal, setConfirmacionGlobal] = useState(false);
  const [reinicioHelado, setReinicioHelado] = useState<Helado | null>(null);
  const ahora = useNow();
  const { colores } = useColoresApp();

  const mapaHelados = useMemo(
    () => new Map(helados.map((h) => [h.id, h])),
    [helados]
  );

  const rango = useMemo(
    () => (ahora ? rangoPeriodo(periodo, ahora) : null),
    [periodo, ahora]
  );

  const ventasPeriodo = useMemo(() => {
    if (!rango) return [];
    return ventas.filter(
      (v) => !v.periodoId && dentroDeRango(v.fecha, rango)
    );
  }, [ventas, rango]);

  const total = useMemo(() => totalesDeVentas(ventasPeriodo), [ventasPeriodo]);
  const historico = useMemo(() => totalesDeVentas(ventas), [ventas]);
  const porHelado = useMemo(
    () => totalesPorHelado(ventasPeriodo),
    [ventasPeriodo]
  );

  const filasRanking: FilaRanking[] = useMemo(() => {
    return [...porHelado.entries()].map(([heladoId, t]) => {
      const helado = mapaHelados.get(heladoId);
      return {
        heladoId,
        nombre: helado?.nombre ?? "Helado",
        icono: helado?.icono ?? "🍦",
        colores: helado?.colores ?? [colores.primario],
        tipoBase: helado?.tipoBase ?? "agua",
        unidades: t.unidades,
        facturacion: t.facturacion,
        ganancia: t.ganancia,
      };
    });
  }, [porHelado, mapaHelados, colores.primario]);

  const datosTipo: DatoGrafico[] = useMemo(() => {
    let agua = 0;
    let crema = 0;
    filasRanking.forEach((f) => {
      if (f.tipoBase === "agua") agua += f.unidades;
      else crema += f.unidades;
    });
    return [
      { name: "Agua", value: agua, color: colores.secundario },
      { name: "Crema", value: crema, color: colores.primario },
    ];
  }, [colores.primario, colores.secundario, filasRanking]);

  const datosSabores: DatoGrafico[] = useMemo(() => {
    const paleta = [colores.primario, colores.secundario, "#a855f7", "#22c55e", "#06b6d4"];
    const ordenadas = [...filasRanking].sort((a, b) => b.unidades - a.unidades);
    const top = ordenadas.slice(0, 5).map((f, i) => ({
      name: f.nombre,
      value: f.unidades,
      color: f.colores[0] ?? paleta[i % paleta.length],
    }));
    const restoUnidades = ordenadas
      .slice(5)
      .reduce((acc, f) => acc + f.unidades, 0);
    if (restoUnidades > 0) {
      top.push({ name: "Otros sabores", value: restoUnidades, color: "#a1a1aa" });
    }
    return top;
  }, [colores.primario, colores.secundario, filasRanking]);

  const ticketPromedio = total.ventas > 0 ? total.facturacion / total.ventas : 0;
  const margen = total.facturacion > 0 ? (total.ganancia / total.facturacion) * 100 : 0;

  const ventasSinArchivar = useMemo(
    () => ventas.filter((v) => !v.periodoId && !v.anulada),
    [ventas]
  );
  const totalesSinArchivar = useMemo(
    () => totalesDeVentas(ventasSinArchivar),
    [ventasSinArchivar]
  );

  async function ejecutarCierre(scope: "global" | string) {
    const cerrado = await onCerrarPeriodo(scope);
    onAviso(
      `Período cerrado: ${numero(cerrado.unidades)} u. · ${moneda(
        cerrado.ganancia
      )} de ganancia.`,
      "success"
    );
  }

  async function ejecutarReinicio(partidaId: string) {
    if (!reinicioHelado) return;
    const helado = reinicioHelado;
    await onReiniciarPartida(helado.id, partidaId);
    onAviso(`Partida de ${helado.nombre} reiniciada.`, "success");
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Encabezado y selector de período */}
      <div className="rounded-3xl border border-app-border bg-app-surface shadow-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-brand-soft text-brand-ink rounded-2xl">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-bold text-app-text">
                Resumen y rendimiento
              </h2>
              <p className="text-[11px] sm:text-xs text-app-muted">
                {ahora ? etiquetaPeriodo(periodo, ahora) : "Cargando período..."}
              </p>
            </div>
          </div>

          <Segmentado
            value={periodo}
            onChange={(v) => setPeriodo(v)}
            opciones={[
              { value: "dia", label: "Hoy" },
              { value: "semana", label: "Semana" },
              { value: "mes", label: "Mes" },
            ]}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] sm:text-[11px] text-app-muted border-t border-app-border pt-3">
          <span className="inline-flex items-center gap-1">
            <History className="w-3.5 h-3.5" />
            Histórico: <strong className="text-app-text">{numero(historico.unidades)} u.</strong>
          </span>
          <span>
            Facturado{" "}
            <strong className="text-app-text">
              {moneda(historico.facturacion)}
            </strong>
          </span>
          <span>
            Ganancia{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {moneda(historico.ganancia)}
            </strong>
          </span>
          <span className="text-app-muted">·</span>
          <span>
            {ventasSinArchivar.length} ventas sin archivar
          </span>
        </div>
      </div>

      {!ahora ? (
        <div className="rounded-3xl border border-app-border bg-app-surface p-10 text-center text-sm text-app-muted">
          Cargando estadísticas...
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3">
            <TarjetaKPI
              titulo="Unidades"
              valor={numero(total.unidades)}
              detalle={`${total.ventas} ${total.ventas === 1 ? "venta" : "ventas"}`}
              icono={<ShoppingBasket className="w-4 h-4" />}
              acento="cyan"
            />
            <TarjetaKPI
              titulo="Facturación"
              valor={moneda(total.facturacion)}
              detalle={`Ticket ${moneda(ticketPromedio)}`}
              icono={<Banknote className="w-4 h-4" />}
              acento="indigo"
            />
            <TarjetaKPI
              titulo="Costo"
              valor={moneda(total.costo)}
              detalle="mercadería vendida"
              icono={<Coins className="w-4 h-4" />}
              acento="zinc"
            />
            <TarjetaKPI
              titulo="Ganancia"
              valor={`+${moneda(total.ganancia)}`}
              detalle={`${Math.round(margen)}% de margen`}
              icono={<TrendingUp className="w-4 h-4" />}
              acento="emerald"
            />
            <TarjetaKPI
              titulo="Ticket promedio"
              valor={moneda(ticketPromedio)}
              detalle="por venta"
              icono={<Receipt className="w-4 h-4" />}
              acento="amber"
            />
          </div>

          {/* Reinversión */}
          <ReinversionCard helados={helados} partidas={partidas} ventas={ventas} />

          {/* Gráficos circulares */}
          <GraficosResumen
            datosTipo={datosTipo}
            datosSabores={datosSabores}
            totalUnidades={total.unidades}
          />

          {/* Ranking */}
          <RankingVentas
            filas={filasRanking}
            totalUnidades={total.unidades}
          />

          {/* Historial de ventas editable */}
          <DetalleVentas
            ventas={ventas}
            helados={helados}
            onEditarVenta={onEditarVenta}
            onAnularVenta={onAnularVenta}
          />

          {/* Partidas */}
          <PartidasPanel helados={helados} partidas={partidas} ventas={ventas} />

          {/* Historial */}
          <HistorialPanel periodos={periodos} eventos={eventos} />

          {/* Cierre de período y reinicio de contadores */}
          <div className="rounded-3xl border border-app-border bg-app-surface shadow-sm p-5 sm:p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <span className="p-2.5 rounded-2xl bg-brand-soft text-brand-ink">
                <RotateCcw className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-app-text">
                  Cierre de período y contadores
                </h2>
                <p className="text-[11px] text-app-muted">
                  Archiva las ventas actuales y reinicia contadores. No borra stock
                  ni partidas activas.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-app-border bg-app-surface-2/60 p-4 flex flex-col">
                <div className="flex items-center gap-2 text-xs font-bold text-app-text">
                  <CalendarRange className="w-4 h-4 text-brand" />
                  Cierre general
                </div>
                <p className="text-[11px] text-app-muted mt-1 leading-snug">
                  Archiva las ventas abiertas en un período histórico y pone todos
                  los contadores en cero. El stock y las partidas no se modifican.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
                  <div className="rounded-xl bg-app-surface border border-app-border px-2.5 py-1.5">
                    <span className="block text-[9px] uppercase font-bold text-app-muted">
                      Ventas
                    </span>
                    <strong className="text-app-text">
                      {totalesSinArchivar.ventas}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-app-surface border border-app-border px-2.5 py-1.5">
                    <span className="block text-[9px] uppercase font-bold text-app-muted">
                      Unidades
                    </span>
                    <strong className="text-app-text">
                      {numero(totalesSinArchivar.unidades)}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-app-surface border border-app-border px-2.5 py-1.5">
                    <span className="block text-[9px] uppercase font-bold text-app-muted">
                      Facturado
                    </span>
                    <strong className="text-app-text">
                      {moneda(totalesSinArchivar.facturacion)}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-app-surface border border-app-border px-2.5 py-1.5">
                    <span className="block text-[9px] uppercase font-bold text-app-muted">
                      Ganancia
                    </span>
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      +{moneda(totalesSinArchivar.ganancia)}
                    </strong>
                  </div>
                </div>

                <button
                  onClick={() => setConfirmacionGlobal(true)}
                  disabled={ventasSinArchivar.length === 0}
                  className="mt-3 w-full rounded-xl bg-brand hover:bg-brand-hover px-3 py-2.5 text-xs font-bold text-brand-contrast shadow-md shadow-brand/20 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Cerrar período general
                </button>
              </div>

              <div className="rounded-2xl border border-app-border bg-app-surface/40 p-4">
                <div className="flex items-center gap-2 text-xs font-bold text-app-text mb-2">
                  <RotateCcw className="w-4 h-4 text-brand" />
                  Reiniciar una partida
                </div>
                <p className="text-[11px] text-app-muted leading-snug mb-2">
                  Devuelve una partida a su stock inicial y ajusta las ventas,
                  estadísticas y períodos afectados. No borra ventas: las que
                  queden sin unidades pasan a estar anuladas.
                </p>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {helados.length === 0 && (
                    <EstadoVacio>Todavía no hay helados.</EstadoVacio>
                  )}
                  {helados.map((h) => {
                    const partidasHelado = partidas.filter(
                      (p) => p.heladoId === h.id
                    );
                    return (
                      <div
                        key={h.id}
                        className="flex items-center gap-2 rounded-xl border border-app-border px-2.5 py-2"
                      >
                        <span className="text-base">{h.icono}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-app-text truncate">
                            {h.nombre}
                          </div>
                          <div className="text-[10px] text-app-muted">
                            {partidasHelado.length} partida(s) · {h.stockActual} u.
                            en stock
                          </div>
                        </div>
                        <button
                          onClick={() => setReinicioHelado(h)}
                          disabled={partidasHelado.length === 0}
                          className="rounded-lg border border-app-border px-2 py-1 text-[10px] font-bold text-app-muted hover:bg-brand-soft hover:text-brand-ink hover:border-brand/30 disabled:opacity-40 disabled:cursor-not-allowed transition"
                        >
                          Elegir partida
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="mt-3 text-[10px] text-app-muted leading-relaxed">
              El cierre archiva las ventas del período en un registro histórico:
              podés consultarlas en «Períodos cerrados» y siguen contando para la
              reinversión total acumulada. El stock y las partidas no se modifican.
              El reinicio de partida, en cambio, sí ajusta stock, ventas y
              estadísticas de la partida elegida.
            </p>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmacionGlobal}
        onClose={() => setConfirmacionGlobal(false)}
        onConfirm={() => ejecutarCierre("global")}
        title="Cerrar período general"
        danger
        confirmLabel="Cerrar período"
        palabraConfirmacion="REINICIAR"
        description={
          <>
            Se archivarán <strong>{totalesSinArchivar.ventas} ventas</strong> (
            {numero(totalesSinArchivar.unidades)} unidades ·{" "}
            {moneda(totalesSinArchivar.facturacion)}) en un período histórico y
            todos los contadores volverán a cero.
            <span className="block mt-2 font-semibold text-brand-ink">
              No se borra ningún dato ni el stock: solo se archiva y se reinician
              los contadores del período.
            </span>
          </>
        }
      />

      {reinicioHelado && (
        <ReiniciarPartidaModal
          key={reinicioHelado.id}
          helado={reinicioHelado}
          partidas={partidas}
          ventas={ventas}
          onClose={() => setReinicioHelado(null)}
          onConfirmar={ejecutarReinicio}
        />
      )}
    </div>
  );
}
