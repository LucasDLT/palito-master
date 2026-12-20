"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react";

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
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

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

  if (!open || !montado) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !bloqueante) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`m-auto w-full ${TAMANOS[size]} max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-app-surface border border-app-border shadow-2xl`}
      >
        {(title || icon) && (
          <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-app-border sticky top-0 bg-app-surface/95 backdrop-blur z-10">
            <div className="flex items-center gap-3 min-w-0">
              {icon && <div className="shrink-0">{icon}</div>}
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-app-text leading-tight">
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-xs text-app-muted mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {!bloqueante && (
              <button
                onClick={onClose}
                aria-label="Cerrar"
                className="p-2 -mr-1 text-app-muted hover:text-app-text rounded-full hover:bg-app-surface-2 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}

        <div className="px-5 sm:px-6 py-5">{children}</div>

        {footer && (
          <div className="px-5 sm:px-6 py-4 border-t border-app-border bg-app-surface-2/70 sticky bottom-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

/* ----------------------------- Botones base ----------------------------- */

type Variante = "primary" | "secondary" | "ghost" | "danger" | "success";

const VARIANTES: Record<Variante, string> = {
  primary:
    "bg-brand hover:bg-brand-hover text-brand-contrast shadow-md shadow-brand/25",
  secondary:
    "bg-app-surface text-app-text border border-app-border hover:bg-app-surface-2",
  ghost:
    "bg-transparent text-app-muted hover:text-app-text hover:bg-app-surface-2",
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

/* ----------------------------- Botón volver ------------------------------ */

export function BotonVolver({
  label = "Volver",
  href,
  onClick,
  className = "",
}: {
  label?: React.ReactNode;
  /** Si se indica, navega a esta ruta en lugar de volver al historial. */
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (onClick) onClick();
        else if (href) router.push(href);
        else router.back();
      }}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-app-muted hover:text-app-text hover:bg-app-surface-2 transition ${className}`}
    >
      <ArrowLeft className="w-4 h-4 shrink-0" />
      <span>{label}</span>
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
      className={`inline-flex p-1 gap-1 bg-app-surface-2 rounded-2xl border border-app-border ${className}`}
    >
      {opciones.map((op) => (
        <button
          key={op.value}
          type="button"
          onClick={() => onChange(op.value)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
            value === op.value
              ? "bg-app-surface text-brand shadow-sm"
              : "text-app-muted hover:text-app-text"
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
    rose: "bg-brand",
    amber: "bg-amber-500",
    cyan: "bg-cyan-500",
  };
  return (
    <div
      className={`h-2 w-full rounded-full bg-app-surface-2 overflow-hidden ${className}`}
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
    zinc: "bg-app-surface-2/40 border-app-border",
    emerald:
      "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40",
    amber:
      "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40",
    cyan: "bg-cyan-50 dark:bg-cyan-950/20 border-cyan-200 dark:border-cyan-900/40",
    rose: "bg-brand-soft border-brand/30",
    indigo:
      "bg-indigo-50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/40",
  };
  const textos: Record<string, string> = {
    zinc: "text-app-muted",
    emerald: "text-emerald-700 dark:text-emerald-400",
    amber: "text-amber-700 dark:text-amber-400",
    cyan: "text-cyan-700 dark:text-cyan-400",
    rose: "text-brand-ink",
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
      <div className="text-2xl font-black text-app-text leading-tight">
        {valor}
      </div>
      {detalle && (
        <div className="text-[11px] text-app-muted mt-0.5">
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
    <div className="p-8 text-center bg-app-surface-2/20 rounded-2xl border border-dashed border-app-border text-app-muted text-sm flex flex-col items-center gap-2">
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
      <div className="space-y-4 text-sm text-app-text">
        <div>{description}</div>

        {palabraConfirmacion && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-app-muted mb-1.5">
              Escribí <span className="text-brand">{palabraConfirmacion}</span>{" "}
              para confirmar
            </label>
            <input
              type="text"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={palabraConfirmacion}
              autoFocus
              className="w-full px-3 py-2 rounded-xl border border-app-border bg-app-surface font-mono text-sm focus:outline-none focus:ring-2 focus:ring-brand"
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
    <div className="fixed z-[120] bottom-4 left-1/2 -translate-x-1/2 w-[min(92vw,420px)] space-y-2 pointer-events-none">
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
