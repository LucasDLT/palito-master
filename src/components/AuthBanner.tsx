"use client";

import React, { useState } from "react";
import { BadgeCheck, CloudOff, LogIn, MailCheck, RefreshCw, ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useAppStore } from "@/lib/app-store";

interface AuthBannerProps {
  onLogin: () => void;
}

export function AuthBanner({ onLogin }: AuthBannerProps) {
  const { user, isVerified, configured, resendVerification, refreshVerification } =
    useAuth();
  const { mode, sessionDirty } = useAppStore();
  const [ocupado, setOcupado] = useState<null | "reenviar" | "verificar">(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function reenviar() {
    setOcupado("reenviar");
    setMensaje(null);
    try {
      await resendVerification();
      setMensaje("Email reenviado. Revisá tu bandeja (y el spam).");
    } catch {
      setMensaje("No se pudo reenviar. Esperá un momento y probá de nuevo.");
    } finally {
      setOcupado(null);
    }
  }

  async function verificar() {
    setOcupado("verificar");
    setMensaje(null);
    try {
      const ok = await refreshVerification();
      setMensaje(
        ok
          ? "¡Listo! Tu correo quedó verificado y tu cuenta ya se sincroniza con la nube."
          : "Todavía no figura como verificado. Abrí el enlace del correo (también revisá spam) y después volvés a tocar este botón."
      );
    } catch {
      setMensaje("No se pudo comprobar la verificación. Revisá tu conexión e intentá de nuevo.");
    } finally {
      setOcupado(null);
    }
  }

  if (!configured) {
    return (
      <div className="rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/20 p-3.5 sm:p-4 flex items-start gap-3 text-xs sm:text-sm">
        <CloudOff className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-amber-800 dark:text-amber-300 leading-snug">
          <strong className="font-bold">Modo demo sin nube.</strong> No hay
          credenciales de Firebase, así que la app funciona con datos de ejemplo
          en memoria. Para login y guardado real, completá{" "}
          <code className="font-mono bg-amber-100 dark:bg-amber-900/40 px-1 py-0.5 rounded">
            .env.local
          </code>
          .
        </div>
      </div>
    );
  }

  if (user && !isVerified) {
    return (
      <div className="rounded-2xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/20 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 text-xs sm:text-sm">
        <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
        <div className="flex-1 text-amber-800 dark:text-amber-300 leading-snug">
          <strong className="font-bold">Verificá tu email para sincronizar con la nube.</strong>{" "}
          Te enviamos un enlace a <span className="font-semibold">{user.email}</span>. Mientras tanto podés usar la app, pero los cambios son temporales hasta que verifiques.
          <span className="block mt-1">Cuando hagas clic en el enlace del correo, volvé acá y tocá <b>“Ya verifiqué”</b> para confirmar la sincronización.</span>
          {mensaje && <span className="block mt-1 font-semibold">{mensaje}</span>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={reenviar}
            disabled={ocupado !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-white/70 dark:bg-amber-950/30 px-2.5 py-2 text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:bg-white disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${ocupado === "reenviar" ? "animate-spin" : ""}`}
            />
            Reenviar
          </button>
          <button
            onClick={verificar}
            disabled={ocupado !== null}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 px-2.5 py-2 text-[11px] font-bold text-white disabled:opacity-50"
          >
            <MailCheck className="w-3.5 h-3.5" />
            Ya verifiqué
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div
        className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 text-xs sm:text-sm ${
          sessionDirty
            ? "border-rose-200 dark:border-rose-900/40 bg-rose-50 dark:bg-rose-950/20"
            : "border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60"
        }`}
      >
        <ShieldAlert
          className={`w-5 h-5 shrink-0 ${
            sessionDirty ? "text-rose-500" : "text-zinc-400"
          }`}
        />
        <div className="flex-1 text-zinc-700 dark:text-zinc-300 leading-snug">
          {sessionDirty ? (
            <>
              <strong className="font-bold">Tenés cambios sin guardar.</strong> En
              modo invitado todo vive en memoria y se pierde al recargar. Iniciá
              sesión para conservarlos en tu cuenta.
            </>
          ) : (
            <>
              <strong className="font-bold">Estás en modo invitado.</strong> Podés
              ver y modificar los datos de ejemplo; al iniciar sesión te
              preguntamos si querés importar esta sesión.
            </>
          )}
        </div>
        <button
          onClick={onLogin}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-md shadow-rose-500/20 shrink-0"
        >
          <LogIn className="w-4 h-4" />
          {sessionDirty ? "Guardar mis cambios" : "Iniciar sesión"}
        </button>
      </div>
    );
  }

  if (mode === "cloud" && isVerified) {
    return (
      <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 px-1">
        <BadgeCheck className="w-4 h-4" />
        Datos sincronizados en la nube de tu cuenta
      </div>
    );
  }

  return null;
}
