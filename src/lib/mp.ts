import { MercadoPagoConfig, PreApproval, PreApprovalPlan, Payment } from "mercadopago";

export function getMp() {
  // Permite definir credenciales de prueba en *_TEST sin pisar las de producción.
  const accessToken =
    process.env.MERCADOPAGO_ACCESS_TOKEN_TEST || process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("MERCADOPAGO_ACCESS_TOKEN no está configurado.");
  }
  const client = new MercadoPagoConfig({ accessToken });
  return {
    client,
    preapproval: new PreApproval(client),
    preapprovalPlan: new PreApprovalPlan(client),
    payment: new Payment(client),
  };
}

export function appBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
  ).replace(/\/$/, "");
}

export const PRECIOS_PLANES: Record<string, number> = {
  mensual: 100,
  trimestral: 200,
  anual: 300,
};

export const MESES_POR_PLAN: Record<string, number> = {
  mensual: 1,
  trimestral: 3,
  anual: 12,
};
