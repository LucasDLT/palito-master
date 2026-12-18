import { getAuth } from "firebase-admin/auth";
import { getAdminApp } from "./firebase-admin";

/** Verifica el ID token enviado por el cliente y exige correo verificado. */
export async function verificarToken(
  req: Request
): Promise<{ uid: string; email: string | null }> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new Error("Falta el token de autenticación.");

  const decoded = await getAuth(getAdminApp()).verifyIdToken(token, true);
  if (!decoded.email_verified) {
    throw new Error("Verificá tu correo antes de continuar.");
  }
  return { uid: decoded.uid, email: decoded.email ?? null };
}
