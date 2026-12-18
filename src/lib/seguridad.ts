import crypto from "crypto";

function secreto(): string {
  const valor = process.env.CRON_SECRET;
  if (!valor) {
    throw new Error(
      "Falta CRON_SECRET. Configuralo localmente y en Vercel para los avisos y los links de confirmación."
    );
  }
  return valor;
}

function firmar(datos: string): string {
  return crypto
    .createHmac("sha256", secreto())
    .update(datos)
    .digest("base64url");
}

export interface DatosTokenCambioPlan {
  uid: string;
  suscripcionId: string;
  plan: string;
  fechaAplicacion: string;
  accion: "confirmar" | "cancelar";
}

function cadenaToken(d: DatosTokenCambioPlan): string {
  return [
    d.uid,
    d.suscripcionId,
    d.plan,
    d.fechaAplicacion,
    d.accion,
  ].join("|");
}

export function tokenCambioPlan(d: DatosTokenCambioPlan): string {
  return firmar(cadenaToken(d));
}

export function verificarTokenCambioPlan(
  d: DatosTokenCambioPlan,
  token: string
): boolean {
  const esperado = firmar(cadenaToken(d));
  try {
    const a = Buffer.from(esperado);
    const b = Buffer.from(token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
