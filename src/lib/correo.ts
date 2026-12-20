const TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_SEND_URL =
  "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

interface TokenCache {
  accessToken: string;
  expiraEn: number;
}

let cache: TokenCache | null = null;

function destino(): string {
  return (
    process.env.CONTACTO_DEV_EMAIL ||
    process.env.NEXT_CONTACTO_DEV_EMAIL ||
    ""
  );
}

export function correoConfigurado(): boolean {
  return !!(
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN &&
    destino()
  );
}

async function accessToken(): Promise<string> {
  if (cache && cache.expiraEn > Date.now() + 30_000) {
    return cache.accessToken;
  }

  const resp = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });

  if (!resp.ok) {
    const detalle = (await resp.text()).slice(0, 300);
    throw new Error(`No se pudo renovar el token de Google (${resp.status}): ${detalle}`);
  }

  const data = (await resp.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) {
    throw new Error("Google no devolvió un access_token.");
  }

  cache = {
    accessToken: data.access_token,
    expiraEn: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cache.accessToken;
}

/** Codifica cabeceras con acentos y evita inyección de CRLF. */
function cabecera(valor: string): string {
  const limpio = String(valor).replace(/[\r\n]+/g, " ").trim();
  if (/^[\x20-\x7E]*$/.test(limpio)) return limpio;
  return `=?UTF-8?B?${Buffer.from(limpio, "utf8").toString("base64")}?=`;
}

export async function enviarCorreoContacto({
  nombre,
  email,
  asunto,
  mensaje,
}: {
  nombre: string;
  email: string;
  asunto: string;
  mensaje: string;
}): Promise<{ enviado: boolean; error?: string }> {
  if (!correoConfigurado()) {
    return { enviado: false, error: "Correo no configurado en el servidor." };
  }

  try {
    const to = destino();
    const asuntoFinal = asunto || "Consulta desde PalitoMaster";
    const cuerpo = [
      `Nombre: ${nombre}`,
      `Email: ${email}`,
      "",
      mensaje,
    ].join("\n");
    const cuerpoBase64 = Buffer.from(cuerpo, "utf8").toString("base64");

    const mime = [
      `From: ${cabecera(to)}`,
      `To: ${cabecera(to)}`,
      `Reply-To: ${cabecera(email)}`,
      `Subject: ${cabecera(`[PalitoMaster] ${asuntoFinal}`)}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      cuerpoBase64,
    ].join("\r\n");

    const token = await accessToken();
    const resp = await fetch(GMAIL_SEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        raw: Buffer.from(mime, "utf8").toString("base64url"),
      }),
    });

    if (!resp.ok) {
      const detalle = (await resp.text()).slice(0, 300);
      console.error("Gmail rechazó el correo:", resp.status, detalle);
      return { enviado: false, error: `Gmail ${resp.status}` };
    }

    return { enviado: true };
  } catch (error) {
    console.error("Error enviando correo con Gmail API:", error);
    return {
      enviado: false,
      error: error instanceof Error ? error.message : "No se pudo enviar.",
    };
  }
}
