import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { formatBRL } from '@/lib/salon';
import { parseAppointmentTotal } from '@/lib/appointment-edit';

type Appointment = { id: string; professional_id: string; service_id: string; total_cents: number; paid_cents: number; format_name: string };

export function AppointmentEditor({ appointment }: { appointment: Appointment }) {
  const [open, setOpen] = useState(false);
  return <><Button size="sm" variant="outline" onClick={() => setOpen(true)}>Editar atendimento</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      {open ? <EditorForm appointment={appointment} onClose={() => setOpen(false)} /> : null}
    </Dialog></>;
}

function EditorForm({ appointment: a, onClose }: { appointment: Appointment; onClose: () => void }) {
  const qc = useQueryClient();
  const [serviceId, setServiceId] = useState(a.service_id);
  const [total, setTotal] = useState((a.total_cents / 100).toFixed(2).replace('.', ','));
  const [format, setFormat] = useState(a.format_name);
  const { data: options, isPending, error } = useQuery({
    queryKey: ['appointment-edit-options', a.professional_id, a.service_id],
    queryFn: async () => {
      const [services, links, formats] = await Promise.all([
        supabase.from('services').select('id, name, active, price_cents').order('name'),
        supabase.from('professional_services').select('service_id').eq('professional_id', a.professional_id),
        supabase.from('service_formats').select('service_id, name').order('position'),
      ]);
      if (services.error) throw services.error;
      if (links.error) throw links.error;
      if (formats.error) throw formats.error;
      const ids = new Set(links.data.map((link) => link.service_id));
      return { services: services.data.filter((s) => s.id === a.service_id || (s.active && ids.has(s.id))), formats: formats.data };
    },
  });
  const mutation = useMutation({
    mutationFn: async () => {
      const cents = parseAppointmentTotal(total, a.paid_cents);
      const { error: saveError } = await supabase.rpc('edit_appointment', { _appointment: a.id, _service: serviceId, _total: cents, _format: format });
      if (saveError) throw new Error(saveError.message);
    },
    onSuccess: async () => { await qc.invalidateQueries(); toast.success('Atendimento atualizado.'); onClose(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar o atendimento.'),
  });
  const formats = options?.formats.filter((f) => f.service_id === serviceId) ?? [];
  return <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-[calc(100%_-_2rem)] sm:max-w-lg">
    <DialogTitle>Editar atendimento</DialogTitle>
    <DialogDescription>Corrija o procedimento realizado e o valor total. A data, a profissional e os pagamentos recebidos serão mantidos.</DialogDescription>
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); mutation.mutate(); }}>
      <div className="space-y-2"><Label htmlFor={`procedure-${a.id}`}>Procedimento realizado</Label>
        <select id={`procedure-${a.id}`} className="w-full rounded-md border border-input bg-background p-2" value={serviceId} disabled={isPending || Boolean(error) || mutation.isPending} onChange={(e) => { setServiceId(e.target.value); setFormat(''); }}>
          {options?.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      {formats.length ? <div className="space-y-2"><Label htmlFor={`format-${a.id}`}>Formato realizado</Label><select id={`format-${a.id}`} className="w-full rounded-md border border-input bg-background p-2" value={format} disabled={mutation.isPending} onChange={(e) => setFormat(e.target.value)}><option value="">Sem formato</option>{formats.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}</select></div> : null}
      <div className="space-y-2"><Label htmlFor={`total-${a.id}`}>Valor total (R$)</Label><Input id={`total-${a.id}`} inputMode="decimal" value={total} disabled={mutation.isPending} onChange={(e) => setTotal(e.target.value)} />
        <p className="text-sm text-muted-foreground">Já pago: {formatBRL(a.paid_cents)}. A troca do procedimento não altera o valor automaticamente.</p></div>
      {error ? <p role="alert" className="text-destructive">Não foi possível carregar os procedimentos. Feche e tente novamente.</p> : null}
      {mutation.error ? <p role="alert" className="text-destructive">{mutation.error.message}</p> : null}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancelar</Button><Button type="submit" disabled={isPending || Boolean(error) || mutation.isPending}>{mutation.isPending ? 'Salvando…' : 'Salvar atendimento'}</Button></div>
    </form>
  </DialogContent>;
}