"use client";

import React, { useEffect, useState } from "react";
import {
  Globe,
  KeyRound,
  LogIn,
  Mail,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { mensajeAmigable, useAuth } from "@/lib/auth";
import { Modal, Boton } from "./ui";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** Mensaje contextual: p. ej. "Iniciá sesión para guardar tus cambios". */
  motivo?: string | null;
  /** Se dispara después de un login exitoso (email o Google). */
  onLoginExitoso?: () => void;
}

type Modo = "login" | "registro" | "reset";

export function AuthModal({ open, onClose, motivo, onLoginExitoso }: AuthModalProps) {
  const { signInGoogle, signInEmail, signUpEmail, resetPassword, configured } =
    useAuth();

  const [modo, setModo] = useState<Modo>("login");
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [registroExitoso, setRegistroExitoso] = useState(false);

  useEffect(() => {
    if (!open) {
      setRegistroExitoso(false);
      setAviso(null);
      setError(null);
    }
  }, [open]);

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setError(null);
    setAviso(null);
    setRegistroExitoso(false);
  }

  async function ejecutar(accion: () => Promise<void>, mensajeExito?: string, alExito?: () => void) {
    setCargando(true);
    setError(null);
    setAviso(null);
    try {
      await accion();
      alExito?.();
      if (mensajeExito) {
        setAviso(mensajeExito);
      } else {
        onClose();
      }
    } catch (err) {
      setError(mensajeAmigable(err));
    } finally {
      setCargando(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (modo === "login") {
      await ejecutar(
        () => signInEmail(email.trim(), password),
        undefined,
        () => onLoginExitoso?.()
      );
    } else if (modo === "registro") {
      await ejecutar(
        () => signUpEmail(nombre.trim(), email.trim(), password),
        "Cuenta creada. Revisá tu correo (también spam) y verificá tu email. Ya te dejamos en el inicio de sesión.",
        () => {
          setRegistroExitoso(true);
          setNombre("");
          setPassword("");
          setModo("login");
        }
      );
    } else {
      await ejecutar(
        () => resetPassword(email.trim()),
        "Te enviamos un email con instrucciones para restablecer la contraseña."
      );
    }
  }

  const titulo =
    modo === "login" ? "Iniciar sesión" : modo === "registro" ? "Crear cuenta" : "Recuperar contraseña";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={titulo}
      subtitle={motivo ?? "Guardá tus datos en la nube y accedé desde cualquier dispositivo."}
      icon={
        <span className="p-2.5 rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-500">
          {modo === "registro" ? <UserPlus className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
        </span>
      }
      size="md"
    >
      {!configured && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Firebase no está configurado. Completá las variables{" "}
            <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code> en{" "}
            <code className="font-mono">.env.local</code> para habilitar el login.
            Mientras tanto podés seguir usando la app en modo invitado.
          </span>
        </div>
      )}

      {modo !== "reset" && (
        <>
          <button
            type="button"
            onClick={() =>
              ejecutar(() => signInGoogle(), undefined, () => onLoginExitoso?.())
            }
            disabled={cargando || !configured}
            className="w-full flex items-center justify-center gap-2.5 rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-3 text-sm font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Globe className="w-5 h-5 text-rose-500" />
            Continuar con Google
          </button>

          <div className="flex items-center gap-3 my-4">
            <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              o con email
            </span>
            <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        {modo === "registro" && (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-500 mb-1">
              Nombre
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Tu nombre"
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold uppercase tracking-wide text-zinc-500 mb-1">
            Email
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              required
              autoComplete="email"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        {modo !== "reset" && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-500">
                Contraseña
              </label>
              {modo === "login" && (
                <button
                  type="button"
                  onClick={() => cambiarModo("reset")}
                  className="text-[11px] font-bold text-rose-500 hover:text-rose-600"
                >
                  ¿La olvidaste?
                </button>
              )}
            </div>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                required
                minLength={6}
                autoComplete={modo === "login" ? "current-password" : "new-password"}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
        {aviso && (
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl px-3 py-2">
            {aviso}
          </div>
        )}

        <Boton
          type="submit"
          className="w-full"
          cargando={cargando}
          disabled={!configured}
        >
          {modo === "login"
            ? "Ingresar"
            : modo === "registro"
            ? "Crear cuenta"
            : "Enviar email de recuperación"}
        </Boton>
      </form>

      {modo === "reset" ? (
        <button
          type="button"
          onClick={() => cambiarModo("login")}
          className="mt-3 w-full text-center text-xs font-bold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
        >
          Volver a iniciar sesión
        </button>
      ) : !registroExitoso ? (
        <div className="mt-4 text-center text-xs text-zinc-500">
          {modo === "login" ? "¿No tenés cuenta?" : "¿Ya tenés cuenta?"}{" "}
          <button
            type="button"
            onClick={() => cambiarModo(modo === "login" ? "registro" : "login")}
            className="font-bold text-rose-500 hover:text-rose-600"
          >
            {modo === "login" ? "Crear una" : "Iniciar sesión"}
          </button>
        </div>
      ) : null}

      <p className="mt-4 text-[11px] leading-relaxed text-zinc-400 text-center">
        Los usuarios de Google no necesitan verificación. Las cuentas con email
        deben verificar su correo para guardar datos en la nube.
      </p>
      {modo === "registro" && (
        <div className="mt-3 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl px-3 py-2">
          <b>Importante:</b> al crear la cuenta te enviamos un correo de verificación. Tenés que abrir ese enlace y luego tocar “Ya verifiqué” para que tus datos queden sincronizados en la nube.
        </div>
      )}
    </Modal>
  );
}
