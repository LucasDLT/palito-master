"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Crown,
  Trash2,
  ExternalLink,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useSuscripcion } from "@/lib/suscripciones-store";
import { PRECIOS_PLANES } from "@/lib/suscripciones";
import { fechaHora, moneda } from "@/lib/format";
import { obtenerAvisosRenovacion } from "@/lib/notificaciones-firestore";
import type { AvisoRenovacion, PlanSuscripcionMP } from "@/types";
import {
  ConfirmDialog,
  Toasts,
  type ToastItem,
  type ToastTipo,
} from "@/components/ui";

export function EstadoSuscripcion() {
  const { user } = useAuth();
  const { suscripciones, cancelarSuscripcion, recargar, loading, error } = useSuscripcion();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [reintentando, setReintentando] = useState(false);
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [planElegido, setPlanElegido] = useState<PlanSuscripcionMP>("mensual");
  const [cambiandoPlan, setCambiandoPlan] = useState(false);
  const [mensajeCambio, setMensajeCambio] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<AvisoRenovacion[]>([]);
  const [accionAviso, setAccionAviso] = useState<"confirmar" | "cancelar" | null>(null);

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

  useEffect(() => {
    if (activa) setPlanElegido(activa.plan);
  }, [activa?.id, activa?.plan]);

  useEffect(() => {
    if (!user || !activa) {
      setAvisos([]);
      return;
    }
    let vivo = true;
    obtenerAvisosRenovacion(activa.ownerId || user.uid)
      .then((lista) => {
        if (vivo) {
          setAvisos(
            lista.filter((a) => a.suscripcionId === activa.id).slice(0, 5)
          );
        }
      })
      .catch(() => {
        if (vivo) setAvisos([]);
      });
    return () => {
      vivo = false;
    };
  }, [user, activa?.id, activa?.ownerId]);

  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search);
    const resultado = parametros.get("cambio");
    const textos: Record<string, string> = {
      cancelada: "Cambio cancelado. Tu plan actual sigue vigente.",
      invalido: "El link de cambio no es válido o ya fue usado.",
      error: "No se pudo procesar el cambio. Intentá de nuevo desde tu cuenta.",
      ya_aplicado: "Ese cambio ya fue aplicado.",
    };
    if (resultado && textos[resultado]) {
      setMensajeCambio(textos[resultado]);
      pushToast(textos[resultado], resultado === "cancelada" ? "success" : "warning");
    }
  }, []);

  const handleCancelar = () => setConfirmarCancelar(true);

  const handleCambiarPlan = async () => {
    if (!user || !activa) return;
    setCambiandoPlan(true);
    setMensajeCambio(null);
    try {
      const token = await user.getIdToken();
      const resp = await fetch("/api/suscripciones/cambiar-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ plan: planElegido }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "No se pudo solicitar el cambio.");
      const texto =
        `Cambio a ${planElegido} solicitado. Se aplica el ${fechaHora(data.fechaAplicacion)}. ` +
        " Revisá el aviso en esta pantalla para confirmarlo o cancelarlo.";
      setMensajeCambio(texto);
      pushToast(texto, "success");
      await recargar();
    } catch (e: any) {
      const texto = e?.message || "No se pudo solicitar el cambio.";
      setMensajeCambio(texto);
      pushToast(texto, "error");
    } finally {
      setCambiandoPlan(false);
    }
  };

  const confirmarCambioDesdeAviso = async () => {
    if (!user || !activa) return;
    setAccionAviso("confirmar");
    try {
      const token = await user.getIdToken();
      const resp = await fetch("/api/suscripciones/cambiar-plan/confirmar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ suscripcionId: activa.id }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "No se pudo confirmar.");
      pushToast("Cambio confirmado. Autorizá el nuevo cobro en Mercado Pago.");
      if (data.initPoint) window.location.href = String(data.initPoint);
      await recargar();
    } catch (e: any) {
      pushToast(e?.message || "No se pudo confirmar el cambio.", "error");
    } finally {
      setAccionAviso(null);
    }
  };

  const cancelarCambioDesdeAviso = async () => {
    if (!user || !activa) return;
    setAccionAviso("cancelar");
    try {
      const token = await user.getIdToken();
      const resp = await fetch("/api/suscripciones/cambiar-plan/cancelar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ suscripcionId: activa.id }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "No se pudo cancelar.");
      pushToast("Cambio cancelado. Tu plan actual sigue vigente.");
      setAvisos((prev) =>
        prev.map((a) => ({
          ...a,
          cambioEstado:
            a.suscripcionId === activa.id
              ? ("cancelada" as const)
              : a.cambioEstado,
        }))
      );
      await recargar();
    } catch (e: any) {
      pushToast(e?.message || "No se pudo cancelar el cambio.", "error");
    } finally {
      setAccionAviso(null);
    }
  };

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

      {loading && <div className="animate-pulse h-32 rounded-xl bg-app-surface-2" />}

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

          {avisos.length > 0 && (
            <div className="mt-5 rounded-xl border border-app-border bg-app-surface p-4">
              <div className="mb-3 flex items-center gap-2">
                <Bell className="w-4 h-4 text-brand-ink" />
                <p className="text-sm font-bold text-app-text">
                  Avisos de renovación
                </p>
              </div>
              <div className="space-y-3">
                {avisos.map((aviso) => {
                  const estadoCambio =
                    activa.cambioPlan?.estado ?? aviso.cambioEstado;
                  const tieneAcciones =
                    aviso.id === avisos[0].id &&
                    aviso.cambio &&
                    (estadoCambio === "pendiente" ||
                      estadoCambio === "confirmada");

                  return (
                    <div
                      key={aviso.id}
                      className="rounded-lg border border-app-border bg-app-surface-2 px-3 py-2"
                    >
                      <p className="text-xs font-bold text-app-text">
                        {aviso.titulo}
                      </p>
                      <p className="mt-1 text-xs text-app-muted">
                        {aviso.detalle}
                      </p>
                      <p className="mt-1 text-[11px] text-app-muted">
                        {fechaHora(aviso.fechaProximoPago)} ·{" "}
                        {moneda(aviso.montoFuturo)}
                        {aviso.cantidadExtras > 0 &&
                          ` · ${aviso.cantidadExtras} sucursal(es) extra`}
                      </p>
                      {tieneAcciones && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {estadoCambio === "pendiente" && (
                            <button
                              onClick={() => void confirmarCambioDesdeAviso()}
                              disabled={accionAviso !== null}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-brand-contrast hover:bg-brand-hover transition disabled:opacity-50"
                            >
                              Confirmar cambio
                            </button>
                          )}
                          {estadoCambio === "confirmada" &&
                            activa.cambioPlan?.preapprovalInitPoint && (
                              <a
                                href={activa.cambioPlan.preapprovalInitPoint}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-brand-contrast hover:bg-brand-hover transition"
                              >
                                Autorizar cobro en Mercado Pago{" "}
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          <button
                            onClick={() => void cancelarCambioDesdeAviso()}
                            disabled={accionAviso !== null}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-app-border px-3 py-1.5 text-xs font-bold text-app-text hover:bg-app-surface transition disabled:opacity-50"
                          >
                            Cancelar cambio <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!activa.esPremiumGratis && (
            <>
              <div className="mt-5 rounded-xl border border-green-200 bg-white/70 p-4 dark:border-green-800 dark:bg-black/20">
                <p className="text-sm font-bold text-green-800 dark:text-green-200 mb-1">
                  Cambiar de plan
                </p>
                <p className="text-xs text-green-700 dark:text-green-300 mb-3">
                  El cambio se aplica al inicio del próximo período. Te avisamos
                  dentro de la app 48 horas antes con el monto exacto y opciones
                  para confirmar o cancelar.
                </p>
                {activa.cambioPlan &&
                  activa.cambioPlan.estado !== "cancelada" &&
                  activa.cambioPlan.estado !== "aplicada" && (
                    <div className="mb-3 flex items-start gap-2 rounded-lg bg-green-100 px-3 py-2 text-xs font-semibold text-green-800 dark:bg-green-900/40 dark:text-green-200">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Cambio a {activa.cambioPlan.plan} ({activa.cambioPlan.estado}) para el{" "}
                        {fechaHora(activa.cambioPlan.fechaAplicacion)}.
                        {activa.cambioPlan.estado === "pendiente" &&
                          " Revisá el aviso de renovación para confirmarlo."}
                        {activa.cambioPlan.estado === "confirmada" &&
                          " Autorizá el nuevo cobro desde el aviso para que se aplique."}
                      </span>
                    </div>
                  )}
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-[180px]">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-green-600 dark:text-green-400 mb-1">
                      Nuevo plan
                    </label>
                    <select
                      value={planElegido}
                      onChange={(e) =>
                        setPlanElegido(e.target.value as PlanSuscripcionMP)
                      }
                      className="w-full rounded-lg border border-green-300 bg-app-surface px-3 py-2 text-sm text-app-text focus:ring-2 focus:ring-brand outline-none"
                    >
                      {(["mensual", "trimestral", "anual"] as PlanSuscripcionMP[]).map(
                        (plan) => (
                          <option key={plan} value={plan}>
                            {plan.charAt(0).toUpperCase() + plan.slice(1)} — $
                            {PRECIOS_PLANES[plan]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <button
                    onClick={() => void handleCambiarPlan()}
                    disabled={
                      cambiandoPlan ||
                      planElegido === activa.plan ||
                      (!!activa.cambioPlan &&
                        activa.cambioPlan.estado !== "cancelada" &&
                        activa.cambioPlan.estado !== "aplicada")
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-3 py-2 text-sm font-bold text-white hover:bg-green-800 transition disabled:opacity-50"
                  >
                    {cambiandoPlan ? "Solicitando…" : "Solicitar cambio"}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                {mensajeCambio && (
                  <p className="mt-3 text-xs font-semibold text-green-800 dark:text-green-200">
                    {mensajeCambio}
                  </p>
                )}
              </div>
              <button onClick={handleCancelar} className="mt-4 text-sm text-green-700 dark:text-green-300 hover:underline flex items-center gap-1">
                <Trash2 className="w-4 h-4" /> Cancelar suscripción
              </button>
            </>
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
        <div className="rounded-2xl border border-brand/30 bg-brand-soft p-6">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="w-5 h-5 text-brand-ink" />
            <span className="font-bold text-brand-ink">Período de prueba vencido</span>
          </div>
          <p className="text-sm text-brand-ink mb-4">
            Tu prueba de 24 horas venció y el pago no se confirmó. Elegí un plan para activar Premium.
          </p>
        </div>
      )}

      {!loading && !activa && !pendiente && !pendienteVencida && cancelada && (
        <div className="rounded-2xl border border-app-border bg-app-surface p-6">
          <div className="flex items-center gap-3 mb-4">
            <Trash2 className="w-5 h-5 text-app-muted" />
            <span className="font-bold text-app-text">Cancelada</span>
          </div>
          <p className="text-sm text-app-muted">Tu suscripción fue cancelada.</p>
        </div>
      )}

      {!loading && !activa && !pendiente && !pendienteVencida && !cancelada && (
        <div className="rounded-xl border border-dashed border-app-border bg-app-surface p-8 text-center">
          <p className="text-app-muted">No tenés una suscripción activa.</p>
        </div>
      )}

      {error && <div className="bg-brand-soft border border-brand/30 rounded-xl p-4 text-brand-ink text-sm">{error}</div>}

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
