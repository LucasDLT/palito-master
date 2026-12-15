"use client";

import { useState } from "react";
import { Clock, Crown, Trash2, ExternalLink } from "lucide-react";
import { useSuscripcion } from "@/lib/suscripciones-store";
import { fechaHora } from "@/lib/format";
import {
  ConfirmDialog,
  Toasts,
  type ToastItem,
  type ToastTipo,
} from "@/components/ui";

export function EstadoSuscripcion() {
  const { suscripciones, cancelarSuscripcion, recargar, loading, error } = useSuscripcion();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [reintentando, setReintentando] = useState(false);
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);

  const pushToast = (mensaje: string, tipo: ToastTipo = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const activa = suscripciones.find((s) => s.estado === "activa");
  const pendiente = suscripciones.find(
    (s) => s.estado === "pendiente" && s.enPeriodoPrueba && new Date(s.fechaProximoPago) > new Date()
  );
  const pendienteVencida = suscripciones.find(
    (s) => s.estado === "pendiente" && (!s.enPeriodoPrueba || new Date(s.fechaProximoPago) <= new Date())
  );
  const cancelada = suscripciones.find((s) => s.estado === "cancelada");

  const handleCancelar = () => setConfirmarCancelar(true);

  const confirmarCancelacion = async () => {
    if (!activa) return;
    await cancelarSuscripcion(activa.id);
    pushToast("Suscripción cancelada. Ya podés elegir un plan nuevo.", "warning");
    await recargar();
  };

  const handleReintentarPago = async () => {
    if (!pendiente) return;
    setReintentando(true);
    try {
      const resp = await fetch("/api/mercadopago/preapproval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: pendiente.email, plan: pendiente.plan, suscripcionId: pendiente.id }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "No se pudo iniciar el pago.");
      if (data.init_point) {
        window.location.href = data.init_point;
      } else {
        pushToast("No se recibió el link de pago de Mercado Pago.", "error");
      }
    } catch (e: any) {
      pushToast(e.message || "Error al iniciar el pago.", "error");
    } finally {
      setReintentando(false);
    }
  };

  return (
    <section className="space-y-6">
      <h2 className="text-xl font-bold">Tu suscripción</h2>

      {loading && <div className="animate-pulse h-32 rounded-xl bg-zinc-200 dark:bg-zinc-800" />}

      {!loading && activa && (
        <div className="rounded-2xl border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/30 p-6">
          <div className="flex items-center gap-3 mb-4">
            <Crown className="w-5 h-5 text-green-600 dark:text-green-400" />
            <span className="font-bold text-green-800 dark:text-green-200">Activa</span>
          </div>
          <p className="text-sm text-green-700 dark:text-green-300 mb-4">Tenés acceso a todas las funciones Premium.</p>
          {activa.esPremiumGratis && (
            <div className="mb-4 p-3 rounded-lg bg-green-100 dark:bg-green-900/40 border border-green-200 text-green-800 dark:text-green-200 text-sm">
              Acceso Premium gratuito permanente.
            </div>
          )}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-green-500 dark:text-green-400 text-xs">Próximo pago / renovación</p>
              <p className="font-mono text-green-800 dark:text-green-200">{fechaHora(activa.fechaProximoPago)}</p>
            </div>
            <div>
              <p className="text-green-500 dark:text-green-400 text-xs">Plan</p>
              <p className="font-mono text-green-800 dark:text-green-200">
                {activa.plan.charAt(0).toUpperCase() + activa.plan.slice(1)}
              </p>
            </div>
          </div>
          {!activa.esPremiumGratis && (
            <button onClick={handleCancelar} className="mt-4 text-sm text-green-700 dark:text-green-300 hover:underline flex items-center gap-1">
              <Trash2 className="w-4 h-4" /> Cancelar suscripción
            </button>
          )}
        </div>
      )}

      {!loading && !activa && pendiente && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <span className="font-bold text-amber-800 dark:text-amber-200">Pendiente de pago (prueba 24 hs)</span>
          </div>
          <p className="text-sm text-amber-700 dark:text-amber-300 mb-2">
            Creaste la suscripción pero el pago todavía no fue confirmado por Mercado Pago.
          </p>
          <p className="text-sm text-amber-700 dark:text-amber-300 mb-4">
            Tenés acceso temporal hasta: <b>{fechaHora(pendiente.fechaProximoPago)}</b>. Completá el pago para mantener el acceso.
          </p>
          <button
            onClick={handleReintentarPago}
            disabled={reintentando}
            className="bg-amber-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-amber-700 transition disabled:opacity-60 inline-flex items-center gap-2"
          >
            {reintentando ? "Generando link..." : "Ir a pagar en Mercado Pago"} <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      )}

      {!loading && !activa && !pendiente && pendienteVencida && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/30 p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            <span className="font-bold text-rose-800 dark:text-rose-200">Período de prueba vencido</span>
          </div>
          <p className="text-sm text-rose-700 dark:text-rose-300 mb-4">
            Tu prueba de 24 horas venció y el pago no se confirmó. Elegí un plan para activar Premium.
          </p>
        </div>
      )}

      {!loading && !activa && !pendiente && !pendienteVencida && cancelada && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6">
          <div className="flex items-center gap-3 mb-4">
            <Trash2 className="w-5 h-5 text-zinc-500 dark:text-zinc-400" />
            <span className="font-bold text-zinc-800 dark:text-zinc-200">Cancelada</span>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Tu suscripción fue cancelada.</p>
        </div>
      )}

      {!loading && !activa && !pendiente && !pendienteVencida && !cancelada && (
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-8 text-center">
          <p className="text-zinc-500">No tenés una suscripción activa.</p>
        </div>
      )}

      {error && <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-800 text-sm">{error}</div>}

      <ConfirmDialog
        open={confirmarCancelar && !!activa}
        onClose={() => setConfirmarCancelar(false)}
        onConfirm={confirmarCancelacion}
        title="Cancelar suscripción"
        description="Si cancelás, perdés el acceso Premium al finalizar el periodo vigente y vas a poder elegir un plan nuevo. Esta acción no elimina tus datos."
        confirmLabel="Sí, cancelar"
        cancelLabel="Volver"
      />

      <Toasts toasts={toasts} />
    </section>
  );
}
