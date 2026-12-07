"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, History, RotateCcw } from "lucide-react";
import type { Helado, Partida, Venta } from "@/types";
import { fechaCorta, moneda, numero } from "@/lib/format";
import { Boton, ConfirmDialog, EstadoVacio, Modal } from "../ui";

interface ReiniciarPartidaModalProps {
  helado: Helado;
  partidas: Partida[];
  ventas: Venta[];
  onClose: () => void;
  onConfirmar: (partidaId: string) => Promise<void>;
}

const ESTADO_LABEL: Record<Partida["estado"], string> = {
  en_venta: "En curso",
  en_espera: "En espera",
  agotada: "Agotada",
};

export function ReiniciarPartidaModal({
  helado,
  partidas,
  ventas,
  onClose,
  onConfirmar,
}: ReiniciarPartidaModalProps) {
  const propias = useMemo(
    () =>
      partidas
        .filter((p) => p.heladoId === helado.id)
        .sort((a, b) => a.fechaIngreso.localeCompare(b.fechaIngreso)),
    [partidas, helado.id]
  );

  const [seleccionadaId, setSeleccionadaId] = useState(
    () =>
      propias.find((p) => p.estado === "en_venta")?.id ??
      propias[propias.length - 1]?.id ??
      ""
  );
  const [confirmando, setConfirmando] = useState(false);

  const seleccionada = propias.find((p) => p.id === seleccionadaId);

  const impacto = useMemo(() => {
    if (!seleccionada) {
      return {
        ventasSolo: 0,
        ventasParciales: 0,
        unidades: 0,
        periodos: 0,
      };
    }

    let ventasSolo = 0;
    let ventasParciales = 0;
    let unidades = 0;
    const periodos = new Set<string>();

    ventas.forEach((v) => {
      if (v.anulada) return;
      const asignaciones = v.asignaciones.filter(
        (a) => a.partidaId === seleccionada.id
      );
      if (asignaciones.length === 0) return;

      const unidadesPartida = asignaciones.reduce(
        (acc, a) => acc + a.cantidad,
        0
      );
      unidades += unidadesPartida;

      if (asignaciones.length === v.asignaciones.length) {
        ventasSolo += 1;
      } else {
        ventasParciales += 1;
      }

      if (v.periodoId) periodos.add(v.periodoId);
    });

    return {
      ventasSolo,
      ventasParciales,
      unidades,
      periodos: periodos.size,
    };
  }, [ventas, seleccionada]);

  const partidasEnEspera = propias.filter(
    (p) => p.id !== seleccionada?.id && p.cantidadRemanente > 0
  ).length;
  const quedanDosCompletas =
    Boolean(seleccionada && seleccionada.cantidadRemanente > 0) &&
    partidasEnEspera > 0;

  async function confirmar() {
    if (!seleccionada) return;
    await onConfirmar(seleccionada.id);
    onClose();
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Reiniciar una partida"
        subtitle={helado.nombre}
        icon={
          <span className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-500">
            <RotateCcw className="w-5 h-5" />
          </span>
        }
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Boton variante="secondary" onClick={onClose}>
              Cancelar
            </Boton>
            <Boton
              variante="danger"
              onClick={() => setConfirmando(true)}
              disabled={!seleccionada}
            >
              <RotateCcw className="w-4 h-4" />
              Reiniciar partida
            </Boton>
          </div>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Elegí la partida que querés devolver a su stock inicial. Se ajustan las
            ventas y estadísticas afectadas, y se recalculan los períodos cerrados
            que contengan esas ventas.
          </p>

          {propias.length === 0 ? (
            <EstadoVacio>Este helado todavía no tiene partidas.</EstadoVacio>
          ) : (
            <div className="space-y-2">
              {propias.map((p, index) => {
                const activa = p.id === seleccionadaId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSeleccionadaId(p.id)}
                    className={`w-full text-left rounded-2xl border p-3 transition ${
                      activa
                        ? "border-rose-400 bg-rose-50/70 dark:bg-rose-950/20 ring-2 ring-rose-400/40"
                        : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 hover:border-zinc-300 dark:hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          p.estado === "en_venta"
                            ? "bg-emerald-500"
                            : p.estado === "en_espera"
                            ? "bg-amber-500"
                            : "bg-zinc-400"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          Partida #{index + 1} · Ingresó{" "}
                          {fechaCorta(p.fechaIngreso)}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {ESTADO_LABEL[p.estado]} · costo{" "}
                          {moneda(p.costoUnitario)} / u.
                        </div>
                      </div>
                      <div className="text-right text-[10px] text-zinc-500 shrink-0">
                        <div>
                          Stock:{" "}
                          <strong className="text-zinc-800 dark:text-zinc-200">
                            {p.cantidadRemanente}
                          </strong>
                          /{p.cantidadInicial}
                        </div>
                        <div>Vendidas: {p.cantidadVendida}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {seleccionada && (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 p-3.5 space-y-2 text-[11px] text-zinc-600 dark:text-zinc-300">
              <div className="flex items-center gap-1.5 font-bold text-zinc-800 dark:text-zinc-200">
                <History className="w-3.5 h-3.5 text-rose-500" />
                Qué va a pasar
              </div>
              <ul className="list-disc pl-4 space-y-1 leading-snug">
                <li>
                  La partida vuelve a tener{" "}
                  <strong>{numero(seleccionada.cantidadInicial)} unidades</strong>{" "}
                  disponibles.
                </li>
                <li>
                  Se tocan <strong>{impacto.unidades} unidades</strong> vendidas en{" "}
                  <strong>
                    {impacto.ventasSolo + impacto.ventasParciales}{" "}
                    {(impacto.ventasSolo + impacto.ventasParciales) === 1
                      ? "venta"
                      : "ventas"}
                  </strong>
                  {impacto.ventasSolo > 0 && (
                    <>
                      {" "}
                      · {impacto.ventasSolo} quedará(n){" "}
                      <strong>anulada(s)</strong>
                    </>
                  )}
                  {impacto.ventasParciales > 0 && (
                    <>
                      {" "}
                      · {impacto.ventasParciales} se ajustará(n) y quedará(n){" "}
                      <strong>modificada(s)</strong>
                    </>
                  )}
                  .
                </li>
                {impacto.periodos > 0 && (
                  <li>
                    Se recalcularán{" "}
                    <strong>{impacto.periodos} período(s) cerrado(s)</strong>. Las
                    ventas que queden sin unidades no se borran: se marcan como
                    anuladas.
                  </li>
                )}
                <li>
                  Luego se reacomodan las partidas por FIFO: la primera con stock
                  queda en curso y las demás en espera.
                </li>
              </ul>

              {quedanDosCompletas && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 leading-snug">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Esta partida todavía tenía{" "}
                    <strong>{seleccionada.cantidadRemanente} u. sin vender</strong> y
                    hay {partidasEnEspera} partida(s) con stock. Después del reinicio
                    van a quedar{" "}
                    <strong>dos partidas completas</strong>: la reiniciada y la que
                    estaba en espera.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmando}
        onClose={() => setConfirmando(false)}
        onConfirm={confirmar}
        title={`Reiniciar partida de ${helado.nombre}`}
        confirmLabel="Reiniciar partida"
        palabraConfirmacion="REINICIAR"
        description={
          seleccionada ? (
            <>
              La partida volverá a <strong>{seleccionada.cantidadInicial} u.</strong>{" "}
              y se ajustarán las ventas y estadísticas afectadas. Las ventas que
              queden sin unidades se marcarán como <strong>anuladas</strong> y los
              períodos cerrados se recalcularán.
              {quedanDosCompletas && (
                <span className="block mt-2 font-semibold text-amber-600 dark:text-amber-400">
                  Quedarán dos partidas completas porque la partida en espera no se
                  modifica.
                </span>
              )}
            </>
          ) : (
            "No hay una partida seleccionada."
          )
        }
      />
    </>
  );
}
