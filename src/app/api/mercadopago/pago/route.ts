import { NextResponse } from "next/server";

/**
 * Registra un pago manual o externo (por ejemplo, pago realizado fuera de Mercado Pago).
 * Este endpoint es opcional; sirve para llevar registro interno si necesitás
 * anotar pagos que no pasaron por el checkout automático.
 *
 * Body: { suscripcionId, monto, estado, referenciaExterna }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { suscripcionId, monto, estado = "pendiente", referenciaExterna } = body;

    if (!suscripcionId || !monto) {
      return NextResponse.json(
        { error: "Faltan suscripcionId o monto." },
        { status: 400 }
      );
    }

    // Aquí guardarías en Firestore la colección pagos/{id}
    // Ejemplo conceptual:
    // await db.collection("pagos").add({
    //   suscripcionId,
    //   monto,
    //   estado,
    //   referenciaExterna,
    //   fecha: new Date().toISOString(),
    //   ownerId: uid,
    // });

    return NextResponse.json({
      success: true,
      mensaje: "Pago registrado.",
      pago: {
        suscripcionId,
        monto,
        estado,
        referenciaExterna: referenciaExterna ?? null,
        fecha: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    console.error("Error registrando pago:", error);
    return NextResponse.json(
      { error: error.message || "No se pudo registrar el pago." },
      { status: 500 }
    );
  }
}