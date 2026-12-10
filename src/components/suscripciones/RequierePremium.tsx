"use client";

import React, { ReactNode } from "react";
import { useRequierePremium, mensajeSinPremium } from "@/lib/premium";
import { Lock, Crown } from "lucide-react";
import { useRouter } from "next/navigation";

interface RequierePremiumProps {
  children: ReactNode;
  fallback?: ReactNode;
}

export function RequierePremium({ children, fallback }: RequierePremiumProps) {
  const { tieneAcceso, motivo, loading } = useRequierePremium();
  const router = useRouter();

  if (loading) {
    return <div className="animate-pulse h-48 rounded-xl bg-zinc-200 dark:bg-zinc-800" />;
  }

  if (!tieneAcceso) {
    return (
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-8 text-center">
        <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6 text-zinc-500 dark:text-zinc-400" />
        </div>
        <h3 className="text-lg font-bold mb-2">Función Premium</h3>
        <p className="text-zinc-600 dark:text-zinc-400 mb-6">{mensajeSinPremium(motivo)}</p>
        {fallback ?? (
          <button
            onClick={() => void router.push("/suscripciones")}
            className="bg-rose-500 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-rose-600 transition flex items-center justify-center gap-2 mx-auto"
          >
            <Crown className="w-4 h-4" /> Ir a Suscripciones
          </button>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
