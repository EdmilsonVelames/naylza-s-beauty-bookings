import { Avatar } from "@/lib/avatars";
import { AppointmentEditor } from "@/components/AppointmentEditor";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Lock, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useIsAdmin, useMyProfessional } from "@/components/AppShell";
import { buildSlots, formatBRL, formatDayLabel, hoursFor, sameDayRange, toIsoSlot } from "@/lib/salon";
import { DayOffToggle, MonthCalendar, ProHoursEditor, WeeklyOffEditor } from "@/components/ScheduleTools";
import { useSalonSettings, DEFAULT_HOURS } from "@/hooks/useSalonSettings";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/schedule")({
  head: () => ({
    meta: [
      { title: "Agenda do salão — Naylza Reis" },
      { name: "description", content: "Gerencie a agenda das profissionais do salão." },
      { property: "og:title", content: "Agenda do salão — Naylza Reis" },
      { property: "og:description", content: "Gerencie a agenda das profissionais do salão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminSchedule,
});

function AdminSchedule() {
  const queryClient = useQueryClient();
  const { data: isAdmin, isLoading: loadingAdmin } = useIsAdmin();
  const { data: myPro, isLoading: loadingPro } = useMyProfessional();
  const loadingRole = loadingAdmin || loadingPro;
  const days = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        d.setDate(d.getDate() + i);
        return d;
      }),
    [],
  );
  const [day, setDay] = useState(days[0]!);
  const { data: hoursSettings } = useSalonSettings();
  const [professionalId, setProfessionalId] = useState<string>("");

  const { data: allProfessionals } = useQuery({
    queryKey: ["professionals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("professionals").select("id, name, specialty, active, open_time, close_time, break_start, break_end, allow_past_closing").order("name");
      if (error) throw error;
      return data;
    },
  });

  const professionals = isAdmin
    ? allProfessionals
    : (allProfessionals ?? []).filter((p) => p.id === myPro?.id);
  const activeProfessional = professionalId || professionals?.[0]?.id || "";
  const activePro = (professionals ?? []).find((p) => p.id === activeProfessional);
  const slots = buildSlots(
    hoursFor(activePro, {
      open_time: hoursSettings?.open_time ?? DEFAULT_HOURS.open_time,
      close_time: hoursSettings?.close_time ?? DEFAULT_HOURS.close_time,
      slot_minutes: hoursSettings?.slot_minutes ?? DEFAULT_HOURS.slot_minutes,
      break_start: hoursSettings?.break_start ?? DEFAULT_HOURS.break_start,
      break_end: hoursSettings?.break_end ?? DEFAULT_HOURS.break_end,
    }),
  );

  const { data: dayData, error: dayError, isLoading: dayLoading } = useQuery({
    queryKey: ["admin-day", activeProfessional, day.toDateString()],
    enabled: Boolean(activeProfessional),
    queryFn: async () => {
      const { start, end } = sameDayRange(day);
      const [appts, blocks] = await Promise.all([
        supabase
          .from("appointments")
          .select("*, services(name)")
          .eq("professional_id", activeProfessional)
          .neq("status", "cancelled")
          .gte("starts_at", start)
          .lte("starts_at", end)
          .order("starts_at"),
        supabase
          .from("blocked_slots")
          .select("*")
          .eq("professional_id", activeProfessional)
          .gte("starts_at", start)
          .lte("starts_at", end),
      ]);
      if (appts.error) throw appts.error;
      if (blocks.error) throw blocks.error;
      const ids = [...new Set((appts.data ?? []).map((a) => a.user_id))];
      const { data: profs, error: profError } = ids.length
        ? await supabase.from("profiles").select("id, full_name, phone, email, avatar_url").in("id", ids)
        : { data: [] };
      if (profError) throw profError;
      const byId = new Map((profs ?? []).map((p) => [p.id, p]));
      return {
        appointments: (appts.data ?? []).map((a) => {
          const p = byId.get(a.user_id);
          return {
            ...a,
            clientName: a.guest_name || p?.full_name || p?.email || "Cliente",
            clientPhone: a.guest_phone || p?.phone || "",
            clientAvatar: p?.avatar_url ?? "",
          };
        }),
        blocks: blocks.data ?? [],
      };
    },
  });

  async function deleteAppointment(id: string, label: string) {
    if (!window.confirm(`Excluir o agendamento de ${label}? Os pagamentos ligados a ele também serão apagados.`)) return;
    const { error: paymentError } = await supabase.from("payments").delete().eq("appointment_id", id);
    if (paymentError) { toast.error("Não foi possível excluir os pagamentos deste agendamento."); return; }
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) {
      toast.error("Não foi possível excluir.");
      return;
    }
    toast.success("Agendamento excluído.");
    queryClient.invalidateQueries();
  }

  async function toggleBlock(time: string) {
    const iso = toIsoSlot(day, time);
    const existing = dayData?.blocks.find(
      (b) => new Date(b.starts_at).getTime() === new Date(iso).getTime(),
    );
    if (existing) {
      const { error } = await supabase.from("blocked_slots").delete().eq("id", existing.id);
      if (error) {
        toast.error("Não foi possível liberar o horário.");
        return;
      }
      toast.success("Horário liberado.");
    } else {
      const { error } = await supabase
        .from("blocked_slots")
        .insert({ professional_id: activeProfessional, starts_at: iso });
      if (error) {
        toast.error("Não foi possível bloquear o horário.");
        return;
      }
      toast.success("Horário bloqueado.");
    }
    queryClient.invalidateQueries({ queryKey: ["admin-day"] });
  }

  if (loadingRole) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (!isAdmin && !myPro) {
    return (
      <div className="surface-card p-6">
        <h1 className="font-display text-2xl">Área do salão</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Esta área é exclusiva da equipe do salão.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl">{isAdmin ? "Agenda do salão" : "Minha agenda"}</h1>
        <p className="mt-1 text-muted-foreground">Horários do dia e bloqueios por profissional.</p>
      </div>

      <PendingDeposits />
      <ConfirmedList professionals={professionals ?? []} onDelete={isAdmin ? deleteAppointment : undefined} />

      <h2 className="font-display text-2xl">Horários por profissional</h2>
      <div className="flex flex-wrap gap-2">
        {(professionals ?? []).map((p) => (
          <button
            key={p.id}
            onClick={() => setProfessionalId(p.id)}
            className={cn(
              "rounded-full border border-border px-4 py-1.5 text-sm",
              activeProfessional === p.id
                ? "bg-primary text-primary-foreground border-transparent"
                : "bg-card",
            )}
          >
            {p.name}
          </button>
        ))}
      </div>

      {activePro ? <ProHoursEditor professional={activePro} /> : null}
      {activePro ? <WeeklyOffEditor professionalId={activePro.id} /> : null}

      <MonthCalendar professionalId={activeProfessional} day={day} onSelect={setDay} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-xl capitalize">{formatDayLabel(day)}</p>
        {activeProfessional ? <DayOffToggle professionalId={activeProfessional} day={day} appointmentsCount={dayData?.appointments.length ?? 0} /> : null}
      </div>

      {dayError ? <p role="alert" className="text-destructive">Não foi possível carregar a agenda deste dia. Atualize a página.</p> : null}
      <section className="space-y-3">
        <h2 className="font-display text-2xl">Horários</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {slots.map((h) => {
            const ts = new Date(toIsoSlot(day, h)).getTime();
            const booked = dayData?.appointments.some(
              (a) => new Date(a.starts_at).getTime() === ts,
            );
            const blocked = dayData?.blocks.some((b) => new Date(b.starts_at).getTime() === ts);
            return (
              <button
                key={h}
                disabled={booked || dayLoading || Boolean(dayError)}
                onClick={() => toggleBlock(h)}
                className={cn(
                  "rounded-lg border border-border bg-card py-2.5 text-sm",
                  booked && "cursor-not-allowed bg-secondary opacity-70",
                  blocked && "bg-muted text-muted-foreground line-through",
                )}
              >
                <span className="inline-flex items-center gap-1">
                  {blocked ? <Lock className="size-3" /> : null}
                  {h}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Toque em um horário livre para bloquear ou liberar. Horários com cliente não podem ser
          bloqueados.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl">Agendamentos do dia</h2>
        {(dayData?.appointments ?? []).length === 0 ? (
          <p className="surface-card p-5 text-sm text-muted-foreground">
            Nenhum cliente marcado nesta data.
          </p>
        ) : (
          <ul className="space-y-3">
            {dayData?.appointments.map((a) => (
              <li key={a.id} className="surface-card flex flex-wrap items-center gap-3 p-4">
                <span className="font-display text-xl">
                  {new Date(a.starts_at).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <Avatar path={a.clientAvatar} alt={`Foto de ${a.clientName}`} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {a.services?.name}
                    {a.format_name ? <span className="text-muted-foreground"> · Formato: {a.format_name}</span> : null}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {a.clientName}
                    {a.clientPhone ? ` · ${a.clientPhone}` : " · sem telefone"}
                  </p>
                </div>
                <span className="text-sm text-muted-foreground">
                  Pago {formatBRL(a.paid_cents)} de {formatBRL(a.total_cents)}
                </span>
                {isAdmin ? (
                  <AppointmentEditor appointment={a} />
                ) : null}
                {isAdmin ? (
                  <Button size="icon" variant="ghost" aria-label="Excluir agendamento" onClick={() => deleteAppointment(a.id, a.clientName)}>
                    <Trash2 className="size-4" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ConfirmedList({
  professionals,
  onDelete,
}: {
  professionals: { id: string; name: string }[];
  onDelete?: ((id: string, label: string) => void) | undefined;
}) {
  const [pro, setPro] = useState("");
  const { data = [], isLoading, error: confirmedError } = useQuery({
    queryKey: ["admin-confirmed"],
    queryFn: async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const [appts, profs] = await Promise.all([
        supabase
          .from("appointments")
          .select("id, user_id, service_id, professional_id, starts_at, total_cents, paid_cents, status, format_name, guest_name, guest_phone, services(name, duration_min), professionals(name)")
          .in("status", ["confirmed", "paid"])
          .gte("starts_at", start.toISOString())
          .order("starts_at"),
        supabase.from("profiles").select("id, full_name, phone, email, avatar_url"),
      ]);
      if (appts.error) throw appts.error;
      if (profs.error) throw profs.error;
      const byId = new Map((profs.data ?? []).map((p) => [p.id, p]));
      return (appts.data ?? []).map((a) => ({ ...a, client: byId.get(a.user_id) }));
    },
  });

  const rows = pro ? data.filter((a) => a.professional_id === pro) : data;
  const groups = new Map<string, typeof rows>();
  for (const a of rows) {
    const k = new Date(a.starts_at).toDateString();
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  const todayKey = new Date().toDateString();
  const chip = (active: boolean) =>
    cn(
      "rounded-full border border-border px-4 py-1.5 text-sm",
      active ? "bg-primary text-primary-foreground border-transparent" : "bg-card",
    );

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-2xl">Agendamentos confirmados</h2>
        <p className="text-sm text-muted-foreground">
          Todos os próximos atendimentos com sinal pago, de hoje em diante.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={chip(pro === "")} onClick={() => setPro("")}>
          Todas ({data.length})
        </button>
        {professionals.map((p) => (
          <button key={p.id} className={chip(pro === p.id)} onClick={() => setPro(p.id)}>
            {p.name} ({data.filter((a) => a.professional_id === p.id).length})
          </button>
        ))}
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : confirmedError ? (
        <p role="alert" className="text-destructive">Não foi possível carregar os agendamentos confirmados.</p>
      ) : rows.length === 0 ? (
        <p className="surface-card p-5 text-sm text-muted-foreground">Nenhum agendamento confirmado.</p>
      ) : (
        <div className="max-h-[560px] space-y-4 overflow-y-auto pr-1">
          {[...groups.entries()].map(([k, list]) => (
            <div key={k} className="space-y-2">
              <p className="sticky top-0 z-10 bg-background py-1 text-sm font-semibold capitalize">
                {k === todayKey ? "Hoje" : formatDayLabel(new Date(k))} · {list.length}
              </p>
              <ul className="space-y-2">
                {list.map((a) => {
                  const rest = a.total_cents - a.paid_cents;
                  return (
                    <li key={a.id} className="surface-card flex flex-wrap items-center gap-3 p-3">
                      <span className="font-display text-xl">
                        {new Date(a.starts_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <Avatar path={a.client?.avatar_url} alt={`Foto de ${a.guest_name || a.client?.full_name || "cliente"}`} className="size-10" />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {a.services?.name}
                          {a.format_name ? <span className="text-muted-foreground"> · Formato: {a.format_name}</span> : null}{" "}
                          <span className="text-muted-foreground">· {a.professionals?.name}</span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {a.guest_name || a.client?.full_name || a.client?.email || "Cliente"}
                          {a.guest_phone || a.client?.phone ? ` · ${a.guest_phone || a.client?.phone}` : ""}
                        </p>
                      </div>
                      <span className={cn("text-sm", rest > 0 ? "text-muted-foreground" : "text-primary")}>
                        {rest > 0 ? `Falta ${formatBRL(rest)}` : "Totalmente pago"}
                      </span>
                      {onDelete ? (
                        <AppointmentEditor appointment={a} />
                      ) : null}
                      {onDelete ? (
                        <Button size="icon" variant="ghost" aria-label="Excluir agendamento" onClick={() => onDelete(a.id, a.guest_name || a.client?.full_name || "Cliente")}>
                          <Trash2 className="size-4" />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const MANUAL_METHODS: Record<string, string> = {
  pix_salao: "Pix direto",
  dinheiro: "Dinheiro",
  maquininha_credito: "Maquininha crédito",
  maquininha_debito: "Maquininha débito",
};

export function PendingDeposits() {
  const qc = useQueryClient();
  const { data: isAdmin } = useIsAdmin();
  const [method, setMethod] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const { data = [] } = useQuery({
    queryKey: ["admin-pending"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const [appts, profs] = await Promise.all([
        supabase
          .from("appointments")
          .select("id, user_id, service_id, professional_id, starts_at, total_cents, paid_cents, guest_name, format_name, services(name), professionals(name)")
          .eq("status", "pending")
          .gte("starts_at", new Date().toISOString())
          .order("starts_at"),
        supabase.from("profiles").select("id, full_name, phone, email, avatar_url"),
      ]);
      if (appts.error) throw appts.error;
      if (profs.error) throw profs.error;
      const byId = new Map((profs.data ?? []).map((p) => [p.id, p]));
      return (appts.data ?? []).map((a) => ({ ...a, client: byId.get(a.user_id) }));
    },
  });

  async function confirm(id: string) {
    setBusyId(id);
    const { error } = await supabase.rpc("confirm_deposit_manual", {
      _appointment_id: id,
      _method: method[id] ?? "pix_salao",
    });
    setBusyId("");
    if (error) {
      toast.error("Não foi possível confirmar.");
      return;
    }
    toast.success("Sinal recebido — agendamento confirmado.");
    qc.invalidateQueries();
  }

  if (!data.length) return null;
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-2xl">Aguardando sinal</h2>
        <p className="text-sm text-muted-foreground">
          Recebeu o sinal direto (Pix, dinheiro ou maquininha)? Confirme aqui para garantir o horário.
        </p>
      </div>
      <ul className="space-y-2">
        {data.map((a) => (
          <li key={a.id} className="surface-card flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium">
                {a.services?.name}
                {a.format_name ? <span className="text-muted-foreground"> · Formato: {a.format_name}</span> : null}{" "}
                <span className="text-muted-foreground">· {a.professionals?.name}</span>
              </p>
              <p className="text-sm text-muted-foreground">
                {new Date(a.starts_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} ·{" "}
                {a.guest_name || a.client?.full_name || a.client?.email || "Cliente"} · Total {formatBRL(a.total_cents)}
              </p>
            </div>
            <select
              className="rounded-md border border-border bg-card px-2 py-1.5 text-sm"
              value={method[a.id] ?? "pix_salao"}
              onChange={(e) => setMethod({ ...method, [a.id]: e.target.value })}
            >
              {Object.entries(MANUAL_METHODS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            {isAdmin ? <AppointmentEditor appointment={a} /> : null}
            <Button size="sm" disabled={busyId === a.id} onClick={() => confirm(a.id)}>
              Confirmar sinal recebido
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
