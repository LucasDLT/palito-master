"use client";

import { useState } from "react";
import { ArrowRight, Crown, ShieldCheck, Clock } from "lucide-react";
import { useSuscripcion } from "@/lib/suscripciones-store";
import { esCorreoPremiumGratis, PRECIOS_PLANES } from "@/lib/suscripciones";
import { useAuth } from "@/lib/auth";
import { fechaHora, moneda } from "@/lib/format";
import { Toasts, type ToastItem, type ToastTipo } from "@/components/ui";

export function PlanesSuscripcion() {
  const { user } = useAuth();
  const { crearSuscripcion, loading, error, suscripciones } = useSuscripcion();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (mensaje: string, tipo: ToastTipo = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const email = user?.email ?? "";
  const esGratis = esCorreoPremiumGratis(email);

  const planVigente = suscripciones.find(
    (s) =>
      s.estado === "activa" ||
      s.estado === "pausada" ||
      (s.estado === "pendiente" &&
        s.enPeriodoPrueba &&
        new Date(s.fechaProximoPago) > new Date())
  );
  const hayPlanVigente = !!planVigente && !esGratis;

  const mensajePlanVigente =
    planVigente?.estado === "activa"
      ? "Ya tenés una suscripción activa. No hace falta volver a pagar."
      : planVigente?.estado === "pausada"
      ? "Tu suscripción está pausada. Gestioná ese plan antes de pagar otro."
      : `Ya tenés una suscripción en prueba hasta ${fechaHora(
          planVigente?.fechaProximoPago ?? ""
        )}. Completá ese pago antes de elegir otro plan.`;

  const handleSuscribirse = async (plan: "mensual" | "trimestral" | "anual") => {
    if (esGratis) {
      pushToast("Tu correo ya tiene acceso Premium gratuito permanente.", "success");
      return;
    }
    if (hayPlanVigente) {
      pushToast(mensajePlanVigente, "warning");
      return;
    }
    const resultado = await crearSuscripcion(plan);
    if (resultado?.initPoint) {
      pushToast("Suscripción creada. Redirigiendo a Mercado Pago...", "success");
      setTimeout(() => {
        window.location.href = resultado.initPoint as string;
      }, 800);
    } else if (resultado) {
      pushToast("Suscripción activada.", "success");
    }
  };

  return (
    <section className="space-y-8">
      <div className="flex items-end justify-between gap-4 sm:gap-6">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Planes Premium <span className="text-rose-500">●</span>
          </h2>
          <p className="text-zinc-500 mt-1">
            Desbloqueá todas las funciones de PalitoMaster. Pago con Mercado Pago.
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-300 mt-2 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-lg px-3 py-2 inline-block">
            Al elegir un plan se activa una <b>prueba gratis de 24 horas</b> automáticamente. Después de ese plazo, si el pago no se confirma, se pausa el acceso Premium hasta que completes el pago.
          </p>
        </div>
        {esGratis && (
          <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-xl px-4 py-2 text-green-800 text-sm">
            <Crown className="w-4 h-4" />
            <span>Acceso Premium gratuito permanente</span>
          </div>
        )}
      </div>

      {hayPlanVigente && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 px-4 py-3 text-amber-800 dark:text-amber-200">
          <Crown className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold">{mensajePlanVigente}</p>
            <p className="text-xs mt-1">
              No se pueden acumular planes. Si querés cambiar de plan, cancelá la
              actual desde “Tu suscripción” y después elegí uno nuevo.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <PlanCard
          clave="mensual"
          titulo="Mensual"
          precio={PRECIOS_PLANES.mensual}
          descripcion="Ideal para probar todas las funciones Premium por un mes."
          beneficio="Renovación automática cada 30 días."
          icono={<Clock className="w-5 h-5" />}
          esMasVendido={false}
          esGratis={esGratis}
          loading={loading}
          bloqueado={hayPlanVigente}
          onSuscribirse={handleSuscribirse}
        />
        <PlanCard
          clave="trimestral"
          titulo="Trimestral"
          precio={PRECIOS_PLANES.trimestral}
          descripcion="Ahorrá aproximadamente un 13% respecto al plan mensual."
          beneficio="Renovación automática cada 90 días."
          icono={<ShieldCheck className="w-5 h-5" />}
          esMasVendido={true}
          esGratis={esGratis}
          loading={loading}
          bloqueado={hayPlanVigente}
          onSuscribirse={handleSuscribirse}
        />
        <PlanCard
          clave="anual"
          titulo="Anual"
          precio={PRECIOS_PLANES.anual}
          descripcion="El mejor precio: aproximadamente 2 meses gratis respecto al mensual."
          beneficio="Renovación automática cada 365 días."
          icono={<Crown className="w-5 h-5" />}
          esMasVendido={false}
          esGratis={esGratis}
          loading={loading}
          bloqueado={hayPlanVigente}
          onSuscribirse={handleSuscribirse}
        />
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-rose-800 text-sm">
          {error}
        </div>
      )}

      <Toasts toasts={toasts} />
    </section>
  );
}

function PlanCard({
  clave,
  titulo,
  precio,
  descripcion,
  beneficio,
  icono,
  esMasVendido,
  esGratis,
  loading,
  bloqueado,
  onSuscribirse,
}: {
  clave: string;
  titulo: string;
  precio: number;
  descripcion: string;
  beneficio: string;
  icono: React.ReactNode;
  esMasVendido: boolean;
  esGratis: boolean;
  loading: boolean;
  bloqueado: boolean;
  onSuscribirse: (plan: "mensual" | "trimestral" | "anual") => void;
}) {
  return (
    <div
      className={`rounded-2xl border p-6 relative ${
        esMasVendido
          ? "border-rose-500 bg-rose-50 dark:bg-rose-950/20 ring-1 ring-rose-500"
          : "border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
      }`}
    >
      {esMasVendido && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-rose-500 text-white text-xs font-bold px-3 py-1 rounded-full">
          Más elegido
        </span>
      )}
      <div className="flex items-center gap-2 mb-4">
        <span className={esMasVendido ? "text-rose-600 dark:text-rose-400" : "text-zinc-500 dark:text-zinc-400"}>{icono}</span>
        <span className={`text-sm font-semibold ${esMasVendido ? "text-rose-700 dark:text-rose-300" : "text-zinc-500 dark:text-zinc-400"}`}>
          {titulo}
        </span>
      </div>
      <div className="mb-6">
        <span className={`text-3xl font-bold ${esMasVendido ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-900 dark:text-zinc-100"}`}>{new Intl.NumberFormat("es-AR", {
          style: "currency",
          currency: "ARS",
          maximumFractionDigits: 0,
        }).format(precio)}</span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400"> / período</span>
      </div>
      <p className={`text-xs mb-6 ${esMasVendido ? "text-zinc-600 dark:text-zinc-300" : "text-zinc-500 dark:text-zinc-400"}`}>
        {descripcion}
      </p>
      <p className={`text-[11px] mb-6 ${esMasVendido ? "text-zinc-500 dark:text-zinc-400" : "text-zinc-400"}`}>{beneficio}</p>
      <button
        onClick={() => onSuscribirse(clave as "mensual" | "trimestral" | "anual")}
        disabled={loading || esGratis || bloqueado}
        className={`w-full py-3 rounded-xl font-bold text-sm transition ${
          esGratis || bloqueado
            ? "bg-zinc-200 dark:bg-zinc-800 text-zinc-500 cursor-not-allowed"
            : esMasVendido
            ? "bg-rose-500 text-white hover:bg-rose-600 shadow-lg shadow-rose-500/30"
            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700"
        }`}
      >
        {esGratis ? (
          "Ya tenés acceso"
        ) : bloqueado ? (
          "Ya tenés un plan"
        ) : (
          <>
            {loading ? "Procesando..." : "Pagar con Mercado Pago"}
            <ArrowRight className="ml-2 w-4 h-4 inline" />
          </>
        )}
      </button>
    </div>
  );
}