"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";

export default function PendientePage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-app-bg">
      <div className="max-w-md bg-app-surface p-8 rounded-2xl shadow-lg border border-app-border text-center">
        <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <span className="w-8 h-8 text-amber-600 dark:text-amber-400">⟳</span>
        </div>
        <h2 className="text-2xl font-bold mb-2">Pago pendiente</h2>
        <p className="text-app-muted mb-8">
          Tu pago aún se está procesando. Te notificaremos cuando se complete.
        </p>
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => router.push("/suscripciones")}
            className="bg-amber-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-amber-700 transition"
          >
            Ver mi suscripción <ArrowRight className="ml-2 w-4 h-4" />
          </button>
          <button
            onClick={() => router.push("/")}
            className="bg-app-surface-2 text-app-text px-6 py-2.5 rounded-xl font-bold hover:bg-app-surface-2 transition"
          >
            Ir al inicio
          </button>
        </div>
      </div>
    </div>
  );
}