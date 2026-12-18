"use client";

import React from "react";
import { AuthProvider } from "@/lib/auth";
import { AppStoreProvider } from "@/lib/app-store";
import { SuscripcionProvider } from "@/lib/suscripciones-store";
import { PersonalizacionProvider } from "@/lib/personalizacion";
import { SucursalesProvider } from "@/lib/sucursales-store";
import { ContactoDev } from "@/components/ContactoDev";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppStoreProvider>
        <SuscripcionProvider>
          <SucursalesProvider>
            <PersonalizacionProvider>
              {children}
              <ContactoDev flotante />
            </PersonalizacionProvider>
          </SucursalesProvider>
        </SuscripcionProvider>
      </AppStoreProvider>
    </AuthProvider>
  );
}
