import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { SalonLogoIcon } from "@/lib/logo-icons";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/PasswordInput";
import { SALON_NAME } from "@/lib/salon";
import { useServerFn } from "@tanstack/react-start";
import { phonePasswordAuth } from "@/lib/phone-auth.functions";
import { normalizeLoginPhone } from "@/lib/phone-auth";

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar — Salão Naylza Reis" },
      {
        name: "description",
        content:
          "Entre com telefone e senha para agendar horários no Salão Naylza Reis.",
      },
      { property: "og:title", content: "Entrar — Salão Naylza Reis" },
      {
        property: "og:description",
        content: "Agende cortes, coloração e maquiagem no Salão Naylza Reis.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [legacyEmail, setLegacyEmail] = useState(false);
  const [help, setHelp] = useState(false);
  const phoneAuth = useServerFn(phonePasswordAuth);
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    const savedPhone = localStorage.getItem("naylza.remember.phone");
    const savedEmail = localStorage.getItem("naylza.remember.email");
    if (savedPhone) {
      setPhone(savedPhone);
      setRemember(true);
    } else if (savedEmail) {
      setEmail(savedEmail);
      setLegacyEmail(true);
      setRemember(true);
    }
  }, []);

  useEffect(() => {
    if (/type=recovery/.test(window.location.hash)) {
      window.location.replace(`/reset-password${window.location.hash}`);
      return;
    }
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const validEmail = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  function rememberIdentity() {
    localStorage.removeItem("naylza.remember.email");
    localStorage.removeItem("naylza.remember.phone");
    if (remember) localStorage.setItem(legacyEmail ? "naylza.remember.email" : "naylza.remember.phone", legacyEmail ? email.trim() : normalizeLoginPhone(phone) ?? phone);
  }
  async function handleSignIn() {
    if (!(legacyEmail ? validEmail() : normalizeLoginPhone(phone)) || !password) { toast.error(legacyEmail ? "Informe e-mail e senha." : "Informe telefone com DDD e senha."); return; }
    setLoading(true);
    try {
      if (legacyEmail) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw new Error("Não foi possível entrar. Verifique e-mail e senha.");
      } else {
        const session = await phoneAuth({ data: { mode: "signin", phone, password } });
        const { error } = await supabase.auth.setSession(session);
        if (error) throw new Error("Não foi possível entrar. Tente novamente.");
      }
      rememberIdentity();
      await navigate({ to: "/dashboard", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot() {
    if (!legacyEmail) { setHelp(true); return; }
    if (!validEmail()) {
      toast.error("Digite seu e-mail no campo acima.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível enviar o e-mail.");
      return;
    }
    toast.success("Enviamos um link para criar uma nova senha no seu e-mail.");
  }

  async function handleSignUp() {
    if (name.trim().length < 2 || !normalizeLoginPhone(phone) || password.length < 6 || password.length > 72) { toast.error("Informe nome, telefone com DDD e senha entre 6 e 72 caracteres."); return; }
    setLoading(true);
    try {
      const session = await phoneAuth({ data: { mode: "signup", phone, password, name: name.trim() } });
      const { error } = await supabase.auth.setSession(session);
      if (error) throw new Error("Conta criada, mas não foi possível entrar. Tente entrar com telefone e senha.");
      rememberIdentity();
      toast.success("Conta criada! Bem-vinda ao salão.");
      await navigate({ to: "/dashboard", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar a conta.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="relative hidden flex-col justify-between bg-hero p-12 text-primary-foreground dark:text-white md:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center overflow-hidden rounded-full border border-border bg-white shadow-sm">
            <SalonLogoIcon className="size-5" />
          </span>
          <span className="font-display text-xl">{SALON_NAME}</span>
        </div>
        <div>
          <h1 className="font-display text-5xl leading-tight">
            Beleza com hora marcada,
            <br />
            do seu jeito.
          </h1>
          <p className="mt-4 max-w-sm text-sm text-primary-foreground/80 dark:text-white/80">
            Escolha o serviço, a profissional e o horário. Confira na reserva as condições de
            pagamento do seu atendimento.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/60 dark:text-white/60">Agenda online · Salão {SALON_NAME}</p>
      </div>

      <div className="flex items-center justify-center bg-soft px-5 py-12">
        <div className="w-full max-w-sm surface-card p-7">
          <div className="mb-6 flex items-center gap-2 text-primary md:hidden">
            <Sparkles className="size-5" />
            <span className="font-display text-xl">{SALON_NAME}</span>
          </div>
          <h2 className="font-display text-3xl">Entrar ou criar conta</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {legacyEmail ? "Acesse sua conta antiga com e-mail." : "Use seu telefone e senha para acessar sua agenda."}
          </p>

          <form
            className="mt-6 space-y-4"
            autoComplete="on"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSignIn();
            }}
          >
            {!legacyEmail && <div className="space-y-1.5">
              <Label htmlFor="name">Nome (para nova conta)</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome completo"
              />
            </div>}
            {legacyEmail ? <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                name="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
              />
            </div> : <div className="space-y-1.5">
              <Label htmlFor="phone">Telefone com DDD</Label>
              <Input id="phone" type="tel" name="phone" autoComplete="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(13) 99999-9999" />
            </div>}
            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="size-4 accent-primary"
              />
              {legacyEmail ? "Lembrar meu e-mail" : "Lembrar meu telefone"}
            </label>
            <Button type="submit" className="w-full" disabled={loading}>
              Entrar
            </Button>
            {!legacyEmail && <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={handleSignUp}
            >
              Criar conta
            </Button>}
            <Button
              type="button"
              variant="link"
              onClick={handleForgot}
              disabled={loading}
              className="w-full"
            >
              Esqueci minha senha
            </Button>
            {help && !legacyEmail && <p role="status" className="text-sm text-muted-foreground">Peça à administradora do salão para redefinir sua senha. A entrada por telefone não envia recuperação por e-mail ou SMS.</p>}
            <Button type="button" variant="link" className="h-auto w-full whitespace-normal" disabled={loading} onClick={() => { setLegacyEmail((value) => !value); setHelp(false); }}>
              {legacyEmail ? "Entrar com telefone" : "Minha conta antiga usa e-mail"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
