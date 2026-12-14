import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/PasswordInput";
import { useServerFn } from "@tanstack/react-start";
import { changeMyPassword } from "@/lib/account.functions";
import { Avatar, uploadAvatar } from "@/lib/avatars";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "Meu perfil — Salão Naylza Reis" },
      { name: "description", content: "Atualize seus dados pessoais e de contato." },
      { property: "og:title", content: "Meu perfil — Salão Naylza Reis" },
      { property: "og:description", content: "Atualize seus dados pessoais e de contato." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const { data } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userData.user.id)
        .maybeSingle();
      if (error) throw error;
      return data ?? { id: userData.user.id, full_name: "", phone: "", email: userData.user.email ?? "", avatar_url: "" };
    },
  });

  useEffect(() => {
    if (!data) return;
    setFullName(data.full_name ?? "");
    setPhone(data.phone ?? "");
    setEmail(data.email ?? "");
  }, [data]);

  async function save() {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast.error("Informe um e-mail válido."); return; }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: userData.user.id, full_name: fullName, phone, email });
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar.");
      return;
    }
    toast.success("Dados atualizados.");
    queryClient.invalidateQueries({ queryKey: ["profile"] });
    queryClient.invalidateQueries({ queryKey: ["my-phone"] });
  }

  async function changePhoto(file: File | undefined) {
    if (!file || !data) return;
    if (!file.type.startsWith("image/")) { toast.error("Escolha uma foto."); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("A foto pode ter até 5 MB."); return; }
    setUploading(true);
    try {
      const path = await uploadAvatar(file, data.id);
      const { error } = await supabase.from("profiles").update({ avatar_url: path }).eq("id", data.id);
      if (error) throw error;
      if (data.avatar_url) void supabase.storage.from("avatars").remove([data.avatar_url]);
      toast.success("Foto atualizada.");
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    } catch {
      toast.error("Não foi possível enviar a foto.");
    } finally {
      setUploading(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) { toast.error("Não foi possível sair. Tente novamente."); return; }
    await queryClient.cancelQueries();
    queryClient.clear();
    navigate({ to: "/entrar", replace: true });
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-4xl">Meu perfil</h1>
        <p className="mt-1 text-muted-foreground">Altere seu nome, foto e dados de contato aqui.</p>
      </div>

      <div className="surface-card space-y-4 p-6">
        <div className="flex items-center gap-4">
          <Avatar path={data?.avatar_url} alt="Sua foto" className="size-20" />
          <div className="space-y-1">
            <Label htmlFor="foto" className="inline-flex cursor-pointer rounded-md border border-input px-3 py-2 text-sm">
              {uploading ? "Enviando…" : data?.avatar_url ? "Trocar foto" : "Colocar foto"}
            </Label>
            <input id="foto" type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={(e) => { void changePhoto(e.target.files?.[0]); e.target.value = ""; }} />
            <p className="text-xs text-muted-foreground">Ajuda o salão a saber quem é você.</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="nome">Nome do perfil</Label>
          <Input id="nome" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-describedby="nome-ajuda" />
          <p id="nome-ajuda" className="text-xs text-muted-foreground">Para trocar seu nome, edite este campo e clique em Salvar alterações.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tel">Telefone</Label>
          <Input
            id="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(00) 00000-0000"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mail">E-mail de contato</Label>
          <Input id="mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <p className="text-xs text-muted-foreground">Este campo não altera o e-mail usado para entrar.</p>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Button disabled={saving} onClick={save}>
            {saving ? "Salvando…" : "Salvar alterações"}
          </Button>
          <Button variant="outline" onClick={signOut}>
            Sair
          </Button>
        </div>
      </div>

      <ChangePassword />
    </div>
  );
}

function ChangePassword() {
  const [pwd, setPwd] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const changePwd = useServerFn(changeMyPassword);

  async function change() {
    if (pwd.length < 6) {
      toast.error("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (pwd !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }
    setBusy(true);
    try {
      await changePwd({ data: { password: pwd } });
    } catch (e) {
      setBusy(false);
      toast.error(e instanceof Error && e.message ? e.message : "Não foi possível trocar a senha.");
      return;
    }
    setBusy(false);
    setPwd("");
    setConfirm("");
    toast.success("Senha alterada.");
  }

  return (
    <div className="surface-card space-y-4 p-6">
      <h2 className="font-display text-2xl">Trocar senha</h2>
      <div className="space-y-1.5">
        <Label htmlFor="new-pwd">Nova senha</Label>
        <PasswordInput id="new-pwd" value={pwd} onChange={(e) => setPwd(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="conf-pwd">Confirmar nova senha</Label>
        <PasswordInput
          id="conf-pwd"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      <Button disabled={busy} onClick={change}>
        {busy ? "Salvando…" : "Trocar senha"}
      </Button>
    </div>
  );
}
