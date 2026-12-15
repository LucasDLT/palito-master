import type {
  PlanSuscripcionMP,
  Suscripcion,
  PagoMP,
  MetodoPagoGuardado,
  AccesoPremium,
} from "@/types";

/** Correos con acceso premium gratuito permanente (sin pasar por Mercado Pago). */
export const CORREOS_PREMIUM_GRATIS = [
  "m.pauladlt@gmail.com",
  "lucasebasdlt@gmail.com",
];

/** Precios de los planes en ARS. */
export const PRECIOS_PLANES: Record<PlanSuscripcionMP, number> = {
  mensual: 4990,
  trimestral: 12990,
  anual: 44990,
};

/** Días de duración por plan (para calcular fechaProximoPago tras pago aprobado). */
export const DIAS_POR_PLAN: Record<PlanSuscripcionMP, number> = {
  mensual: 30,
  trimestral: 90,
  anual: 365,
};

/** Genera un ID único con prefijo. */
export function nuevoId(prefijo: string): string {
  return `${prefijo}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function ahoraISO(): string {
  return new Date().toISOString();
}

function sumarDias(iso: string, dias: number): string {
  const fecha = new Date(iso);
  fecha.setDate(fecha.getDate() + dias);
  return fecha.toISOString();
}

export function esCorreoPremiumGratis(email: string): boolean {
  return CORREOS_PREMIUM_GRATIS.includes(email.toLowerCase().trim());
}

/**
 * Crea una suscripción en estado pendiente con prueba de 24hs.
 * Si el correo es premium gratis, se activa sin pago.
 */
export function crearSuscripcionEnEstado({
  email,
  plan,
  esPremiumGratis = false,
}: {
  email: string;
  plan: PlanSuscripcionMP;
  esPremiumGratis?: boolean;
}): Suscripcion {
  const ahora = ahoraISO();
  const precio = PRECIOS_PLANES[plan];
  const esGratis = esPremiumGratis || esCorreoPremiumGratis(email);

  return {
    id: nuevoId("suscripcion"),
    email,
    plan,
    estado: esGratis ? "activa" : "pendiente",
    precio: esGratis ? 0 : precio,
    fechaInicio: ahora,
    // gratis: sin vencimiento práctico; pago: 24hs de prueba
    fechaProximoPago: esGratis ? sumarDias(ahora, 3650) : sumarDias(ahora, 1),
    fechaCancelacion: null,
    mercadoPagoCustomerId: null,
    mercadoPagoPreapprovalId: null,
    esPremiumGratis: esGratis,
    enPeriodoPrueba: !esGratis,
  };
}

export function registrarPagoEnEstado({
  suscripcionId,
  monto,
  estado = "pendiente",
  referenciaExterna,
}: {
  suscripcionId: string;
  monto: number;
  estado?: PagoMP["estado"];
  referenciaExterna?: string | null;
}): PagoMP {
  return {
    id: nuevoId("pago"),
    suscripcionId,
    monto,
    estado,
    fecha: ahoraISO(),
    referenciaExterna: referenciaExterna ?? null,
  };
}

export function guardarMetodoPagoEnEstado({
  descripcion,
  esPredeterminado = false,
}: {
  descripcion: string;
  esPredeterminado?: boolean;
}): MetodoPagoGuardado {
  return {
    id: nuevoId("metodo"),
    tipo: "tarjeta",
    descripcion,
    esPredeterminado,
    fechaCreacion: ahoraISO(),
  };
}

export function cancelarSuscripcionEnEstado(suscripcion: Suscripcion): Suscripcion {
  return {
    ...suscripcion,
    estado: "cancelada",
    fechaCancelacion: ahoraISO(),
    enPeriodoPrueba: false,
  };
}

export function activarSuscripcionDespuesDePago({
  suscripcion,
  plan,
  mercadoPagoCustomerId,
  mercadoPagoPreapprovalId,
}: {
  suscripcion: Suscripcion;
  plan: PlanSuscripcionMP;
  mercadoPagoCustomerId?: string | null;
  mercadoPagoPreapprovalId?: string | null;
}): Suscripcion {
  const ahora = ahoraISO();
  return {
    ...suscripcion,
    plan,
    estado: "activa",
    precio: PRECIOS_PLANES[plan],
    fechaInicio: ahora,
    fechaProximoPago: sumarDias(ahora, DIAS_POR_PLAN[plan]),
    mercadoPagoCustomerId: mercadoPagoCustomerId ?? suscripcion.mercadoPagoCustomerId,
    mercadoPagoPreapprovalId:
      mercadoPagoPreapprovalId ?? suscripcion.mercadoPagoPreapprovalId,
    enPeriodoPrueba: false,
  };
}

/** Acceso premium:
 * - whitelist gratis activa
 * - suscripción activa
 * - suscripción pendiente en prueba de 24hs aún no vencida
 */
export function verificarAccesoPremium({
  email,
  suscripciones,
}: {
  email: string;
  suscripciones: Suscripcion[];
}): AccesoPremium {
  const emailNormalizado = email.toLowerCase().trim();

  if (esCorreoPremiumGratis(emailNormalizado)) {
    const suscripcionGratis = suscripciones.find(
      (s) =>
        s.email.toLowerCase().trim() === emailNormalizado &&
        s.esPremiumGratis === true &&
        s.estado === "activa"
    );
    return { tieneAcceso: true, motivo: "premium_gratis", suscripcion: suscripcionGratis ?? null };
  }

  const propia = suscripciones.filter(
    (s) => s.email.toLowerCase().trim() === emailNormalizado
  );

  const activa = propia.find((s) => s.estado === "activa");
  if (activa) {
    return { tieneAcceso: true, motivo: "suscripcion_activa", suscripcion: activa };
  }

  const enPrueba = propia.find(
    (s) =>
      s.estado === "pendiente" &&
      s.enPeriodoPrueba === true &&
      new Date(s.fechaProximoPago) > new Date()
  );
  if (enPrueba) {
    // acceso temporal durante la prueba de 24hs
    return { tieneAcceso: true, motivo: "suscripcion_activa", suscripcion: enPrueba };
  }

  return { tieneAcceso: false, motivo: "sin_acceso", suscripcion: null };
}

export function estaVencida(suscripcion: Suscripcion): boolean {
  if (suscripcion.esPremiumGratis === true) return false;
  if (suscripcion.estado === "pendiente" && suscripcion.enPeriodoPrueba) {
    return new Date(suscripcion.fechaProximoPago) <= new Date();
  }
  if (suscripcion.estado !== "activa") return false;
  return new Date(suscripcion.fechaProximoPago) <= new Date();
}

export function suscripcionesDeUsuario(suscripciones: Suscripcion[], email: string): Suscripcion[] {
  const emailNormalizado = email.toLowerCase().trim();
  return suscripciones.filter((s) => s.email.toLowerCase().trim() === emailNormalizado);
}

export function pagosDeSuscripcion(pagos: PagoMP[], suscripcionId: string): PagoMP[] {
  return pagos.filter((p) => p.suscripcionId === suscripcionId);
}

export function metodoPredeterminado(metodos: MetodoPagoGuardado[]): MetodoPagoGuardado | undefined {
  return metodos.find((m) => m.esPredeterminado === true);
}
