#!/usr/bin/env node
/**
 * Asigna o quita el custom claim exacto `superadmin`.
 * Uso:
 *   node --env-file=.env.local scripts/set-superadmin.cjs usuario@ejemplo.com on
 *   node --env-file=.env.local scripts/set-superadmin.cjs <uid> off
 */
const admin = require("firebase-admin");

async function main() {
  const valor = process.argv[2];
  const accion = process.argv[3];
  if (!valor || !["on", "off"].includes(accion)) {
    console.error(
      "Uso: node --env-file=.env.local scripts/set-superadmin.cjs <email|uid> <on|off>"
    );
    process.exit(1);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      "Faltan FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL o FIREBASE_PRIVATE_KEY."
    );
    process.exit(1);
  }

  admin.initializeApp({
    credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
  });

  const auth = admin.auth();
  const usuario = valor.includes("@")
    ? await auth.getUserByEmail(valor)
    : await auth.getUser(valor);

  const claims = { ...(usuario.customClaims || {}) };
  if (accion === "on") claims.superadmin = true;
  else delete claims.superadmin;

  await auth.setCustomUserClaims(usuario.uid, claims);

  const actualizado = await auth.getUser(usuario.uid);
  console.log(
    `Claim superadmin ${accion === "on" ? "activado" : "quitado"} para ${actualizado.email || actualizado.uid}.`
  );
  console.log("Claims finales:", JSON.stringify(actualizado.customClaims || {}));
  console.log("El usuario debe cerrar sesión y volver a ingresar para refrescar el token.");
}

main().catch((error) => {
  console.error("Error:", error);
  process.exit(1);
});
