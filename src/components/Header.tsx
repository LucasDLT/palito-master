"use client";

import React, { useState } from "react";
import {
  BadgeCheck,
  Building2,
  IceCream2,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Plus,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useSucursales } from "@/lib/sucursales-store";
import { useAppStore } from "@/lib/app-store";
import { useRouter } from "next/navigation";
import { iniciales } from "@/lib/format";
import { ClimaWidget } from "./ClimaWidget";
import { ContactoDev } from "./ContactoDev";
import { Crown, Shield } from "lucide-react";

interface HeaderProps {
  onCreate: () => void;
  onLogin: () => void;
}

export function Header({ onCreate, onLogin }: HeaderProps) {
  const {
    user,
    isVerified,
    rol,
    logout,
    resendVerification,
    refreshVerification,
  } = useAuth();
  const { miSucursal } = useSucursales();
  const { mode } = useAppStore();
  const router = useRouter();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [ocupado, setOcupado] = useState<null | "reenviar" | "verificar">(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function reenviar() {
    setOcupado("reenviar");
    setMensaje(null);
    try {
      await resendVerification();
      setMensaje("Te enviamos un nuevo email de verificación.");
    } catch {
      setMensaje("No se pudo enviar el email. Intentá de nuevo en un rato.");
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
          ? "¡Email verificado! Ya podés guardar en la nube."
          : "Todavía no figura como verificado. Revisá tu correo."
      );
    } catch {
      setMensaje("No se pudo comprobar la verificación. Probá de nuevo.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <header className="sticky top-0 z-40 bg-app-surface/85 backdrop-blur-md border-b border-app-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-brand to-accent flex items-center justify-center text-white shadow-lg shadow-brand/25 shrink-0">
            <IceCream2 className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-base sm:text-lg font-black tracking-tight text-app-text truncate">
                PalitoMaster
              </h1>
              {mode === "cloud" ? (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                  <BadgeCheck className="w-3.5 h-3.5" /> Nube
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                  <ShieldAlert className="w-3.5 h-3.5" /> Demo
                </span>
              )}
            </div>
            <p className="text-[10px] sm:text-[11px] text-app-muted font-medium truncate">
              Control de helados & partidas
            </p>
            {rol === "sucursal" && miSucursal && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 mt-0.5 text-[10px] font-bold text-brand-ink max-w-full truncate">
                <Building2 className="w-3 h-3 shrink-0" />
                Sucursal: {miSucursal.nombre}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden md:block">
            <ClimaWidget />
          </div>

          {rol === "superadmin" && (
            <button
              onClick={() => void router.push("/superadmin")}
              className="flex items-center gap-1.5 rounded-2xl border border-brand/30 bg-brand-soft px-2.5 sm:px-3 py-2.5 text-xs font-bold text-brand-ink hover:bg-brand-soft/80 transition"
              title="Panel de superadministrador"
            >
              <Shield className="w-4 h-4" />
              <span className="hidden lg:inline">Superadmin</span>
            </button>
          )}

          <ContactoDev />

          <button
            onClick={onCreate}
            className="bg-brand hover:bg-brand-hover text-brand-contrast font-bold text-xs sm:text-sm px-3 sm:px-4 py-2.5 rounded-2xl shadow-md shadow-brand/20 transition flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Nuevo helado</span>
            <span className="sm:hidden">Nuevo</span>
          </button>

          {user ? (
            <div className="relative">
              <button
                onClick={() => {
                  setMenuAbierto((v) => !v);
                  setMensaje(null);
                }}
                className="flex items-center gap-2 rounded-2xl border border-app-border bg-app-surface p-1.5 sm:pl-1.5 sm:pr-3 hover:bg-app-surface-2 transition"
                aria-label="Menú de usuario"
              >
                {user.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? "Usuario"}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-brand-soft text-brand-ink text-xs font-black flex items-center justify-center">
                    {iniciales(user.displayName ?? "", user.email)}
                  </span>
                )}
                <span className="hidden lg:block max-w-[120px] truncate text-xs font-bold text-app-text">
                  {user.displayName ?? user.email}
                </span>
                <Menu className="hidden lg:block w-4 h-4 text-app-muted" />
                {!isVerified && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 -ml-1" />
                )}
              </button>

              {menuAbierto && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setMenuAbierto(false)}
                  />
                  <div className="absolute right-0 mt-2 w-72 z-50 rounded-2xl border border-app-border bg-app-surface shadow-2xl p-3 space-y-2">
                    <div className="flex items-center gap-2.5 px-1 pb-2 border-b border-app-border">
                      <span className="w-9 h-9 rounded-full bg-brand-soft text-brand-ink text-xs font-black flex items-center justify-center shrink-0">
                        {user.photoURL ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={user.photoURL}
                            alt=""
                            className="w-9 h-9 rounded-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          iniciales(user.displayName ?? "", user.email)
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-app-text truncate">
                          {user.displayName ?? "Usuario"}
                        </div>
                        <div className="text-[11px] text-app-muted truncate flex items-center gap-1">
                          <Mail className="w-3 h-3" /> {user.email}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11px] font-semibold ${
                        isVerified
                          ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {isVerified ? (
                        <>
                          <BadgeCheck className="w-4 h-4" /> Cuenta verificada
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-4 h-4" /> Email sin verificar
                        </>
                      )}
                    </div>

                    {!isVerified && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={reenviar}
                          disabled={ocupado !== null}
                          className="flex items-center justify-center gap-1 rounded-xl border border-app-border px-2 py-2 text-[11px] font-bold text-app-text hover:bg-app-surface-2 disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              ocupado === "reenviar" ? "animate-spin" : ""
                            }`}
                          />
                          Reenviar
                        </button>
                        <button
                          onClick={verificar}
                          disabled={ocupado !== null}
                          className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 px-2 py-2 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <BadgeCheck className="w-3.5 h-3.5" />
                          Ya verifiqué
                        </button>
                      </div>
                    )}

                    {mensaje && (
                      <div className="text-[11px] font-medium text-app-muted px-1">
                        {mensaje}
                      </div>
                    )}

                    <button
                      onClick={() => {
                        setMenuAbierto(false);
                        void router.push(
                          rol === "superadmin" ? "/superadmin" : "/suscripciones"
                        );
                      }}
                      className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-app-text hover:bg-app-surface-2 transition"
                    >
                      {rol === "superadmin" ? (
                        <>
                          <Shield className="w-4 h-4" /> Panel superadmin
                        </>
                      ) : (
                        <>
                          <Crown className="w-4 h-4" /> Suscripciones Premium
                        </>
                      )}
                    </button>
                    <button
                      onClick={async () => {
                        setMenuAbierto(false);
                        await logout();
                      }}
                      className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-brand-ink hover:bg-brand-soft transition"
                    >
                      <LogOut className="w-4 h-4" /> Cerrar sesión
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={onLogin}
              className="flex items-center gap-1.5 rounded-2xl border border-app-border bg-app-surface px-2.5 sm:px-3 py-2.5 text-xs font-bold text-app-text hover:bg-app-surface-2 transition"
            >
              <LogIn className="w-4 h-4" />
              <span className="hidden sm:inline">Ingresar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
