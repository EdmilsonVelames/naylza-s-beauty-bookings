import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request) {
  let paymentId: string | null = null;
  const url = new URL(request.url);
  paymentId = url.searchParams.get("data.id") ?? url.searchParams.get("id");

  if (!paymentId) {
    try {
      const body = (await request.json()) as {
        data?: { id?: string | number };
        type?: string;
        action?: string;
      };
      if (body.data?.id) paymentId = String(body.data.id);
    } catch {
      // ignore
    }
  }

  if (!paymentId) return new Response("ok");

  const { getPayment } = await import("@/lib/mercadopago.server");
  const payment = await getPayment(paymentId);
  if (!payment?.external_reference) return new Response("ok");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row } = await supabaseAdmin
    .from("payments")
    .select("id, appointment_id, amount_cents, status")
    .eq("id", payment.external_reference)
    .maybeSingle();
  if (!row) return new Response("ok");

  const { error } = await supabaseAdmin.rpc("finalize_provider_payment", {
    _payment: row.id, _provider_id: String(payment.id), _status: payment.status,
    _amount: Math.round((payment.transaction_amount ?? 0) * 100), _method: payment.payment_method_id ?? "mercadopago",
  });
  if (error) {
    console.error("Payment finalization failed", error.code);
    return new Response("Payment processing failed", { status: 503 });
  }
  return new Response("ok");
}

export const Route = createFileRoute("/api/public/mercadopago/webhook")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      GET: ({ request }) => handle(request),
    },
  },
});
