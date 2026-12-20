export interface Helado {
  id: string;
  ownerId?: string;
  nombre: string;
  tipoBase: "agua" | "crema";
  colores: string[];
  icono: string;
  /** Último costo unitario conocido (referencia para la próxima partida). */
  precioCosto: number;
  precioVenta: number;
  /** Suma de remanentes de todas las partidas. */
  stockActual: number;
  umbralAlerta: number;
  /** Contador operativo; se reinicia al cerrar período. */
  ventasTotales: number;
  creadoEn: string;
  esDemo?: boolean;
}

export type EstadoPartida = "en_venta" | "en_espera" | "agotada";

export interface Partida {
  id: string;
  ownerId?: string;
  heladoId: string;
  heladoNombre: string;
  fechaIngreso: string;
  fechaActivacion?: string | null;
  fechaAgotada?: string | null;
  /** Última vez que la partida se devolvió a su stock inicial. */
  fechaReinicio?: string | null;
  cantidadInicial: number;
  cantidadVendida: number;
  cantidadRemanente: number;
  costoUnitario: number;
  costoTotal: number;
  estado: EstadoPartida;
  esDemo?: boolean;
}

export interface AsignacionPartida {
  partidaId: string;
  cantidad: number;
  costoUnitario: number;
}

export type MotivoModificacionVenta =
  | "edicion_venta"
  | "reinicio_partida"
  | "cambio_precio_helado";

export type MotivoAnulacionVenta = "anulacion_manual" | "reinicio_partida";

export interface Venta {
  id: string;
  ownerId?: string;
  heladoId: string;
  heladoNombre: string;
  cantidad: number;
  precioUnitario: number;
  total: number;
  costoTotal: number;
  ganancia: number;
  fecha: string;
  asignaciones: AsignacionPartida[];
  /** Si tiene período, la venta fue archivada al cerrar un período. */
  periodoId?: string | null;
  /** La venta fue editada después de registrarse. */
  modificada?: boolean;
  modificadaEn?: string;
  motivoModificacion?: MotivoModificacionVenta;
  /** La venta se anuló, pero se conserva para auditoría. */
  anulada?: boolean;
  anuladaEn?: string;
  motivoAnulacion?: MotivoAnulacionVenta;
  esDemo?: boolean;
}

export interface EditarVentaInput {
  cantidad: number;
  precioUnitario: number;
  fecha: string;
}

export interface EditarHeladoInput {
  nombre: string;
  tipoBase: "agua" | "crema";
  colores: string[];
  icono: string;
  precioCosto: number;
  precioVenta: number;
  umbralAlerta: number;
  /** Cantidad inicial de la partida en curso. */
  cantidadPartidaActual: number;
}

export interface OpcionesEdicionHelado {
  /** Recalcula todas las ventas del helado al nuevo precio de venta. */
  recalcularHistorial: boolean;
}

export interface DetallePeriodo {
  heladoId: string;
  heladoNombre: string;
  unidades: number;
  facturacion: number;
  ganancia: number;
}

export interface Periodo {
  id: string;
  ownerId?: string;
  nombre: string;
  fechaInicio: string;
  fechaCierre: string;
  alcance: "global" | `helado:${string}`;
  unidades: number;
  facturacion: number;
  costo: number;
  ganancia: number;
  detalle: DetallePeriodo[];
  esDemo?: boolean;
}

export type TipoEvento =
  | "partida_agregada"
  | "partida_activada"
  | "partida_agotada"
  | "partida_reiniciada"
  | "periodo_cerrado"
  | "helado_editado"
  | "venta_modificada"
  | "venta_anulada";

export interface Evento {
  id: string;
  ownerId?: string;
  tipo: TipoEvento;
  mensaje: string;
  heladoId?: string;
  partidaId?: string;
  fecha: string;
  esDemo?: boolean;
}

export interface ClimaInfo {
  temperatura: number;
  descripcion: string;
  ciudad: string;
  cargando: boolean;
  error?: string;
}

export type AlcanceReinversion = "total" | "partida";

export interface ResultadoVenta {
  venta: Venta;
  partidaAgotada?: Partida;
  partidaActivada?: Partida;
}

export interface ResultadoAgregarPartida {
  partida: Partida;
  remanenteAnterior: number;
}

/** Estados de una suscripción de Mercado Pago. */
export type EstadoSuscripcionMP =
  | "activa"
  | "cancelada"
  | "pausada"
  | "pendiente"      // esperando primer pago o pago recurrente
  | "expirada";      // vencida por no pago (incluido fin de prueba de 24hs)

/** Planes disponibles con precios en ARS. */
export type PlanSuscripcionMP = "mensual" | "trimestral" | "anual";

export interface Suscripcion {
  id: string;
  ownerId?: string;
  email: string;
  plan: PlanSuscripcionMP;
  estado: EstadoSuscripcionMP;
  precio: number;                    // monto del plan en ARS
  fechaInicio: string;               // ISO
  fechaProximoPago: string;          // ISO (prueba: ahora + 24hs)
  fechaCancelacion?: string | null;
  mercadoPagoCustomerId?: string | null;
  mercadoPagoPreapprovalId?: string | null; // ID de suscripción recurrente de MP
  esPremiumGratis?: boolean;         // true si está en whitelist (sin cobro)
  enPeriodoPrueba?: boolean;         // true durante las primeras 24hs
  /** Cambio de plan solicitado por la madre; se aplica al próximo vencimiento. */
  cambioPlan?: CambioPlanPendiente | null;
  /** Marca el ciclo ya avisado dentro de la app (evita duplicados). */
  aviso48hPara?: string | null;
  aviso48hEn?: string | null;
  esDemo?: boolean;
}

export type CambioPlanEstado =
  | "pendiente"
  | "confirmada"
  | "cancelada"
  | "aplicada";

export interface CambioPlanPendiente {
  plan: PlanSuscripcionMP;
  precio: number;
  estado: CambioPlanEstado;
  solicitadoEn: string;
  fechaAplicacion: string;
  confirmadoEn?: string | null;
  aplicadoEn?: string | null;
  /** Preapproval nuevo (ya autorizado por la madre) que reemplaza al actual. */
  nuevoPreapprovalId?: string | null;
  /** Link para volver a autorizar el cobro si se interrumpió el flujo. */
  preapprovalInitPoint?: string | null;
  preapprovalAutorizada?: boolean;
}

/** Documento `cambiosProgramados/{uid}`; se escribe solo desde el servidor. */
export interface CambioProgramado {
  uid: string;
  ownerId: string;
  suscripcionId: string;
  planActual: PlanSuscripcionMP;
  planNuevo: PlanSuscripcionMP;
  precioNuevo: number;
  fechaAplicacion: string;
  estado: CambioPlanEstado;
  solicitadoEn: string;
  confirmadoEn?: string | null;
  aplicadoEn?: string | null;
  canceladoEn?: string | null;
  nuevoPreapprovalId?: string | null;
  preapprovalInitPoint?: string | null;
  preapprovalAutorizada?: boolean;
  actualizadoEn?: string | null;
}

/** Aviso de renovación escrito por el cron; se lee desde la cuenta madre. */
export interface AvisoRenovacion {
  id: string;
  ownerId: string;
  suscripcionId: string;
  tipo: "renovacion";
  titulo: string;
  detalle: string;
  montoFuturo: number;
  cantidadExtras: number;
  planActual: PlanSuscripcionMP;
  planFuturo: PlanSuscripcionMP;
  fechaAplicacion: string;
  fechaProximoPago: string;
  /** Ciclo al que corresponde el aviso; evita duplicados por renovación. */
  para: string;
  cambio: boolean;
  cambioEstado: CambioPlanEstado | null;
  leido: boolean;
  creadoEn: string;
  /** Links firmados: solo compatibilidad; la UI usa endpoints autenticados. */
  urlConfirmar?: string | null;
  urlCancelar?: string | null;
}

export type EstadoAddon = "pendiente" | "activa" | "cancelada";

/** Slot extra de sucursal, siempre a cargo de la cuenta madre. */
export interface Addon {
  id: string;
  ownerId: string;
  tipo: "sucursal_extra";
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  emailInvitado?: string | null;
  sucursalId?: string | null;
  /** Precio recurrente completo ($2.490). */
  precio: number;
  /** Primer cobro proporcional hasta el vencimiento de la madre. */
  precioInicial?: number;
  estado: EstadoAddon;
  fechaInicio: string;
  fechaProximoPago: string;
  mercadoPagoPreapprovalId?: string | null;
  mercadoPagoPreapprovalInitPoint?: string | null;
  mercadoPagoPreferenceId?: string | null;
  pagoInicialId?: string | null;
  pagoInicialAprobado?: boolean;
  preapprovalAutorizada?: boolean;
  /** Legacy: true cuando un preapproval con primer cobro reducido ya se ajustó. */
  tarifaCompleta?: boolean;
  motivoCancelacion?: "incluida_en_plan" | "usuario" | "mp" | null;
  accesoHasta?: string | null;
  error?: string | null;
  creadoEn: string;
  actualizadoEn?: string | null;
}

export interface PagoMP {
  id: string;
  ownerId?: string;
  suscripcionId: string;
  addonId?: string | null;
  monto: number;
  estado: "pendiente" | "aprobado" | "rechazado" | "reembolsado";
  fecha: string;                     // ISO
  referenciaExterna?: string | null; // payment id de Mercado Pago
  tipo?: "base" | "extra" | "pago_inicial";
  esDemo?: boolean;
}

export interface MetodoPagoGuardado {
  id: string;
  ownerId?: string;
  tipo: "tarjeta";                   // solo tarjeta vía Mercado Pago
  descripcion: string;               // ej: "Visa *1234"
  esPredeterminado: boolean;
  fechaCreacion: string;             // ISO
  esDemo?: boolean;
}

/** Resultado al verificar si un usuario tiene acceso premium. */
export type AccesoPremium = {
  tieneAcceso: boolean;
  motivo: "premium_gratis" | "suscripcion_activa" | "sin_acceso";
  suscripcion?: Suscripcion | null;
};

/** Sucursal / ubicación de venta (función Premium). */
export type SlotSucursal = "incluido" | "extra";
export type EstadoInvitacion = "pendiente" | "vinculada" | "revocada";

export interface Sucursal {
  id: string;
  /** UID de la cuenta madre (dueña de la suscripción). */
  ownerId?: string;
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  activo: boolean;
  creadoEn: string;
  /** Correo de la cuenta hija invitada (normalizado). */
  emailInvitado?: string | null;
  /** UID de la cuenta hija una vez aceptada la invitación. */
  cuentaUid?: string | null;
  estadoInvitacion?: EstadoInvitacion;
  slotTipo?: SlotSucursal;
  addonId?: string | null;
  /** Acceso habilitado hasta esta fecha; null = mientras la madre esté activa. */
  accesoHasta?: string | null;
  actualizadoEn?: string | null;
  esDemo?: boolean;
}

/** Roles del sistema. Una cuenta sin perfil se trata como "madre". */
export type RolUsuario = "madre" | "sucursal" | "superadmin";

export interface PerfilUsuario {
  uid: string;
  email: string;
  nombre?: string | null;
  rol: RolUsuario;
  /** UID de la madre, solo cuando rol === "sucursal". */
  madreUid?: string | null;
  /** Sucursal vinculada, solo cuando rol === "sucursal". */
  sucursalId?: string | null;
  creadoEn: string;
  actualizadoEn?: string | null;
  /** false cuando la madre perdió Premium o se revocó el acceso (solo lectura). */
  accesoHabilitado?: boolean | null;
}
