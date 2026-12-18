import { getAuth } from "firebase-admin/auth";
import { getAdminApp } from "./firebase-admin";

/** Verifica el ID token enviado por el cliente y exige correo verificado. */
async function tokenDe(req: Request): Promise<string> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new Error("Falta el token de autenticación.");
  return token;
}

export async function verificarToken(
  req: Request
): Promise<{ uid: string; email: string | null }> {
  const decoded = await getAuth(getAdminApp()).verifyIdToken(
    await tokenDe(req),
    true
  );
  if (!decoded.email_verified) {
    throw new Error("Verificá tu correo antes de continuar.");
  }
  return { uid: decoded.uid, email: decoded.email ?? null };
}

/** Exige el custom claim exacto `superadmin=true` y email verificado. */
export async function verificarSuperadmin(
  req: Request
): Promise<{ uid: string; email: string | null }> {
  const decoded = await getAuth(getAdminApp()).verifyIdToken(
    await tokenDe(req),
    true
  );
  if (!decoded.email_verified) {
    throw new Error("Verificá tu correo antes de continuar.");
  }
  if (decoded.superadmin !== true) {
    throw new Error("Acceso reservado para superadministradores.");
  }
  return { uid: decoded.uid, email: decoded.email ?? null };
}
