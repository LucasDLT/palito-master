"use client";

import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useSucursales } from "@/lib/sucursales-store";
import { useSuscripcion } from "@/lib/suscripciones-store";
import {
  limiteIncluido,
  PRECIO_SUCURSAL_EXTRA,
  suscripcionVigente,
} from "@/lib/limites";
import { validarSucursal } from "@/lib/sucursales";
import { RequierePremium } from "./RequierePremium";
import { Boton, ConfirmDialog, Modal } from "@/components/ui";
import type { Sucursal } from "@/types";

const ETIQUETA_INVITACION: Record<string, string> = {
  pendiente: "Invitación pendiente",
  vinculada: "Vinculada",
  revocada: "Acceso revocado",
};

export function Sucursales() {
  const { rol, perfil } = useAuth();
  const {
    sucursales,
    invitaciones,
    loading,
    error,
    crear,
    actualizar,
    eliminar,
    aceptarInvitacion,
  } = useSucursales();
  const { suscripciones } = useSuscripcion();

  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [email, setEmail] = useState("");
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [eliminarId, setEliminarId] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const esSucursal = rol === "sucursal";
  const suscripcion = suscripcionVigente(suscripciones);
  const incluidas = limiteIncluido(suscripcion);
  const extras = sucursales.filter(
    (s) => s.slotTipo === "extra" && s.activo
  ).length;
  const limite = incluidas + extras;
  const usadas = sucursales.filter((s) => s.activo).length;
  const sinLugar = usadas >= limite;

  function limpiarFormulario() {
    setNombre("");
    setDireccion("");
    setCiudad("");
    setEmail("");
    setErrorLocal(null);
  }

  async function handleGuardar() {
    const err = validarSucursal(nombre);
    if (err) {
      setErrorLocal(err);
      return;
    }
    if (sinLugar) {
      setErrorLocal(
        `Tu plan incluye ${incluidas} sucursal(es) y ya las usaste. Para sumar una extra necesitás completar el pago de ${PRECIO_SUCURSAL_EXTRA} pesos por mes.`
      );
      return;
    }
    setOcupado(true);
    const creada = await crear({
      nombre,
      direccion: direccion || null,
      ciudad: ciudad || null,
      emailInvitado: email || null,
    });
    setOcupado(false);
    if (!creada) return;
    setAbierto(false);
    limpiarFormulario();
  }

  async function handleAceptar(sucursal: Sucursal) {
    setOcupado(true);
    await aceptarInvitacion(sucursal);
    setOcupado(false);
  }

  /* --------------------------- Vista de hija --------------------------- */

  if (esSucursal) {
    const mia = sucursales[0] ?? null;
    return (
      <section className="space-y-4">
        <div className="rounded-2xl border border-app-border bg-app-surface p-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-brand-soft flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5 text-brand-ink" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-app-muted">
                Mi sucursal
              </p>
              <h3 className="text-lg font-bold text-app-text truncate">
                {mia?.nombre ?? "Sin vincular"}
              </h3>
              {mia?.ciudad || mia?.direccion ? (
                <p className="text-xs text-app-muted">
                  {[mia?.ciudad, mia?.direccion].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </div>
            <span className="ml-auto shrink-0 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand-ink">
              Sucursal
            </span>
          </div>

          {perfil?.accesoHabilitado === false && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Acceso de solo lectura: la cuenta madre no tiene Premium activo.
                Tus datos se conservan.
              </span>
            </div>
          )}

          {mia && (
            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-app-muted">
              {mia.estadoInvitacion === "vinculada" ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Cuenta vinculada a la madre
                </>
              ) : (
                <>Estado: {ETIQUETA_INVITACION[mia.estadoInvitacion ?? "pendiente"]}</>
              )}
            </div>
          )}

          {loading && (
            <div className="mt-4 flex items-center gap-2 text-xs text-app-muted">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando sucursal…
            </div>
          )}
          {error && (
            <p className="mt-4 text-xs font-semibold text-brand-ink">{error}</p>
          )}
        </div>
      </section>
    );
  }

  /* --------------------------- Vista de madre -------------------------- */

  return (
    <section className="space-y-6">
      {/* Invitaciones: fuera del gate Premium para poder aceptarlas igual. */}
      {invitaciones.length > 0 && (
        <div className="rounded-2xl border border-brand/30 bg-brand-soft p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-brand-ink" />
            <h3 className="text-base font-bold text-brand-ink">
              Tenés una invitación a sucursal
            </h3>
          </div>
          <p className="text-xs font-medium text-brand-ink">
            Aceptala para administrar esa sucursal con tu correo verificado.
          </p>
          {invitaciones.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-app-surface px-3 py-2"
            >
              <span className="text-sm font-semibold text-app-text truncate">
                {s.nombre}
              </span>
              <Boton onClick={() => void handleAceptar(s)} cargando={ocupado}>
                Aceptar
              </Boton>
            </div>
          ))}
        </div>
      )}

      <RequierePremium>
        <div className="rounded-2xl border border-app-border bg-app-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
            <div>
              <h3 className="text-lg font-bold">Sucursales / Ubicaciones</h3>
              <p className="text-app-muted text-sm">
                Gestioná tus puntos de venta. Tu plan incluye {incluidas}{" "}
                sucursal(es).
              </p>
            </div>
            <Boton
              onClick={() => {
                limpiarFormulario();
                setAbierto(true);
              }}
              disabled={sinLugar}
              variante="secondary"
            >
              <Plus className="w-4 h-4" /> Nueva sucursal
            </Boton>
          </div>

          <div
            className={`mb-5 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
              sinLugar
                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
                : "border-app-border bg-app-surface-2 text-app-muted"
            }`}
          >
            {usadas} / {limite} sucursales activas
            {extras > 0 && ` (${incluidas} incluidas + ${extras} extra)`}
            {sinLugar && (
              <>
                {" "}
                — sumá una extra por ${PRECIO_SUCURSAL_EXTRA}/mes (primer mes
                proporcional).
              </>
            )}
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-xs font-semibold text-app-muted mb-4">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando
              sucursales…
            </div>
          )}

          {error && (
            <p className="text-xs font-semibold text-brand-ink mb-4">{error}</p>
          )}

          <div className="space-y-3">
            {!loading && sucursales.length === 0 && (
              <div className="text-center py-8">
                <Building2 className="w-8 h-8 mx-auto mb-2 text-app-muted" />
                <p className="text-sm text-app-muted">
                  No hay sucursales creadas.
                </p>
              </div>
            )}

            {sucursales.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-app-border bg-app-surface"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-app-surface-2 flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-app-muted" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-app-text truncate">
                      {s.nombre}
                    </p>
                    {s.ciudad || s.direccion ? (
                      <p className="text-xs text-app-muted">
                        {[s.ciudad, s.direccion].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                    <p className="text-[11px] text-app-muted">
                      {ETIQUETA_INVITACION[s.estadoInvitacion ?? "pendiente"]}
                      {s.emailInvitado ? ` · ${s.emailInvitado}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {s.slotTipo === "extra" && (
                    <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                      Extra
                    </span>
                  )}
                  <span
                    className={`px-2 py-1 rounded text-xs font-bold ${
                      s.activo
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                        : "bg-app-surface-2 text-app-muted"
                    }`}
                  >
                    {s.activo ? "Activa" : "Inactiva"}
                  </span>
                  <button
                    onClick={() => void actualizar(s.id, { activo: !s.activo })}
                    className="rounded-lg px-2 py-1.5 text-xs font-bold text-app-muted hover:bg-app-surface-2 transition"
                  >
                    {s.activo ? "Desactivar" : "Activar"}
                  </button>
                  <button
                    onClick={() => setEliminarId(s.id)}
                    className="p-1.5 rounded-lg hover:bg-brand-soft transition text-brand-ink"
                    title="Eliminar"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <Modal
          open={abierto}
          onClose={() => setAbierto(false)}
          title="Nueva sucursal"
          subtitle={
            sinLugar
              ? "Tu plan no tiene lugar disponible."
              : `Lugar ${usadas + 1} de ${limite}.`
          }
          footer={
            <div className="flex justify-end gap-2">
              <Boton
                variante="secondary"
                onClick={() => setAbierto(false)}
                disabled={ocupado}
              >
                Cancelar
              </Boton>
              <Boton
                onClick={() => void handleGuardar()}
                cargando={ocupado}
                disabled={sinLugar}
              >
                Guardar
              </Boton>
            </div>
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGuardar();
            }}
            className="space-y-3"
          >
            <div>
              <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                Nombre de la sucursal
              </label>
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Sucursal Centro"
                className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                  Dirección
                </label>
                <input
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  placeholder="Calle y altura"
                  className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                  Ciudad
                </label>
                <input
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Ciudad"
                  className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-app-muted uppercase tracking-wider block mb-1">
                Email de la persona a cargo (opcional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sucursal@ejemplo.com"
                className="w-full px-3 py-2 rounded-lg border border-app-border bg-app-surface-2 text-app-text focus:ring-2 focus:ring-brand outline-none transition"
              />
              <p className="mt-1 text-[11px] text-app-muted">
                Le enviaremos una invitación. Debe verificar su correo para
                aceptarla.
              </p>
            </div>
            {errorLocal && (
              <p className="text-xs font-semibold text-brand-ink">
                {errorLocal}
              </p>
            )}
          </form>
        </Modal>
      </RequierePremium>

      <ConfirmDialog
        open={!!eliminarId}
        onClose={() => setEliminarId(null)}
        onConfirm={async () => {
          if (!eliminarId) return;
          await eliminar(eliminarId);
          setEliminarId(null);
        }}
        title="Eliminar sucursal"
        description={`¿Eliminar “${
          sucursales.find((s) => s.id === eliminarId)?.nombre ?? "esta sucursal"
        }”? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        cancelLabel="Volver"
      />
    </section>
  );
}
