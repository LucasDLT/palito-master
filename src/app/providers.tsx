"use client";

import React from "react";
import { AuthProvider } from "@/lib/auth";
import { AppStoreProvider } from "@/lib/app-store";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppStoreProvider>{children}</AppStoreProvider>
    </AuthProvider>
  );
}
