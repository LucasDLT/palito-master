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
    return <div className="animate-pulse h-48 rounded-xl bg-app-surface-2" />;
  }

  if (!tieneAcceso) {
    return (
      <div className="rounded-2xl border border-app-border bg-app-surface p-8 text-center">
        <div className="w-12 h-12 bg-app-surface-2 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6 text-app-muted" />
        </div>
        <h3 className="text-lg font-bold mb-2">Función Premium</h3>
        <p className="text-app-muted mb-6">{mensajeSinPremium(motivo)}</p>
        {fallback ?? (
          <button
            onClick={() => void router.push("/suscripciones")}
            className="bg-brand text-brand-contrast px-6 py-2.5 rounded-xl font-bold hover:bg-brand-hover transition flex items-center justify-center gap-2 mx-auto"
          >
            <Crown className="w-4 h-4" /> Ir a Suscripciones
          </button>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
