"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  PackagePlus,
} from "lucide-react";
import { Boton, Modal } from "./ui";

export interface AvisoPartidaState {
  tipo: "activada" | "agotada" | "remanente";
  heladoNombre: string;
  heladoId: string;
  remanente?: number;
  cantidadNueva?: number;
}

interface AvisoPartidaModalProps {
  aviso: AvisoPartidaState;
  onClose: () => void;
  onReponer: (heladoId: string) => void;
}

export function AvisoPartidaModal({
  aviso,
  onClose,
  onReponer,
}: AvisoPartidaModalProps) {
  const activada = aviso.tipo === "activada";
  const remanente = aviso.tipo === "remanente";

  const titulo = activada
    ? "Nueva partida en curso"
    : remanente
    ? "Partida agregada en espera"
    : "Partida agotada";

  return (
    <Modal
      open
      onClose={onClose}
      title={titulo}
      subtitle={aviso.heladoNombre}
      icon={
        <span
          className={`p-2.5 rounded-2xl ${
            activada
              ? "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
              : remanente
              ? "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
              : "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
          }`}
        >
          {activada ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : remanente ? (
            <Clock3 className="w-5 h-5" />
          ) : (
            <AlertTriangle className="w-5 h-5" />
          )}
        </span>
      }
      size="sm"
      footer={
        activada || remanente ? (
          <Boton onClick={onClose} className="w-full">
            <CheckCircle2 className="w-4 h-4" />
            Entendido
          </Boton>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Boton variante="secondary" onClick={onClose}>
              Cerrar
            </Boton>
            <Boton
              onClick={() => {
                onClose();
                onReponer(aviso.heladoId);
              }}
            >
              <PackagePlus className="w-4 h-4" />
              Reponer
            </Boton>
          </div>
        )
      }
    >
      <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
        {activada && (
          <>
            Se vendió la última unidad del remanente anterior. La nueva partida de{" "}
            <strong>{aviso.heladoNombre}</strong> ya está en curso: desde ahora las
            ventas cuentan para esta partida y sus estadísticas.
          </>
        )}
        {remanente && (
          <>
            Se agregó una partida de{" "}
            <strong>{aviso.cantidadNueva ?? 0} unidades</strong>, pero todavía
            quedan <strong>{aviso.remanente ?? 0} unidades</strong> de la partida
            anterior. Se seguirán vendiendo primero y contarán para esa partida.
            La nueva partida entra en curso automáticamente cuando el remanente
            llegue a cero.
          </>
        )}
        {aviso.tipo === "agotada" && (
          <>
            Se agotó la última partida de <strong>{aviso.heladoNombre}</strong> y no
            queda stock. Ingresá una nueva partida para seguir vendiendo.
          </>
        )}
      </p>

      {(activada || remanente) && (
        <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 rounded-xl px-3 py-2">
          <ArrowRight className="w-3.5 h-3.5" />
          El movimiento quedó registrado en el historial de estadísticas.
        </div>
      )}
    </Modal>
  );
}
