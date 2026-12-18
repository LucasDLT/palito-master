"use client";

import { useAuth } from "@/lib/auth";
import { PlanesSuscripcion } from "@/components/suscripciones/PlanesSuscripcion";
import { EstadoSuscripcion } from "@/components/suscripciones/EstadoSuscripcion";
import { HistorialPagos } from "@/components/suscripciones/HistorialPagos";
import { ExportarSesion } from "@/components/suscripciones/ExportarSesion";
import { AlertasStock } from "@/components/suscripciones/AlertasStock";
import { PersonalizacionColores } from "@/components/suscripciones/PersonalizacionColores";
import { Sucursales } from "@/components/suscripciones/Sucursales";
import { BotonVolver } from "@/components/ui";

export default function SuscripcionesPage() {
  const { user, isVerified, configured, rol } = useAuth();

  if (!configured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md bg-app-surface-2 p-8 rounded-2xl shadow-lg border border-app-border">
          <h2 className="text-xl font-bold mb-6">Firebase no configurado</h2>
          <p className="text-sm text-app-muted mb-6">
            Completá las variables de entorno en .env.local para usar el login y
            las suscripciones.
          </p>
        </div>
      </div>
    );
  }

  if (!user || !isVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md bg-app-surface-2 p-8 rounded-2xl shadow-lg border border-app-border text-center">
          <h2 className="text-xl font-bold mb-2">Iniciá sesión</h2>
          <p className="text-sm text-app-muted mb-6">
            Tenés que iniciar sesión y verificar tu email para acceder a las
            suscripciones.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app-bg py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <BotonVolver label="Volver al inicio" href="/" className="mb-4 -ml-2" />
        <h1 className="text-3xl font-bold tracking-tight mb-8">
          Suscripciones Premium
        </h1>

        {rol === "sucursal" ? (
          <>
            <div className="mb-8 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm font-semibold text-brand-ink">
              Estás ingresando como sucursal. Tus datos son propios; la cuenta
              madre administra la suscripción y las sucursales.
            </div>
            <Sucursales />
          </>
        ) : rol === "superadmin" ? (
          <div className="rounded-2xl border border-brand/30 bg-brand-soft p-6 space-y-3">
            <h2 className="text-lg font-bold">Panel de superadministrador</h2>
            <p className="text-sm text-brand-ink">
              Tu acceso es de solo lectura. Las suscripciones y los datos se
              consultan desde el panel específico.
            </p>
            <a
              href="/superadmin"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-brand-contrast hover:bg-brand-hover"
            >
              Ir al panel de superadmin
            </a>
          </div>
        ) : (
          <>
            <PlanesSuscripcion />
            <EstadoSuscripcion />
            <HistorialPagos />
          </>
        )}

        {rol !== "sucursal" && rol !== "superadmin" && (
          <section className="mt-12 space-y-8">
            <h2 className="text-2xl font-bold tracking-tight">
              Herramientas de la cuenta
            </h2>
            <ExportarSesion />
            <AlertasStock />
            <PersonalizacionColores />
            <Sucursales />
          </section>
        )}
      </div>
    </div>
  );
}