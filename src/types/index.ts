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
