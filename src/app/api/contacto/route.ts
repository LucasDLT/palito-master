import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { verificarToken } from "@/lib/auth-server";
import {
  correoConfigurado,
  enviarCorreo,
  escaparHtml,
} from "@/lib/correo";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Formulario global: guarda el mensaje y lo envía al correo del desarrollador. */
export async function POST(req: Request) {
  try {
    if (!correoConfigurado() || !process.env.CONTACTO_DEV_EMAIL) {
      return NextResponse.json(
        { error: "El formulario de contacto no está configurado en el servidor." },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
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
    const db = getAdminDb();
    const ref = db.collection("contactos").doc();
    const asuntoFinal = asunto || "Consulta desde PalitoMaster";

    const html = `
      <div style="font-family:Arial,sans-serif;color:#1f2937;line-height:1.5">
        <h2>Nuevo mensaje de contacto</h2>
        <p><b>Nombre:</b> ${escaparHtml(nombre)}</p>
        <p><b>Email:</b> ${escaparHtml(email)}</p>
        <p><b>Asunto:</b> ${escaparHtml(asuntoFinal)}</p>
        <p><b>Mensaje:</b></p>
        <div style="white-space:pre-wrap;background:#f3f4f6;padding:12px;border-radius:8px">${escaparHtml(
          mensaje
        )}</div>
        <p style="font-size:12px;color:#6b7280">Enviado el ${escaparHtml(ahora)}.</p>
      </div>`;

    const resultado = await enviarCorreo({
      to: process.env.CONTACTO_DEV_EMAIL!,
      subject: `[PalitoMaster] ${asuntoFinal}`,
      html,
      replyTo: email,
    });

    await ref.set({
      ownerId: uid,
      nombre,
      email,
      asunto: asuntoFinal,
      mensaje,
      fecha: ahora,
      enviado: resultado.enviado,
      error: resultado.error ?? null,
    });

    if (!resultado.enviado) {
      return NextResponse.json(
        { error: "No se pudo enviar el email. Intentá de nuevo o usá mailto." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, id: ref.id });
  } catch (error: any) {
    console.error("Error en formulario de contacto:", error);
    return NextResponse.json(
      { error: error?.message ?? "No se pudo enviar el mensaje." },
      { status: 500 }
    );
  }
}
