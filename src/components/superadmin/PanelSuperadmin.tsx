"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock3,
  Eye,
  Loader2,
  Mail,
  RefreshCw,
  ShoppingBag,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { fechaHora } from "@/lib/format";
import {
  Boton,
  BotonVolver,
  EstadoVacio,
  TarjetaKPI,
  Toasts,
  type ToastItem,
  type ToastTipo,
} from "@/components/ui";

interface Conteo {
  helados: number;
  partidas: number;
  ventas: number;
  eventos: number;
  periodos: number;
}

interface SucursalAdmin {
  id: string;
  nombre: string;
  direccion?: string | null;
  ciudad?: string | null;
  activo: boolean;
  estadoInvitacion?: string | null;
  emailInvitado?: string | null;
  slotTipo?: "incluido" | "extra" | null;
  ownerEmail: string | null;
  cuentaEmail: string | null;
  plan: string | null;
  suscripcionEstado: string;
  premiumGratis: boolean;
  accesoHabilitado?: boolean | null;
  extras: number;
  conteo: Conteo;
}

interface Notificacion {
  id: string;
  titulo: string;
  detalle: string;
  fecha: string;
  tipo: string;
  leido: boolean;
}

interface GrupoNotificacion {
  sucursalId: string | null;
  sucursalNombre: string;
  items: Notificacion[];
  noLeidas: number;
}

interface DatosAdmin {
  sucursales: SucursalAdmin[];
  totales: {
    sucursales: number;
    activas: number;
    invitacionesPendientes: number;
    extras: number;
  };
  actualizadoEn: string;
}

interface DatosNotificaciones {
  grupos: GrupoNotificacion[];
  totalNoLeidas: number;
}

export function PanelSuperadmin() {
  const { user, loading: cargandoAuth, rol } = useAuth();
  const [datos, setDatos] = useState<DatosAdmin | null>(null);
  const [notificaciones, setNotificaciones] = useState<DatosNotificaciones | null>(
    null
  );
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seleccionadas, setSeleccionadas] = useState<Set<string>>(new Set());
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  function pushToast(mensaje: string, tipo: ToastTipo = "success") {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }

  const cargar = useCallback(async () => {
    if (!user) return;
    setCargando(true);
    setError(null);
    try {
      const token = await user.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [respDatos, respNotis] = await Promise.all([
        fetch("/api/superadmin/datos", { headers }),
        fetch("/api/superadmin/notificaciones", { headers }),
      ]);
      const jsonDatos = await respDatos.json();
      const jsonNotis = await respNotis.json();
      if (!respDatos.ok || !respNotis.ok) {
        throw new Error(jsonDatos.error || jsonNotis.error || "Sin acceso.");
      }
      setDatos(jsonDatos as DatosAdmin);
      setNotificaciones(jsonNotis as DatosNotificaciones);
      setSeleccionadas(
        new Set((jsonDatos as DatosAdmin).sucursales.map((s) => s.id))
      );
    } catch (err: any) {
      setError(err?.message ?? "No se pudo cargar el panel.");
    } finally {
      setCargando(false);
    }
  }, [user]);

  useEffect(() => {
    if (cargandoAuth) return;
    if (rol !== "superadmin") {
      setCargando(false);
      return;
    }
    void cargar();
  }, [cargandoAuth, rol, cargar]);

  async function abrirGrupo(grupo: GrupoNotificacion) {
    const clave = grupo.sucursalId ?? "sin-sucursal";
    setAbiertas((prev) => {
      const copia = new Set(prev);
      if (copia.has(clave)) copia.delete(clave);
      else copia.add(clave);
      return copia;
    });
    if (grupo.noLeidas > 0 && user) {
      try {
        const token = await user.getIdToken();
        const resp = await fetch("/api/superadmin/notificaciones", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ids: grupo.items.map((n) => n.id) }),
        });
        if (!resp.ok) throw new Error("No se pudo marcar como leído.");
        const respuesta = await fetch("/api/superadmin/notificaciones", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (respuesta.ok) {
          setNotificaciones((await respuesta.json()) as DatosNotificaciones);
        }
      } catch (err: any) {
        pushToast(err?.message ?? "No se pudo actualizar la lectura.", "error");
      }
    }
  }

  function alternar(id: string) {
    setSeleccionadas((prev) => {
      const copia = new Set(prev);
      if (copia.has(id)) copia.delete(id);
      else copia.add(id);
      return copia;
    });
  }

  if (cargandoAuth) {
    return (
      <div className="flex items-center gap-2 text-sm text-app-muted py-12">
        <Loader2 className="w-4 h-4 animate-spin" /> Verificando acceso…
      </div>
    );
  }

  if (rol !== "superadmin") {
    return (
      <div className="space-y-4">
        <BotonVolver label="Volver al inicio" href="/" />
        <div className="rounded-2xl border border-app-border bg-app-surface p-8 text-center">
          <ShieldCheck className="w-10 h-10 mx-auto mb-3 text-app-muted" />
          <h2 className="text-lg font-bold">Acceso restringido</h2>
          <p className="text-sm text-app-muted mt-1">
            Este panel es solo para cuentas con el claim de superadministrador.
          </p>
        </div>
      </div>
    );
  }

  const visibles = (datos?.sucursales ?? []).filter((s) =>
    seleccionadas.has(s.id)
  );

  return (
    <section className="space-y-6">
      <BotonVolver label="Volver al inicio" href="/" />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-brand-ink" />
            <h1 className="text-2xl font-bold tracking-tight">
              Panel de superadministrador
            </h1>
          </div>
          <p className="text-sm text-app-muted mt-1">
            Vista global de sucursales y actividad. <b>Solo lectura</b>: no podés
            editar, responder ni intervenir.
          </p>
        </div>
        <Boton onClick={() => void cargar()} variante="secondary" cargando={cargando}>
          <RefreshCw className="w-4 h-4" /> Actualizar
        </Boton>
      </div>

      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {cargando && !datos && (
        <div className="flex items-center gap-2 text-sm text-app-muted py-10">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando datos…
        </div>
      )}

      {datos && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <TarjetaKPI
              titulo="Sucursales"
              valor={datos.totales.sucursales}
              icono={<Store className="w-3.5 h-3.5" />}
              acento="zinc"
            />
            <TarjetaKPI
              titulo="Activas"
              valor={datos.totales.activas}
              icono={<CheckCircle2 className="w-3.5 h-3.5" />}
              acento="emerald"
            />
            <TarjetaKPI
              titulo="Invitaciones"
              valor={datos.totales.invitacionesPendientes}
              icono={<Mail className="w-3.5 h-3.5" />}
              acento="amber"
            />
            <TarjetaKPI
              titulo="Extras"
              valor={datos.totales.extras}
              icono={<Building2 className="w-3.5 h-3.5" />}
              acento="indigo"
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="rounded-2xl border border-app-border bg-app-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-bold">Sucursales</h2>
                    <p className="text-xs text-app-muted">
                      Elegí cuáles querés ver. Por defecto se muestran todas.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-app-text">
                    <input
                      type="checkbox"
                      checked={
                        seleccionadas.size === datos.sucursales.length &&
                        datos.sucursales.length > 0
                      }
                      onChange={(e) =>
                        setSeleccionadas(
                          e.target.checked
                            ? new Set(datos.sucursales.map((s) => s.id))
                            : new Set()
                        )
                      }
                    />
                    Seleccionar todas
                  </label>
                </div>

                {datos.sucursales.length === 0 ? (
                  <EstadoVacio icono={<Store className="w-6 h-6" />}>
                    No hay sucursales registradas.
                  </EstadoVacio>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {datos.sucursales.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-start gap-2 rounded-xl border border-app-border bg-app-surface-2/50 px-3 py-2 cursor-pointer hover:bg-app-surface-2 transition"
                      >
                        <input
                          type="checkbox"
                          checked={seleccionadas.has(s.id)}
                          onChange={() => alternar(s.id)}
                          className="mt-0.5"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-app-text truncate">
                            {s.nombre}
                          </span>
                          <span className="block text-[11px] text-app-muted truncate">
                            {s.ownerEmail ?? "Sin email de madre"}
                            {s.slotTipo === "extra" ? " · Extra" : ""}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-app-border bg-app-surface p-5 overflow-x-auto">
                <h2 className="text-lg font-bold mb-4">
                  Datos de sucursales seleccionadas
                </h2>
                {visibles.length === 0 ? (
                  <EstadoVacio icono={<Eye className="w-6 h-6" />}>
                    Seleccioná al menos una sucursal.
                  </EstadoVacio>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-app-muted uppercase tracking-wide">
                        <th className="py-2 pr-3">Sucursal</th>
                        <th className="py-2 pr-3">Cuentas</th>
                        <th className="py-2 pr-3">Plan / acceso</th>
                        <th className="py-2 pr-3">Datos</th>
                        <th className="py-2 pr-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibles.map((s) => (
                        <tr key={s.id} className="border-t border-app-border align-top">
                          <td className="py-3 pr-3">
                            <p className="font-bold text-app-text">{s.nombre}</p>
                            <p className="text-app-muted">
                              {[s.ciudad, s.direccion].filter(Boolean).join(" · ") || "—"}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="text-app-text">{s.ownerEmail ?? "—"}</p>
                            <p className="text-app-muted">
                              {s.cuentaEmail ?? "Sin cuenta hija"}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-app-text">
                              {s.plan
                                ? s.plan.charAt(0).toUpperCase() + s.plan.slice(1)
                                : "Sin plan"}
                              {s.premiumGratis ? " (gratis)" : ""}
                            </p>
                            <p className="text-app-muted">
                              {s.suscripcionEstado}
                              {s.accesoHabilitado === false
                                ? " · hija en lectura"
                                : ""}
                            </p>
                          </td>
                          <td className="py-3 pr-3 text-app-muted">
                            {s.conteo.helados} helados · {s.conteo.ventas} ventas
                            <br />
                            {s.conteo.partidas} partidas · {s.conteo.periodos} períodos
                          </td>
                          <td className="py-3 pr-3">
                            <span
                              className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                                s.activo
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                  : "bg-app-surface-2 text-app-muted"
                              }`}
                            >
                              {s.activo ? "Activa" : "Inactiva"}
                            </span>
                            <p className="mt-1 text-app-muted">
                              {s.estadoInvitacion ?? "—"}
                            </p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <aside className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-bold text-emerald-900 dark:text-emerald-100">
                    Notificaciones
                  </h2>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                    Vista de superadmin · no se puede responder ni resolver
                  </p>
                </div>
                {notificaciones && notificaciones.totalNoLeidas > 0 && (
                  <span className="rounded-full bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white">
                    {notificaciones.totalNoLeidas}
                  </span>
                )}
              </div>

              {!notificaciones || notificaciones.grupos.length === 0 ? (
                <EstadoVacio icono={<CheckCircle2 className="w-6 h-6" />}>
                  No hay notificaciones por ahora.
                </EstadoVacio>
              ) : (
                <div className="space-y-3">
                  {notificaciones.grupos.map((grupo) => {
                    const clave = grupo.sucursalId ?? "sin-sucursal";
                    const abierta = abiertas.has(clave);
                    return (
                      <div
                        key={clave}
                        className="overflow-hidden rounded-2xl bg-white/90 border border-emerald-200 shadow-sm dark:bg-black/20 dark:border-emerald-900/50"
                      >
                        <button
                          onClick={() => void abrirGrupo(grupo)}
                          className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition"
                        >
                          <span className="w-9 h-9 shrink-0 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-black">
                            {grupo.sucursalNombre.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-emerald-900 dark:text-emerald-100 truncate">
                                {grupo.sucursalNombre}
                              </span>
                              {grupo.noLeidas > 0 && (
                                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                                  {grupo.noLeidas}
                                </span>
                              )}
                            </span>
                            <span className="block text-[11px] text-emerald-700 dark:text-emerald-300 truncate">
                              {grupo.items[0]?.titulo ?? "Sin actividad"}
                            </span>
                          </span>
                          <Clock3 className="w-4 h-4 text-emerald-500 shrink-0" />
                        </button>

                        {abierta && (
                          <div className="space-y-2 border-t border-emerald-100 bg-emerald-50/50 px-3 py-3 dark:border-emerald-900/40 dark:bg-black/10">
                            {grupo.items.map((n) => (
                              <div
                                key={n.id}
                                className="rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm dark:bg-emerald-950/40"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-bold text-emerald-900 dark:text-emerald-100">
                                    {n.titulo}
                                  </p>
                                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 shrink-0">
                                    {fechaHora(n.fecha)}
                                  </span>
                                </div>
                                <p className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                                  {n.detalle}
                                </p>
                              </div>
                            ))}
                            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 pt-1">
                              Solo lectura: abrir el grupo marca como visto, sin
                              responder ni modificar los datos.
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-app-muted">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              Última actualización: {fechaHora(datos.actualizadoEn)}. El backup
              técnico en JSON no tiene botón visible.
            </span>
          </div>
        </>
      )}

      <Toasts toasts={toasts} />
    </section>
  );
}
