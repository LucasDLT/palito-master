import {
  MercadoPagoConfig,
  PreApproval,
  PreApprovalPlan,
  Payment,
  Preference,
} from "mercadopago";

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
    preference: new Preference(client),
  };
}

export function appBaseUrl(): string {
  const configurada = process.env.APP_URL;
  if (configurada) return configurada.replace(/\/$/, "");

  // En Vercel, VERCEL_URL apunta al deploy/preview y puede caer en protección de
  // deployment. El retorno de MP debe usar siempre el dominio público de la app.
  if (process.env.NODE_ENV === "production") {
    return "https://palito-master.vercel.app";
  }

  return "http://localhost:3000";
}

export const PRECIOS_PLANES: Record<string, number> = {
  mensual: 4990,
  trimestral: 12990,
  anual: 44990,
};

export const MESES_POR_PLAN: Record<string, number> = {
  mensual: 1,
  trimestral: 3,
  anual: 12,
};
