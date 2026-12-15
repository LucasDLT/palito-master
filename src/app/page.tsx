"use client";

import React, { useCallback, useState } from "react";
import { IceCream2, PackagePlus, ShoppingBasket } from "lucide-react";
import type {
  EditarHeladoInput,
  EditarVentaInput,
  Helado,
  OpcionesEdicionHelado,
} from "@/types";
import { useAppStore, type CrearHeladoInput } from "@/lib/app-store";
import { obtenerPartidaEnCurso } from "@/lib/mutations";
import { Header } from "@/components/Header";
import { ClimaWidget } from "@/components/ClimaWidget";
import { AuthBanner } from "@/components/AuthBanner";
import { AuthModal } from "@/components/AuthModal";
import { ImportSessionModal } from "@/components/ImportSessionModal";
import { HeladoCard } from "@/components/HeladoCard";
import { CrearHeladoModal } from "@/components/CrearHeladoModal";
import { AgregarPartidaModal } from "@/components/AgregarPartidaModal";
import {
  AvisoPartidaModal,
  type AvisoPartidaState,
} from "@/components/AvisoPartidaModal";
import { ResumenVentas } from "@/components/ResumenVentas";
import { Toasts, type ToastItem, type ToastTipo } from "@/components/ui";

export default function Home() {
  const {
    helados,
    partidas,
    ventas,
    eventos,
    periodos,
    loading,
    mode,
    sessionDirty,
    crearHelado,
    agregarPartida,
    vender,
    cerrarPeriodo,
    reiniciarPartida,
    actualizarHelado,
    editarVenta,
    anularVenta,
  } = useAppStore();

  const [crearAbierto, setCrearAbierto] = useState(false);
  const [heladoEditar, setHeladoEditar] = useState<Helado | null>(null);
  const [partidaHelado, setPartidaHelado] = useState<Helado | null>(null);
  const [authAbierto, setAuthAbierto] = useState(false);
  const [authMotivo, setAuthMotivo] = useState<string | null>(null);
  const [avisoPartida, setAvisoPartida] = useState<AvisoPartidaState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((mensaje: string, tipo: ToastTipo = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const abrirAuth = useCallback((motivo?: string) => {
    setAuthMotivo(motivo ?? null);
    setAuthAbierto(true);
  }, []);

  const handleLoginExitoso = useCallback(() => {
    pushToast(
      "¡Bienvenido! Cuando elijas un plan, tenés 24 hs gratis de prueba desde ese momento.",
      "info"
    );
  }, [pushToast]);

  const handleCrear = useCallback(
    async (input: CrearHeladoInput) => {
      await crearHelado(input);
      pushToast(
        `Helado creado: ${input.nombre} (${input.cantidadInicial} u.)`,
        "success"
      );
    },
    [crearHelado, pushToast]
  );

  const handleEditarHelado = useCallback(
    async (input: EditarHeladoInput, opciones: OpcionesEdicionHelado) => {
      if (!heladoEditar) return;
      await actualizarHelado(heladoEditar.id, input, opciones);
      pushToast(
        opciones.recalcularHistorial
          ? `Helado actualizado y ventas recalculadas: ${input.nombre}`
          : `Helado actualizado: ${input.nombre}`,
        "success"
      );
    },
    [heladoEditar, actualizarHelado, pushToast]
  );

  const handleEditarVenta = useCallback(
    async (ventaId: string, input: EditarVentaInput) => {
      await editarVenta(ventaId, input);
      pushToast("Venta modificada: stock y estadísticas recalculados.", "success");
    },
    [editarVenta, pushToast]
  );

  const handleAnularVenta = useCallback(
    async (ventaId: string) => {
      await anularVenta(ventaId);
      pushToast(
        "Venta anulada: las unidades volvieron a su partida.",
        "warning"
      );
    },
    [anularVenta, pushToast]
  );

  const handleVender = useCallback(
    async (heladoId: string, cantidad: number) => {
      const resultado = await vender(heladoId, cantidad);
      if (resultado.partidaActivada) {
        setAvisoPartida({
          tipo: "activada",
          heladoId,
          heladoNombre: resultado.venta.heladoNombre,
        });
      } else if (resultado.partidaAgotada) {
        setAvisoPartida({
          tipo: "agotada",
          heladoId,
          heladoNombre: resultado.venta.heladoNombre,
        });
      }
      return resultado;
    },
    [vender]
  );

  const handleAgregarPartida = useCallback(
    async (cantidad: number, costoUnitario: number) => {
      if (!partidaHelado) return;
      const helado = partidaHelado;
      const resultado = await agregarPartida(helado.id, cantidad, costoUnitario);
      setPartidaHelado(null);
      pushToast(
        `Partida agregada: ${cantidad} u. de ${helado.nombre}`,
        "success"
      );
      if (resultado.remanenteAnterior > 0) {
        setAvisoPartida({
          tipo: "remanente",
          heladoId: helado.id,
          heladoNombre: helado.nombre,
          remanente: resultado.remanenteAnterior,
          cantidadNueva: cantidad,
        });
      }
    },
    [partidaHelado, agregarPartida, pushToast]
  );

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 pb-20">
      <Header
        onCreate={() => setCrearAbierto(true)}
        onLogin={() => abrirAuth()}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-5 sm:space-y-8">
        <div className="md:hidden flex justify-end">
          <ClimaWidget />
        </div>

        <AuthBanner
          onLogin={() =>
            abrirAuth(
              sessionDirty
                ? "Iniciá sesión para guardar los cambios que hiciste como invitado."
                : undefined
            )
          }
        />

        {/* Catálogo / punto de venta */}
        <section className="space-y-3 sm:space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
                <ShoppingBasket className="w-5 h-5 text-rose-500" />
                Punto de venta
                <span className="text-[10px] bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-2 py-0.5 rounded-full font-bold">
                  {helados.length} tipos
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-zinc-400">
                Vendé de a 1 o varias unidades y controlá el stock de cada partida.
              </p>
            </div>
            <button
              onClick={() => setCrearAbierto(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
            >
              <PackagePlus className="w-4 h-4" />
              Agregar sabor
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-80 rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 animate-pulse"
                />
              ))}
            </div>
          ) : helados.length === 0 ? (
            <div className="p-10 text-center bg-white dark:bg-zinc-900 rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 space-y-3">
              <IceCream2 className="w-10 h-10 mx-auto text-zinc-300 dark:text-zinc-700" />
              <p className="text-sm text-zinc-500">
                Todavía no creaste ningún helado.
              </p>
              <button
                onClick={() => setCrearAbierto(true)}
                className="px-4 py-2.5 bg-rose-500 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-500/20"
              >
                Crear el primer helado
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {helados.map((helado) => (
                <HeladoCard
                  key={helado.id}
                  helado={helado}
                  partidas={partidas}
                  onVender={handleVender}
                  onAbrirPartida={setPartidaHelado}
                  onEditar={setHeladoEditar}
                />
              ))}
            </div>
          )}

          {mode === "guest" && !loading && helados.length > 0 && (
            <p className="text-[10px] text-zinc-400 text-center">
              Estás viendo datos de ejemplo. Podés vender y probar todo; los
              cambios se guardan al iniciar sesión.
            </p>
          )}
        </section>

        {/* Resumen, estadísticas, reinversión e historial */}
        <section>
          <ResumenVentas
            helados={helados}
            partidas={partidas}
            ventas={ventas}
            eventos={eventos}
            periodos={periodos}
            onCerrarPeriodo={cerrarPeriodo}
            onReiniciarPartida={reiniciarPartida}
            onEditarVenta={handleEditarVenta}
            onAnularVenta={handleAnularVenta}
            onAviso={pushToast}
          />
        </section>

        <footer className="pt-4 text-center text-[10px] text-zinc-400">
          PalitoMaster · Moneda ARS · Zona horaria Argentina · Semana desde el
          lunes
        </footer>
      </main>

      <CrearHeladoModal
        isOpen={crearAbierto}
        onClose={() => setCrearAbierto(false)}
        onGuardar={handleCrear}
        modo={mode}
      />

      {heladoEditar && (
        <CrearHeladoModal
          key={`editar-${heladoEditar.id}`}
          isOpen
          onClose={() => setHeladoEditar(null)}
          onEditar={handleEditarHelado}
          modo={mode}
          helado={heladoEditar}
          partidaActual={obtenerPartidaEnCurso(partidas, heladoEditar.id)}
          ventasExistentes={
            ventas.filter(
              (v) => v.heladoId === heladoEditar.id && !v.anulada
            ).length
          }
        />
      )}

      {partidaHelado && (
        <AgregarPartidaModal
          key={partidaHelado.id}
          helado={partidaHelado}
          partidas={partidas}
          onClose={() => setPartidaHelado(null)}
          onGuardar={handleAgregarPartida}
        />
      )}

      {avisoPartida && (
        <AvisoPartidaModal
          aviso={avisoPartida}
          onClose={() => setAvisoPartida(null)}
          onReponer={(heladoId) => {
            const helado = helados.find((h) => h.id === heladoId);
            if (helado) setPartidaHelado(helado);
          }}
        />
      )}

      <AuthModal
        open={authAbierto}
        onClose={() => setAuthAbierto(false)}
        motivo={authMotivo}
        onLoginExitoso={handleLoginExitoso}
      />

      <ImportSessionModal />

      <Toasts toasts={toasts} />
    </div>
  );
}
