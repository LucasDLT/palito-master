"use client";

import React from "react";
import { AuthProvider } from "@/lib/auth";
import { AppStoreProvider } from "@/lib/app-store";
import { SuscripcionProvider } from "@/lib/suscripciones-store";
import { PersonalizacionProvider } from "@/lib/personalizacion";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppStoreProvider>
        <SuscripcionProvider>
          <PersonalizacionProvider>{children}</PersonalizacionProvider>
        </SuscripcionProvider>
      </AppStoreProvider>
    </AuthProvider>
  );
}
