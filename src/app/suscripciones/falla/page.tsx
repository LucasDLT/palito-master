"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";

export default function FallaPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-md bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-700 text-center">
        <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <span className="w-8 h-8 text-rose-600 dark:text-rose-400">✕</span>
        </div>
        <h2 className="text-2xl font-bold mb-2">El pago no se completó</h2>
        <p className="text-zinc-600 dark:text-zinc-400 mb-8">
          Hubo un problema al procesar tu pago en Mercado Pago. Intentalo de
          nuevo o elegí otro método.
        </p>
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => router.push("/suscripciones")}
            className="bg-rose-500 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-rose-600 transition"
          >
            Volver a los planes <ArrowRight className="ml-2 w-4 h-4" />
          </button>
          <button
            onClick={() => router.push("/")}
            className="bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 px-6 py-2.5 rounded-xl font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
          >
            Ir al inicio
          </button>
        </div>
      </div>
    </div>
  );
}