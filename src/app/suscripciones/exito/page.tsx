"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useSuscripcion } from "@/lib/suscripciones-store";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";

export default function ExitoPage() {
  const { user } = useAuth();
  const { recargar } = useSuscripcion();
  const router = useRouter();
  const [verificado, setVerificado] = useState(false);

  useEffect(() => {
    if (!user) return;
    const id = setTimeout(async () => {
      await recargar();
      setVerificado(true);
    }, 2000);
    return () => clearTimeout(id);
  }, [user, recargar]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="max-w-md bg-zinc-100 dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-700 text-center">
          <h2 className="text-xl font-bold mb-2">Iniciá sesión</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-6">
            Tenés que iniciar sesión para ver el resultado del pago.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-md bg-white dark:bg-zinc-900 p-8 rounded-2xl shadow-lg border border-zinc-200 dark:border-zinc-700 text-center">
        <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 className="w-8 h-8 text-green-600 dark:text-green-400" />
        </div>
        <h2 className="text-2xl font-bold mb-2">¡Pago exitoso!</h2>
        <p className="text-zinc-600 dark:text-zinc-400 mb-8">
          Tu pago en Mercado Pago se procesó correctamente.
        </p>
        {verificado ? (
          <p className="text-sm text-green-600 dark:text-green-400 mb-8">
            Tu suscripción se ha activado. Ya podés usar las funciones Premium.
          </p>
        ) : (
          <p className="text-sm text-zinc-500 mb-8">
            Verificando el estado de tu suscripción...
          </p>
        )}
        <button
          onClick={() => router.push("/")}
          className="bg-rose-500 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-rose-600 transition"
        >
          Volver al inicio <ArrowRight className="ml-2 w-4 h-4" />
        </button>
      </div>
    </div>
  );
}