"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "./firebase";

function configurarIdioma() {
  if (auth) {
    auth.languageCode = "es";
  }
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isVerified: boolean;
  configured: boolean;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function traducirError(code: string): string {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email o contraseña incorrectos.";
    case "auth/email-already-in-use":
      return "Ese email ya tiene una cuenta. Probá iniciar sesión.";
    case "auth/weak-password":
      return "La contraseña debe tener al menos 6 caracteres.";
    case "auth/invalid-email":
      return "El email no es válido.";
    case "auth/popup-closed-by-user":
      return "Cerraste la ventana de Google antes de completar el acceso.";
    case "auth/popup-blocked":
      return "El navegador bloqueó la ventana de Google. Habilitá los popups.";
    case "auth/too-many-requests":
      return "Demasiados intentos. Esperá un momento y volvé a probar.";
    case "auth/operation-not-allowed":
      return "El método de acceso no está habilitado en Firebase.";
    case "auth/configuration-not-found":
      return "La autenticación no está habilitada en Firebase. Entrá a Authentication → Comenzar y activá los proveedores.";
    case "auth/invalid-api-key":
      return "La API key de Firebase no es válida. Revisá .env.local.";
    case "auth/unauthorized-domain":
      return "Este dominio no está autorizado en Firebase Authentication.";
    case "auth/network-request-failed":
      return "No se pudo conectar. Revisá tu conexión.";
    default:
      return "No se pudo completar la operación. Intentá de nuevo.";
  }
}

export function mensajeAmigable(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  if (code.startsWith("auth/")) return traducirError(code);

  const raw =
    typeof error === "object" && error !== null && "message" in error
      ? String((error as { message?: unknown }).message ?? "")
      : typeof error === "string"
      ? error
      : "";

  const m = raw.toLowerCase();
  if (m.includes("missing or insufficient permissions") || m.includes("permission-denied")) {
    return "Tu sesión no pudo leer tus datos guardados. Si recién te registraste, verificá tu correo y tocá “Ya verifiqué”. Si ya lo verificaste, cerrá sesión y volvé a entrar.";
  }
  if (m.includes("failed to parse private key") || m.includes("private_key") || m.includes("firebase admin")) {
    return "Hay un problema con la configuración del servidor. Avisale al administrador (configuración de Firebase Admin).";
  }
  if (m.includes("mercadopago") || m.includes("preapproval")) {
    return "No se pudo conectar con Mercado Pago. Intentá de nuevo en unos minutos.";
  }
  if (m.includes("network") || m.includes("fetch")) {
    return "No se pudo conectar. Revisá tu conexión a internet e intentá de nuevo.";
  }
  if (raw && raw.length < 140 && !m.includes("firebase") && !m.includes("internal")) return raw;
  return "Ocurrió un error. Intentá de nuevo en unos momentos.";
}

function verificarUsuario(user: User | null): boolean {
  if (!user) return false;
  return (
    user.emailVerified ||
    user.providerData.some((p) => p.providerId === "google.com")
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (!auth) {
      const id = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(id);
    }
    configurarIdioma();

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
      setVersion((v) => v + 1);
    });

    return unsubscribe;
  }, []);

  const requireAuth = useCallback(() => {
    if (!auth) {
      throw new Error(
        "Firebase no está configurado. Completá las variables en .env.local para usar el login."
      );
    }
    return auth;
  }, []);

  const signInGoogle = useCallback(async () => {
    const instance = requireAuth();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(instance, provider);
  }, [requireAuth]);

  const signInEmail = useCallback(
    async (email: string, password: string) => {
      const instance = requireAuth();
      await signInWithEmailAndPassword(instance, email, password);
    },
    [requireAuth]
  );

  const signUpEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const instance = requireAuth();
      const cred = await createUserWithEmailAndPassword(instance, email, password);
      if (name.trim()) {
        await updateProfile(cred.user, { displayName: name.trim() });
      }
      await sendEmailVerification(cred.user);
    },
    [requireAuth]
  );

  const resetPassword = useCallback(
    async (email: string) => {
      const instance = requireAuth();
      await sendPasswordResetEmail(instance, email);
    },
    [requireAuth]
  );

  const resendVerification = useCallback(async () => {
    const instance = requireAuth();
    if (!instance.currentUser) throw new Error("No hay una sesión activa.");
    if (instance.currentUser.emailVerified) return;
    await sendEmailVerification(instance.currentUser);
  }, [requireAuth]);

  const refreshVerification = useCallback(async () => {
    if (!auth?.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setVersion((v) => v + 1);
    return verificarUsuario(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
  }, []);

  const isVerified = verificarUsuario(user);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isVerified,
      configured: isFirebaseConfigured,
      signInGoogle,
      signInEmail,
      signUpEmail,
      resetPassword,
      resendVerification,
      refreshVerification,
      logout,
    }),
    [
      user,
      loading,
      isVerified,
      signInGoogle,
      signInEmail,
      signUpEmail,
      resetPassword,
      resendVerification,
      refreshVerification,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return ctx;
}

export { traducirError };
