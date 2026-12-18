import { appBaseUrl } from "./mp";
import { tokenCambioPlan, type DatosTokenCambioPlan } from "./seguridad";
import type { CambioPlanPendiente, PlanSuscripcionMP, Suscripcion } from "@/types";

const RESEND_URL = "https://api.resend.com/emails";

export function correoConfigurado(): boolean {
  return !!process.env.RESEND_API_KEY && !!process.env.CONTACTO_FROM_EMAIL;
}

export function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatearPeso(valor: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(valor);
}

interface EnviarCorreoInput {
  to: string;
  subject: string;
  html: string;
  replyTo?: string | null;
}

export async function enviarCorreo({
  to,
  subject,
  html,
  replyTo,
}: EnviarCorreoInput): Promise<{ enviado: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACTO_FROM_EMAIL;
  if (!apiKey || !from) {
    console.warn(
      "Resend no configurado: definí RESEND_API_KEY y CONTACTO_FROM_EMAIL."
    );
    return { enviado: false, error: "Email no configurado." };
  }

  try {
    const resp = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });

    if (!resp.ok) {
      const detalle = (await resp.text()).slice(0, 300);
      console.error("Resend rechazó el email:", resp.status, detalle);
      return { enviado: false, error: `Resend ${resp.status}` };
    }
    return { enviado: true };
  } catch (error) {
    console.error("Error enviando email con Resend:", error);
    return { enviado: false, error: "No se pudo enviar el email." };
  }
}

function boton(href: string, texto: string, color: string): string {
  return `<a href="${href}" style="display:inline-block;padding:12px 18px;margin:6px 4px;border-radius:10px;background:${color};color:#ffffff;font-weight:700;text-decoration:none">${texto}</a>`;
}

/** Aviso de renovación: solo se envía a la cuenta madre. */
export async function enviarAvisoRenovacion({
  suscripcion,
  montoFuturo,
  cantidadExtras,
}: {
  suscripcion: Suscripcion;
  montoFuturo: number;
  cantidadExtras: number;
}): Promise<boolean> {
  const cambio = suscripcion.cambioPlan ?? null;
  const datosBase: Omit<DatosTokenCambioPlan, "accion"> = {
    uid: suscripcion.ownerId ?? "",
    suscripcionId: suscripcion.id,
    plan: cambio?.plan ?? suscripcion.plan,
    fechaAplicacion: suscripcion.fechaProximoPago,
  };
  const base = appBaseUrl();
  const params = new URLSearchParams({
    uid: datosBase.uid,
    suscripcionId: datosBase.suscripcionId,
    plan: datosBase.plan,
    fecha: datosBase.fechaAplicacion,
  });
  const confirmar = cambio
    ? `${base}/api/suscripciones/cambiar-plan/confirmar?${params.toString()}&token=${encodeURIComponent(
        tokenCambioPlan({ ...datosBase, accion: "confirmar" })
      )}`
    : null;
  const cancelar = cambio
    ? `${base}/api/suscripciones/cambiar-plan/cancelar?${params.toString()}&token=${encodeURIComponent(
        tokenCambioPlan({ ...datosBase, accion: "cancelar" })
      )}`
    : `${base}/suscripciones`;

  const detalleCambio = cambio
    ? `<p>Vas a cambiar de <b>${escaparHtml(suscripcion.plan)}</b> a <b>${escaparHtml(
        cambio.plan
      )}</b> el ${escaparHtml(
        new Date(cambio.fechaAplicacion).toLocaleString("es-AR")
      )}.</p>`
    : `<p>Tu plan <b>${escaparHtml(suscripcion.plan)}</b> se renueva automáticamente.</p>`;

  const html = `
    <div style="font-family:Arial,sans-serif;color:#1f2937;line-height:1.5">
      <h2>Renovación próxima de PalitoMaster</h2>
      <p>Hola, este aviso es solo para la cuenta madre.</p>
      ${detalleCambio}
      <p><b>Monto que se cobrará:</b> ${formatearPeso(montoFuturo)}</p>
      ${
        cantidadExtras > 0
          ? `<p>Incluye ${cantidadExtras} sucursal(es) extra a $2.490/mes cada una.</p>`
          : ""
      }
      <p>
        ${
          confirmar
            ? boton(confirmar, "Confirmar cambio de plan", "#059669") +
              boton(cancelar, "Cancelar cambio", "#dc2626")
            : boton(cancelar, "Revisar mi suscripción", "#2563eb")
        }
      </p>
      <p style="font-size:12px;color:#6b7280">
        Si no confirmás el cambio, se mantiene el plan actual. Tus datos y los de tus sucursales no se eliminan.
      </p>
    </div>`;

  const { enviado } = await enviarCorreo({
    to: suscripcion.email,
    subject: "PalitoMaster: renovación en menos de 48 horas",
    html,
  });
  return enviado;
}

export function etiquetaPlan(plan: PlanSuscripcionMP): string {
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

export function resumenCambio(cambio: CambioPlanPendiente): string {
  return `${etiquetaPlan(cambio.plan)} (${formatearPeso(cambio.precio)})`;
}
