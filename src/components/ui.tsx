"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

/* ---------------------------- Modal genérico ---------------------------- */

type ModalSize = "sm" | "md" | "lg" | "xl" | "2xl";

const TAMANOS: Record<ModalSize, string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  size?: ModalSize;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Evita cerrar al tocar el fondo (útil para flujos obligatorios). */
  bloqueante?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = "md",
  children,
  footer,
  bloqueante = false,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !bloqueante) onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflowOriginal;
    };
  }, [open, onClose, bloqueante]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !bloqueante) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${TAMANOS[size]} max-h-[92vh] sm:max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl`}
      >
        {(title || icon) && (
          <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-zinc-100 dark:border-zinc-800 sticky top-0 bg-white/95 dark:bg-zinc-900/95 backdrop-blur z-10">
            <div className="flex items-center gap-3 min-w-0">
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {!bloqueante && (
              <button
                onClick={onClose}
                aria-label="Cerrar"
                className="p-2 -mr-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}

        <div className="px-5 sm:px-6 py-5">{children}</div>

        {footer && (
          <div className="px-5 sm:px-6 py-4 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 sticky bottom-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- Botones base ----------------------------- */

type Variante = "primary" | "secondary" | "ghost" | "danger" | "success";

const VARIANTES: Record<Variante, string> = {
  primary:
    "bg-rose-500 hover:bg-rose-600 text-white shadow-md shadow-rose-500/25",
  secondary:
    "bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-700",
  ghost:
    "bg-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800",
  danger: "bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/25",
  success:
    "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/25",
};

export function Boton({
  variante = "primary",
  className = "",
  cargando = false,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  cargando?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={props.disabled || cargando}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTES[variante]} ${className}`}
    >
      {cargando && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
}

/* ------------------------------ Segmented ------------------------------- */

interface OpcionSegmento<T extends string> {
  value: T;
  label: React.ReactNode;
}

export function Segmentado<T extends string>({
  value,
  onChange,
  opciones,
  className = "",
}: {
  value: T;
  onChange: (value: T) => void;
  opciones: OpcionSegmento<T>[];
  className?: string;
}) {
  return (
    <div
      className={`inline-flex p-1 gap-1 bg-zinc-100 dark:bg-zinc-800/80 rounded-2xl border border-zinc-200 dark:border-zinc-700 ${className}`}
    >
      {opciones.map((op) => (
        <button
          key={op.value}
          type="button"
          onClick={() => onChange(op.value)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            value === op.value
              ? "bg-white dark:bg-zinc-700 text-rose-500 shadow-sm"
              : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          }`}
        >
          {op.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------- Progreso ------------------------------- */

export function BarraProgreso({
  valor,
  className = "",
  color = "emerald",
}: {
  valor: number;
  className?: string;
  color?: "emerald" | "rose" | "amber" | "cyan";
}) {
  const pct = Math.max(0, Math.min(100, valor));
  const colores: Record<string, string> = {
    emerald: "bg-emerald-500",
    rose: "bg-rose-500",
    amber: "bg-amber-500",
    cyan: "bg-cyan-500",
  };
  return (
    <div
      className={`h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-700/60 overflow-hidden ${className}`}
    >
      <div
        className={`h-full rounded-full ${colores[color]} transition-all duration-500`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* --------------------------------- KPI ---------------------------------- */

export function TarjetaKPI({
  titulo,
  valor,
  detalle,
  icono,
  acento = "zinc",
}: {
  titulo: string;
  valor: React.ReactNode;
  detalle?: React.ReactNode;
  icono?: React.ReactNode;
  acento?: "zinc" | "emerald" | "amber" | "cyan" | "rose" | "indigo";
}) {
  const estilos: Record<string, string> = {
    zinc: "bg-zinc-50 dark:bg-zinc-800/40 border-zinc-100 dark:border-zinc-800",
    emerald:
      "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40",
    amber:
      "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40",
    cyan: "bg-cyan-50 dark:bg-cyan-950/20 border-cyan-200 dark:border-cyan-900/40",
    rose: "bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40",
    indigo:
      "bg-indigo-50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/40",
  };
  const textos: Record<string, string> = {
    zinc: "text-zinc-500 dark:text-zinc-400",
    emerald: "text-emerald-700 dark:text-emerald-400",
    amber: "text-amber-700 dark:text-amber-400",
    cyan: "text-cyan-700 dark:text-cyan-400",
    rose: "text-rose-700 dark:text-rose-400",
    indigo: "text-indigo-700 dark:text-indigo-400",
  };

  return (
    <div className={`border rounded-2xl p-4 ${estilos[acento]}`}>
      <div
        className={`flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide mb-1 ${textos[acento]}`}
      >
        {icono}
        <span>{titulo}</span>
      </div>
      <div className="text-2xl font-black text-zinc-900 dark:text-zinc-100 leading-tight">
        {valor}
      </div>
      {detalle && (
        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
          {detalle}
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Vacío --------------------------------- */

export function EstadoVacio({
  children,
  icono,
}: {
  children: React.ReactNode;
  icono?: React.ReactNode;
}) {
  return (
    <div className="p-8 text-center bg-zinc-50 dark:bg-zinc-800/20 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 text-zinc-400 text-sm flex flex-col items-center gap-2">
      {icono}
      {children}
    </div>
  );
}

/* --------------------------- Confirmación ------------------------------- */

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Si se indica, el usuario debe escribir exactamente esta palabra. */
  palabraConfirmacion?: string;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = true,
  palabraConfirmacion,
}: ConfirmDialogProps) {
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const id = setTimeout(() => {
      setTexto("");
      setError(null);
      setCargando(false);
    }, 0);
    return () => clearTimeout(id);
  }, [open]);

  const habilitado =
    !cargando &&
    (!palabraConfirmacion ||
      texto.trim().toUpperCase() === palabraConfirmacion.toUpperCase());

  async function handleConfirm() {
    if (!habilitado) return;
    setCargando(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo completar la operación."
      );
      setCargando(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      icon={
        <span
          className={`p-2.5 rounded-2xl ${
            danger
              ? "bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
              : "bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </span>
      }
      size="md"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Boton variante="secondary" onClick={onClose} disabled={cargando}>
            {cancelLabel}
          </Boton>
          <Boton
            variante={danger ? "danger" : "primary"}
            onClick={handleConfirm}
            disabled={!habilitado}
            cargando={cargando}
          >
            {confirmLabel}
          </Boton>
        </div>
      }
    >
      <div className="space-y-4 text-sm text-zinc-600 dark:text-zinc-300">
        <div>{description}</div>

        {palabraConfirmacion && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-500 mb-1.5">
              Escribí <span className="text-rose-500">{palabraConfirmacion}</span>{" "}
              para confirmar
            </label>
            <input
              type="text"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={palabraConfirmacion}
              autoFocus
              className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        )}

        {error && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}

/* -------------------------------- Toasts -------------------------------- */

export type ToastTipo = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: number;
  mensaje: string;
  tipo: ToastTipo;
}

const TOAST_ESTILOS: Record<ToastTipo, string> = {
  success:
    "bg-emerald-600 text-white border-emerald-500 shadow-emerald-600/30",
  error: "bg-rose-600 text-white border-rose-500 shadow-rose-600/30",
  info: "bg-zinc-900 text-white border-zinc-700 shadow-zinc-900/30",
  warning:
    "bg-amber-500 text-white border-amber-400 shadow-amber-500/30",
};

function IconoToast({ tipo }: { tipo: ToastTipo }) {
  if (tipo === "success") return <CheckCircle2 className="w-5 h-5 shrink-0" />;
  if (tipo === "error") return <XCircle className="w-5 h-5 shrink-0" />;
  if (tipo === "warning") return <AlertTriangle className="w-5 h-5 shrink-0" />;
  return <Info className="w-5 h-5 shrink-0" />;
}

export function Toasts({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed z-[60] bottom-4 left-1/2 -translate-x-1/2 w-[min(92vw,420px)] space-y-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl ${TOAST_ESTILOS[t.tipo]}`}
        >
          <IconoToast tipo={t.tipo} />
          <span className="leading-snug">{t.mensaje}</span>
        </div>
      ))}
    </div>
  );
}
