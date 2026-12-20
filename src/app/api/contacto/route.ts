import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import { correoConfigurado, enviarCorreoContacto } from "@/lib/correo";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Formulario global: envía el mensaje desde el servidor con Gmail API (HTTPS),
 * sin SMTP, sin dominio verificado y sin abrir el correo del usuario.
 * El mailto queda solo como respaldo si falla el envío.
 */
export async function POST(req: Request) {
  await connection();
  try {
    const destino =
      process.env.CONTACTO_DEV_EMAIL ||
      process.env.NEXT_CONTACTO_DEV_EMAIL ||
      "";
    if (!destino || !EMAIL_RE.test(destino)) {
      return NextResponse.json(
        { error: "El formulario de contacto no está configurado en el servidor." },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      nombre?: string;
      email?: string;
      asunto?: string;
      mensaje?: string;
    };
    const nombre = String(body.nombre ?? "").trim().slice(0, 120);
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
    const asunto = String(body.asunto ?? "").trim().slice(0, 160);
    const mensaje = String(body.mensaje ?? "").trim().slice(0, 4000);

    if (!nombre || !EMAIL_RE.test(email) || !mensaje) {
      return NextResponse.json(
        { error: "Completá nombre, un email válido y el mensaje." },
        { status: 400 }
      );
    }

    const uid = await verificarToken(req)
      .then((r) => r.uid)
      .catch(() => null);

    const ahora = new Date().toISOString();
    const asuntoFinal = asunto || "Consulta desde PalitoMaster";
    const cuerpo = [
      `Nombre: ${nombre}`,
      `Email: ${email}`,
      "",
      mensaje,
    ].join("\n");
    const mailto = `mailto:${destino}?subject=${encodeURIComponent(
      `[PalitoMaster] ${asuntoFinal}`
    )}&body=${encodeURIComponent(cuerpo)}`;

    const configurado = correoConfigurado();
    const resultado = configurado
      ? await enviarCorreoContacto({ nombre, email, asunto: asuntoFinal, mensaje })
      : { enviado: false, error: "Gmail API no configurada." };

    const ref = getAdminDb().collection("contactos").doc();
    await ref.set({
      ownerId: uid,
      nombre,
      email,
      asunto: asuntoFinal,
      mensaje,
      fecha: ahora,
      destino,
      estado: resultado.enviado
        ? "enviado"
        : configurado
          ? "error_envio"
          : "pendiente_mailto",
      mailto,
      enviado: resultado.enviado,
      error: resultado.error ?? null,
    });

    if (!resultado.enviado) {
      return NextResponse.json({
        ok: true,
        enviado: false,
        id: ref.id,
        mailto,
        mensaje: "No se pudo enviar desde la app. Podés usar el botón Abrir email.",
      });
    }

    return NextResponse.json({
      ok: true,
      enviado: true,
      id: ref.id,
      mensaje: "Mensaje enviado al desarrollador.",
    });
  } catch (error: any) {
    console.error("Error en formulario de contacto:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo enviar el mensaje." },
      { status: 500 }
    );
  }
}
