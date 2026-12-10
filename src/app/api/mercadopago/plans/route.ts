import { NextResponse } from "next/server";
import { getMp, appBaseUrl, PRECIOS_PLANES, MESES_POR_PLAN } from "@/lib/mp";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { plan } = body as { plan?: string };
    if (!plan || !(plan in PRECIOS_PLANES)) {
      return NextResponse.json({ error: "Plan no válido. Usá: mensual, trimestral o anual." }, { status: 400 });
    }

    const precio = PRECIOS_PLANES[plan];
    const meses = MESES_POR_PLAN[plan];
    const base = appBaseUrl();
    const { preapprovalPlan } = getMp();

    const result = await preapprovalPlan.create({
      body: {
        reason: `Suscripción ${plan} - PalitoMaster`,
        auto_recurring: {
          frequency: meses,
          frequency_type: "months",
          transaction_amount: precio,
          currency_id: "ARS",
        },
        back_url: `${base}/suscripciones/exito`,
      },
    });

    return NextResponse.json({
      plan,
      precio,
      moneda: "ARS",
      preapproval_plan_id: result.id,
      init_point: (result as any).init_point ?? (result as any).sandbox_init_point ?? null,
    });
  } catch (error: any) {
    console.error("Error creando plan de suscripción:", error);
    return NextResponse.json({ error: error.message || "No se pudo crear el plan de suscripción." }, { status: 500 });
  }
}
