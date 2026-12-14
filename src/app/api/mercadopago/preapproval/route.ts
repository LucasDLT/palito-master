import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { getMp, appBaseUrl, PRECIOS_PLANES, MESES_POR_PLAN } from "@/lib/mp";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, plan, suscripcionId } = body as {
      email?: string;
      plan?: string;
      suscripcionId?: string;
    };

    if (!email || !plan || !suscripcionId) {
      return NextResponse.json({ error: "Faltan email, plan o suscripcionId." }, { status: 400 });
    }
    if (!(plan in PRECIOS_PLANES)) {
      return NextResponse.json({ error: "Plan no válido." }, { status: 400 });
    }

    const db = getAdminDb();
    const ref = db.collection("suscripciones").doc(suscripcionId);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "La suscripción no existe." }, { status: 404 });
    }
    const data = snap.data() as { email?: string; ownerId?: string; estado?: string; esPremiumGratis?: boolean };
    if ((data.email ?? "").toLowerCase().trim() !== email.toLowerCase().trim()) {
      return NextResponse.json({ error: "La suscripción no coincide con el usuario." }, { status: 403 });
    }
    if (data.esPremiumGratis) {
      return NextResponse.json({ error: "Esta suscripción no requiere pago." }, { status: 400 });
    }

    const precio = PRECIOS_PLANES[plan];
    const meses = MESES_POR_PLAN[plan];
    const base = appBaseUrl();
    const { preapproval } = getMp();

    // MP requiere payer_email. En sandbox debe ser el email del comprador de prueba;
    // en producción, el de la cuenta real. Se permite override por env para pruebas.
    const payerEmail = process.env.MERCADOPAGO_PAYER_EMAIL_TEST || email;

    const result = await preapproval.create({
      body: {
        reason: `Suscripción ${plan} - PalitoMaster`,
        external_reference: suscripcionId,
        payer_email: payerEmail,
        back_url: `${base}/suscripciones/exito`,
        auto_recurring: {
          frequency: meses,
          frequency_type: "months",
          transaction_amount: precio,
          currency_id: "ARS",
        },
        status: "pending",
      },
    });

    const preapprovalId = result.id ?? null;
    const usingTest = !!process.env.MERCADOPAGO_ACCESS_TOKEN_TEST;
    const initPoint = usingTest
      ? (result as any).sandbox_init_point ?? (result as any).init_point ?? null
      : (result as any).init_point ?? (result as any).sandbox_init_point ?? null;

    await ref.set(
      {
        mercadoPagoPreapprovalId: preapprovalId,
        plan,
        precio,
        estado: "pendiente",
      },
      { merge: true }
    );

    return NextResponse.json({ init_point: initPoint, preapproval_id: preapprovalId });
  } catch (error: any) {
    console.error("Error creando preapproval:", error);
    return NextResponse.json({ error: error?.message || "No se pudo crear la suscripción." }, { status: 500 });
  }
}
