"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";

export default function FallaPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-app-bg">
      <div className="max-w-md bg-app-surface p-8 rounded-2xl shadow-lg border border-app-border text-center">
        <div className="w-16 h-16 bg-brand-soft rounded-full flex items-center justify-center mx-auto mb-6">
          <span className="w-8 h-8 text-brand-ink">✕</span>
        </div>
        <h2 className="text-2xl font-bold mb-2">El pago no se completó</h2>
        <p className="text-app-muted mb-8">
          Hubo un problema al procesar tu pago en Mercado Pago. Intentalo de
          nuevo o elegí otro método.
        </p>
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => router.push("/suscripciones")}
            className="bg-brand text-brand-contrast px-6 py-2.5 rounded-xl font-bold hover:bg-brand-hover transition"
          >
            Volver a los planes <ArrowRight className="ml-2 w-4 h-4" />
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