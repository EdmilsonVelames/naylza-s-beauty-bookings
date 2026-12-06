import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Mercado Pago só aceita URLs públicas para retorno e notificação.
const PUBLIC_FALLBACK = "https://project--179389ca-e05c-5a09-bd1e-70fb9ba62a44-dev.lovable.app";

function resolveOrigin() {
  const origin = getRequestHeader("origin") ?? "";
  const host = getRequestHeader("host") ?? "";
  const candidate = origin || (host ? `https://${host}` : "");
  const clean = candidate.replace(/\/$/, "");
  if (!clean || /localhost|127\.0\.0\.1|^http:\/\//.test(clean)) return PUBLIC_FALLBACK;
  return clean;
}

type StartInput = { serviceId: string; professionalId: string; startsAt: string; formatName?: string; clientPackageId?: string | undefined; autoSchedule?: boolean | undefined; checkoutKey?: string | undefined };

export const getMyDepositRequired = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("deposit_required_for", { _user_id: context.userId });
    if (error) throw error;
    const { data: pct, error: pctError } = await context.supabase.rpc("deposit_percent_for", { _user_id: context.userId });
    if (pctError) throw pctError;
    return { required: data !== false, percent: typeof pct === "number" ? pct : null };
  });

export const startDepositCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: StartInput) => z.object({ serviceId: z.string().uuid(), professionalId: z.string().uuid(), startsAt: z.string().datetime({ offset: true }), formatName: z.string().max(80).optional(), clientPackageId: z.string().uuid().optional(), autoSchedule: z.boolean().optional(), checkoutKey: z.string().uuid().optional() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const origin = resolveOrigin();

    const { data: service, error: serviceError } = await supabase
      .from("services")
      .select("id, name, price_cents, duration_min")
      .eq("id", data.serviceId)
      .single();
    if (serviceError || !service) throw new Error("Serviço não encontrado.");

    const { data: promos, error: promoError } = await supabase.from("promotions").select("*").eq("active", true);
    if (promoError) throw promoError;
    const { bestPrice } = await import("@/lib/promotions");
    service.price_cents = bestPrice(promos, service.id, service.price_cents, data.startsAt).price;

    const { data: pctData, error: percentError } = await supabase.rpc("deposit_percent_for", { _user_id: userId });
    if (percentError) throw percentError;
    const percent = typeof pctData === "number" ? pctData : 50;
    const deposit = Math.round((service.price_cents * percent) / 100);

    if (data.clientPackageId) {
      const { data: left, error: leftError } = await supabase.rpc("package_remaining", {
        _cp: data.clientPackageId,
        _service: data.serviceId,
      });
      if (leftError) throw leftError;
      const { data: cp } = await supabase
        .from("client_packages")
        .select("id, user_id")
        .eq("id", data.clientPackageId)
        .maybeSingle();
      if (!cp || cp.user_id !== userId || (left ?? 0) <= 0)
        throw new Error("Este procedimento não está mais disponível no seu pacote.");
      const { data: pk, error: pkError } = await supabase
        .from("appointments")
        .insert({
          user_id: userId,
          service_id: data.serviceId,
          professional_id: data.professionalId,
          starts_at: data.startsAt,
          total_cents: 0,
          format_name: (data.formatName ?? "").slice(0, 80),
          paid_cents: 0,
          payment_method: "pacote",
          status: "confirmed",
          client_package_id: cp.id,
        })
        .select("id")
        .single();
      if (pkError || !pk) throw new Error("Não foi possível reservar o horário.");
      if (data.autoSchedule) {
        const { error: followupError } = await supabase.rpc("schedule_package_followups", { _appointment: pk.id });
        if (followupError) return { url: `/confirmation?id=${pk.id}`, appointmentId: pk.id, warning: "A primeira sessão foi reservada, mas não foi possível agendar as próximas. Fale com o salão." };
      }
      return { url: `/confirmation?id=${pk.id}`, appointmentId: pk.id };
    }

    const { data: needsDeposit, error: requiredError } = await supabase.rpc("deposit_required_for", { _user_id: userId });
    if (requiredError) throw requiredError;
    if (needsDeposit === false || deposit === 0) {
      const { data: free, error: freeError } = await supabase
        .from("appointments")
        .insert({
          user_id: userId,
          service_id: data.serviceId,
          professional_id: data.professionalId,
          starts_at: data.startsAt,
          total_cents: service.price_cents,
          format_name: (data.formatName ?? "").slice(0, 80),
          paid_cents: 0,
          payment_method: "salao",
          status: "confirmed",
        })
        .select("id")
        .single();
      if (freeError || !free) throw new Error("Não foi possível reservar o horário.");
      return { url: `/confirmation?id=${free.id}`, appointmentId: free.id };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const existing = data.checkoutKey ? await supabase.from("appointments").select("id, status").eq("checkout_key", data.checkoutKey).eq("user_id", userId).maybeSingle() : null;
    if (existing?.error) throw existing.error;
    if (existing?.data?.status === "cancelled") throw new Error("Esta reserva foi cancelada. Escolha novamente o horário.");
    const result = existing?.data ? { data: existing.data, error: null } : await supabase.from("appointments").insert({
      user_id: userId, service_id: data.serviceId, professional_id: data.professionalId,
      starts_at: data.startsAt, total_cents: service.price_cents, format_name: data.formatName ?? "",
      paid_cents: 0, payment_method: "mercadopago", status: "pending", checkout_key: data.checkoutKey ?? null,
    }).select("id, status").single();
    if (result.error || !result.data) throw new Error(result.error?.message ?? "Não foi possível reservar o horário.");
    const appointment = result.data;
    if (appointment.status !== "pending") return { url: `/confirmation?id=${appointment.id}`, appointmentId: appointment.id };
    const { data: prior, error: priorError } = await supabaseAdmin.from("payments").select("*").eq("appointment_id", appointment.id).eq("kind", "deposit").eq("status", "pending").maybeSingle();
    if (priorError) throw priorError;
    const paymentResult = prior ? { data: prior, error: null } : await supabaseAdmin.from("payments").insert({ appointment_id: appointment.id, user_id: userId, kind: "deposit", amount_cents: deposit, status: "pending" }).select("*").single();
    if (paymentResult.error || !paymentResult.data) throw new Error("Não foi possível iniciar o pagamento. Sua reserva pode ser retomada nesta tela.");
    const url = await preparePayment(paymentResult.data, `Sinal ${percent}% — ${service.name}`, `${origin}/confirmation?id=${appointment.id}`, origin, typeof context.claims.email === "string" ? context.claims.email : undefined);
    return { url, appointmentId: appointment.id };
  });

async function preparePayment(payment: { id: string; amount_cents: number; checkout_url: string | null; preference_id: string | null }, title: string, backUrl: string, origin: string, email?: string) {
  if (payment.checkout_url) return payment.checkout_url;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claimed, error: claimError } = await supabaseAdmin.from("payments").update({ processing_started_at: new Date().toISOString() }).eq("id", payment.id).is("processing_started_at", null).select("id").maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) throw new Error("O pagamento está sendo preparado. Aguarde alguns segundos e tente novamente.");
  try {
    const { createPreference, getPreference } = await import("./mercadopago.server");
    const pref = payment.preference_id ? await getPreference(payment.preference_id) : await createPreference({ title, amountCents: payment.amount_cents, externalReference: payment.id, origin, backUrl, payerEmail: email });
    const { error } = await supabaseAdmin.from("payments").update({ preference_id: pref.id, checkout_url: pref.initPoint, processing_started_at: null }).eq("id", payment.id);
    if (error) throw error;
    return pref.initPoint;
  } catch (error) {
    const { error: releaseError } = await supabaseAdmin.from("payments").update({ processing_started_at: null }).eq("id", payment.id);
    if (releaseError) console.error("Payment preparation recovery failed");
    throw error;
  }
}

export const startBalanceCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { appointmentId: string }) => z.object({ appointmentId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const origin = resolveOrigin();

    const { data: appointment, error } = await supabase
      .from("appointments")
      .select("id, total_cents, paid_cents, status, services(name)")
      .eq("id", data.appointmentId)
      .single();
    if (error || !appointment) throw new Error("Agendamento não encontrado.");
    const remaining = appointment.total_cents - appointment.paid_cents;
    if (remaining <= 0) throw new Error("Este agendamento já está pago.");

    if (appointment.status === "cancelled" || appointment.status === "pending") throw new Error("Este agendamento não está disponível para pagamento de saldo.");
    const { data: payments, error: claimError } = await supabase.rpc("claim_balance_checkout", { _appointment: appointment.id });
    const payment = payments?.[0];
    if (claimError || !payment) throw new Error(claimError?.message ?? "Não foi possível iniciar o pagamento.");
    const url = await preparePayment(payment, `Saldo restante — ${appointment.services?.name ?? "Serviço"}`, `${origin}/appointments`, origin, typeof context.claims.email === "string" ? context.claims.email : undefined);
    return { url };
  });

export const checkPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { appointmentId: string }) => z.object({ appointmentId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: appointment, error } = await context.supabase
      .from("appointments")
      .select("id, status, paid_cents, total_cents")
      .eq("id", data.appointmentId)
      .single();
    if (error) throw error;
    return appointment ?? null;
  });
