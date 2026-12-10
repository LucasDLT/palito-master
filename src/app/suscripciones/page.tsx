"use client";

import { useAuth } from "@/lib/auth";
import { PlanesSuscripcion } from "@/components/suscripciones/PlanesSuscripcion";
import { EstadoSuscripcion } from "@/components/suscripciones/EstadoSuscripcion";
import { HistorialPagos } from "@/components/suscripciones/HistorialPagos";
import { ExportarSesion } from "@/components/suscripciones/ExportarSesion";
import { AlertasStock } from "@/components/suscripciones/AlertasStock";
import { PersonalizacionColores } from "@/components/suscripciones/PersonalizacionColores";
import { Sucursales } from "@/components/suscripciones/Sucursales";

export default function SuscripcionesPage() {
  const { user, isVerified, configured } = useAuth();

  if (!configured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md bg-zinc-100 dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-700">
          <h2 className="text-xl font-bold mb-6">Firebase no configurado</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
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
        <div className="max-w-md bg-zinc-100 dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-700 text-center">
          <h2 className="text-xl font-bold mb-2">Iniciá sesión</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
            Tenés que iniciar sesión y verificar tu email para acceder a las
            suscripciones.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight mb-8">
          Suscripciones Premium
        </h1>

        <PlanesSuscripcion />
        <EstadoSuscripcion />
        <HistorialPagos />

        <section className="mt-12 space-y-8">
          <h2 className="text-2xl font-bold tracking-tight">
            Funciones Premium
          </h2>
          <ExportarSesion />
          <AlertasStock />
          <PersonalizacionColores />
          <Sucursales />
        </section>
      </div>
    </div>
  );
}