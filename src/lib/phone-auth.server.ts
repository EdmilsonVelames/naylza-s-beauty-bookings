import { createClient } from "@supabase/supabase-js";
import { getRequest } from "@tanstack/react-start/server";
import { normalizeLoginPhone, phoneLoginEmail } from "./phone-auth";

const loginError = "Não foi possível entrar. Confira telefone e senha. Se precisar, peça ajuda à administradora.";

export async function authenticatePhone(input: { phone: string; password: string; mode: "signin" | "signup"; name?: string }) {
  const phone = normalizeLoginPhone(input.phone);
  if (!phone) throw new Error("Informe um telefone válido com DDD.");
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("A entrada está indisponível. Tente novamente mais tarde.");

  // Resolving a credential is privileged. Never return profile data to an unauthenticated caller.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const request = getRequest();
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-real-ip") ?? "unknown";
  const hash = async (value: string) => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  };
  for (const [identity, limit] of [[`phone:${phone}`, 10], [`ip:${ip}`, 60]] as const) {
    const { data: allowed, error } = await supabaseAdmin.rpc("claim_phone_auth_attempt", { _key: await hash(identity), _limit: limit });
    if (error) throw new Error("A entrada está indisponível. Tente novamente mais tarde.");
    if (!allowed) throw new Error("Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.");
  }
  const { data: profiles, error: lookupError } = await supabaseAdmin.rpc("phone_profile_ids", { _phone: phone });
  if (lookupError) throw new Error(loginError);

  const auth = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (target, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("authorization") === `Bearer ${key}`) headers.delete("authorization");
      headers.set("apikey", key);
      return fetch(target, { ...init, headers });
    } },
  });

  if (input.mode === "signup") {
    if (profiles?.length) throw new Error("Não foi possível criar a conta com este telefone. Se já tem cadastro, entre ou peça ajuda à administradora.");
    const { data, error } = await auth.auth.signUp({
      email: phoneLoginEmail(phone), password: input.password,
      options: { data: { full_name: input.name ?? "", phone } },
    });
    if (error || !data.session) throw new Error("Não foi possível criar a conta. Confira os dados e use uma senha mais forte; se já tem cadastro, peça ajuda à administradora.");
    return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
  }

  if ((profiles?.length ?? 0) > 1) throw new Error(loginError);
  let email = phoneLoginEmail(phone);
  const profile = profiles?.[0];
  if (profile) {
    const { data, error } = await supabaseAdmin.auth.admin.getUserById(profile.id);
    if (error || !data.user.email) throw new Error(loginError);
    email = data.user.email;
  }
  const { data, error } = await auth.auth.signInWithPassword({ email, password: input.password });
  if (error || !data.session || !profile || data.user.id !== profile.id) throw new Error(loginError);
  return { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
}