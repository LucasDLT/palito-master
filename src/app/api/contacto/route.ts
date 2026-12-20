import { connection, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Formulario global: guarda el mensaje y devuelve un `mailto` listo para abrir.
 * No hay envío automático ni proveedor de email: el usuario confirma el envío
 * desde su propio cliente de correo.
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

    const ref = getAdminDb().collection("contactos").doc();
    await ref.set({
      ownerId: uid,
      nombre,
      email,
      asunto: asuntoFinal,
      mensaje,
      fecha: ahora,
      destino,
      estado: "pendiente_mailto",
      mailto,
      enviado: false,
      error: null,
    });

    return NextResponse.json({
      ok: true,
      id: ref.id,
      mailto,
      destinatario: destino,
      mensaje: "Correo abierto. Confirmá el envío desde tu cliente de email.",
    });
  } catch (error: any) {
    console.error("Error registrando mensaje de contacto:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo registrar el mensaje." },
      { status: 500 }
    );
  }
}
