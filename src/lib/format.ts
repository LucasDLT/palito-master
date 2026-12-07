export function moneda(valor: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(valor) ? valor : 0);
}

export function numero(valor: number): string {
  return new Intl.NumberFormat("es-AR").format(
    Number.isFinite(valor) ? valor : 0
  );
}

export function porcentaje(parte: number, total: number): number {
  if (!total) return 0;
  return Math.round((parte / total) * 100);
}

export function inicioDelDia(fecha: Date): Date {
  const d = new Date(fecha);
  d.setHours(0, 0, 0, 0);
  return d;
}

export type PeriodoCalendario = "dia" | "semana" | "mes";

const DIA_MS = 24 * 60 * 60 * 1000;

/** La semana empieza el lunes. */
export function rangoPeriodo(
  periodo: PeriodoCalendario,
  ahora: Date
): { inicio: Date; fin: Date } {
  if (periodo === "dia") {
    return { inicio: inicioDelDia(ahora), fin: ahora };
  }

  if (periodo === "semana") {
    const diaSemana = ahora.getDay(); // 0 = domingo
    const diasDesdeLunes = (diaSemana + 6) % 7;
    const inicio = inicioDelDia(
      new Date(ahora.getTime() - diasDesdeLunes * DIA_MS)
    );
    return { inicio, fin: ahora };
  }

  const inicio = new Date(ahora.getFullYear(), ahora.getMonth(), 1, 0, 0, 0, 0);
  return { inicio, fin: ahora };
}

export function dentroDeRango(
  iso: string,
  rango: { inicio: Date; fin: Date }
): boolean {
  const fecha = new Date(iso);
  return fecha >= rango.inicio && fecha <= rango.fin;
}

export function etiquetaPeriodo(
  periodo: PeriodoCalendario,
  ahora: Date
): string {
  if (periodo === "dia") {
    return ahora.toLocaleDateString("es-AR", {
      weekday: "long",
      day: "2-digit",
      month: "short",
    });
  }
  if (periodo === "semana") {
    return `Semana del ${rangoPeriodo("semana", ahora).inicio.toLocaleDateString(
      "es-AR",
      { day: "2-digit", month: "short" }
    )}`;
  }
  return ahora.toLocaleDateString("es-AR", { month: "long", year: "numeric" });
}

export function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "short",
  });
}

export function fechaHora(iso: string): string {
  return new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function horaCorta(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Valor compatible con <input type="datetime-local"> en hora local. */
export function aInputFechaHora(iso: string): string {
  const fecha = new Date(iso);
  if (!Number.isFinite(fecha.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(
    fecha.getDate()
  )}T${pad(fecha.getHours())}:${pad(fecha.getMinutes())}`;
}

/** Convierte el valor de un datetime-local a ISO (UTC). */
export function deInputFechaHora(valor: string): string {
  const fecha = new Date(valor);
  return Number.isFinite(fecha.getTime()) ? fecha.toISOString() : "";
}

export function fechaCompleta(iso: string): string {
  return new Date(iso).toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function iniciales(nombre: string, email?: string | null): string {
  const base = nombre?.trim() || email?.split("@")[0] || "U";
  return base
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
