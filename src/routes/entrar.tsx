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

export const Route = createFileRoute("/entrar")({
  head: () => ({
    meta: [
      { title: "Entrar — Salão Naylza Reis" },
      {
        name: "description",
        content:
          "Acesse sua conta para agendar horários no Salão Naylza Reis.",
      },
      { property: "og:title", content: "Entrar — Salão Naylza Reis" },
      {
        property: "og:description",
        content: "Agende cortes, coloração e maquiagem no Salão Naylza Reis.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("naylza.remember.email");
    if (saved) {
      setEmail(saved);
      setRemember(true);
    }
  }, []);

  useEffect(() => {
    if (/type=recovery/.test(window.location.hash)) {
      window.location.replace(`/reset-password${window.location.hash}`);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const validEmail = () => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  async function handleSignIn() {
    if (!validEmail() || !password) { toast.error("Informe e-mail e senha."); return; }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível entrar. Verifique e-mail e senha.");
      return;
    }
    if (remember) localStorage.setItem("naylza.remember.email", email);
    else localStorage.removeItem("naylza.remember.email");
    navigate({ to: "/dashboard", replace: true });
  }

  async function handleForgot() {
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
    if (name.trim().length < 2 || !validEmail() || password.length < 6) { toast.error("Informe nome, e-mail válido e senha com pelo menos 6 caracteres."); return; }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: name },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data.session) { toast.success("Conta criada. Confira seu e-mail para confirmar o acesso."); return; }
    toast.success("Conta criada! Bem-vinda ao salão.");
    navigate({ to: "/dashboard", replace: true });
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
            Use seu e-mail para acessar sua agenda.
          </p>

          <form
            className="mt-6 space-y-4"
            autoComplete="on"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSignIn();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="name">Nome (para nova conta)</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Seu nome completo"
              />
            </div>
            <div className="space-y-1.5">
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
            </div>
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
              Lembrar meu e-mail
            </label>
            <Button type="submit" className="w-full" disabled={loading}>
              Entrar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={loading}
              onClick={handleSignUp}
            >
              Criar conta
            </Button>
            <button
              type="button"
              onClick={handleForgot}
              disabled={loading}
              className="w-full text-center text-sm text-primary underline-offset-4 hover:underline"
            >
              Esqueci minha senha
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
