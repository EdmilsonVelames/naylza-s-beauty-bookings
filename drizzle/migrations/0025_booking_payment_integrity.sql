ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS checkout_key uuid;
CREATE UNIQUE INDEX IF NOT EXISTS appointments_checkout_key ON public.appointments(checkout_key) WHERE checkout_key IS NOT NULL;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS checkout_url text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS processing_started_at timestamptz;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS reconciliation_required boolean NOT NULL DEFAULT false;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS reminder_claimed_at timestamptz;

CREATE OR REPLACE FUNCTION public.booking_available(_professional uuid, _service uuid, _start timestamptz, _exclude uuid DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE p record; s record; h record; d date; t time; finish timestamptz; op time; cl time; bs time; be time;
BEGIN
 SELECT * INTO p FROM professionals WHERE id=_professional AND active;
 SELECT * INTO s FROM services WHERE id=_service AND active;
 SELECT * INTO h FROM salon_settings LIMIT 1;
 IF p IS NULL OR s IS NULL OR s.duration_min <= 0 OR _start IS NULL OR _start < now() THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM professional_services WHERE professional_id=p.id AND service_id=s.id) THEN RETURN false; END IF;
 d:=(_start AT TIME ZONE 'America/Sao_Paulo')::date; t:=(_start AT TIME ZONE 'America/Sao_Paulo')::time;
 IF EXISTS(SELECT 1 FROM professional_days_off WHERE professional_id=p.id AND day=d) OR
 (EXISTS(SELECT 1 FROM professional_weekly_off WHERE professional_id=p.id AND weekday=extract(dow FROM d)) AND NOT EXISTS(SELECT 1 FROM professional_days_on WHERE professional_id=p.id AND day=d)) THEN RETURN false; END IF;
 op:=coalesce(nullif(p.open_time,''),h.open_time,'09:00')::time; cl:=coalesce(nullif(p.close_time,''),h.close_time,'19:00')::time;
 bs:=nullif(CASE WHEN nullif(p.open_time,'') IS NOT NULL THEN p.break_start ELSE h.break_start END,'')::time;
 be:=nullif(CASE WHEN nullif(p.open_time,'') IS NOT NULL THEN p.break_end ELSE h.break_end END,'')::time;
 finish:=_start+make_interval(mins=>s.duration_min);
 IF t<op OR t>=cl THEN RETURN false; END IF;
 IF NOT coalesce(p.allow_past_closing,h.allow_past_closing,true) AND finish>((d+cl) AT TIME ZONE 'America/Sao_Paulo') THEN RETURN false; END IF;
 IF bs IS NOT NULL AND be IS NOT NULL AND _start<((d+be) AT TIME ZONE 'America/Sao_Paulo') AND finish>((d+bs) AT TIME ZONE 'America/Sao_Paulo') THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM appointments a JOIN services x ON x.id=a.service_id WHERE a.professional_id=p.id AND a.id IS DISTINCT FROM _exclude AND a.status<>'cancelled' AND (a.status<>'pending' OR a.created_at>now()-interval '20 minutes') AND a.starts_at<finish AND a.starts_at+make_interval(mins=>x.duration_min)>_start) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM blocked_slots b WHERE b.professional_id=p.id AND b.starts_at<finish AND b.starts_at+make_interval(mins=>coalesce(h.slot_minutes,30))>_start) THEN RETURN false; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.booking_available(uuid,uuid,timestamptz,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.booking_available(uuid,uuid,timestamptz,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.booking_busy(_professional uuid,_from timestamptz,_to timestamptz)
RETURNS TABLE(starts_at timestamptz,ends_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.starts_at,a.starts_at+make_interval(mins=>s.duration_min) FROM appointments a JOIN services s ON s.id=a.service_id
 WHERE a.professional_id=_professional AND a.status<>'cancelled' AND (a.status<>'pending' OR a.created_at>now()-interval '20 minutes') AND a.starts_at<_to AND a.starts_at+make_interval(mins=>s.duration_min)>_from AND _to>_from AND _to-_from<=interval '32 days'
 UNION ALL
 SELECT b.starts_at,b.starts_at+make_interval(mins=>coalesce((SELECT slot_minutes FROM salon_settings LIMIT 1),30)) FROM blocked_slots b WHERE b.professional_id=_professional AND b.starts_at<_to AND b.starts_at+make_interval(mins=>coalesce((SELECT slot_minutes FROM salon_settings LIMIT 1),30))>_from AND _to>_from AND _to-_from<=interval '32 days'
$$;
REVOKE ALL ON FUNCTION public.booking_busy(uuid,timestamptz,timestamptz) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.booking_busy(uuid,timestamptz,timestamptz) TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_reservation_integrity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cp record; quantity integer; used integer;
BEGIN
 IF NEW.status='cancelled' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND NEW.starts_at=OLD.starts_at AND NEW.professional_id=OLD.professional_id AND NEW.service_id=OLD.service_id AND NEW.client_package_id IS NOT DISTINCT FROM OLD.client_package_id AND OLD.status<>'cancelled' THEN RETURN NEW; END IF;
 PERFORM 1 FROM professionals WHERE id=NEW.professional_id FOR UPDATE;
 IF NEW.client_package_id IS NOT NULL THEN
  SELECT * INTO cp FROM client_packages WHERE id=NEW.client_package_id FOR UPDATE;
  IF cp IS NULL OR cp.user_id<>NEW.user_id OR NEW.starts_at<cp.starts_at OR NEW.starts_at>=cp.expires_at THEN RAISE EXCEPTION 'Pacote fora da validade para esta data.'; END IF;
  SELECT coalesce((cp.quantities->>NEW.service_id::text)::integer,pi.quantity) INTO quantity FROM package_items pi WHERE pi.package_service_id=cp.package_service_id AND pi.service_id=NEW.service_id;
  SELECT count(*) INTO used FROM appointments WHERE client_package_id=cp.id AND service_id=NEW.service_id AND status<>'cancelled' AND id<>NEW.id;
  IF quantity IS NULL OR used>=quantity THEN RAISE EXCEPTION 'Não há sessões disponíveis neste pacote.'; END IF;
 END IF;
 UPDATE appointments SET status='cancelled' WHERE professional_id=NEW.professional_id AND status='pending' AND created_at<=now()-interval '20 minutes' AND id<>NEW.id;
 IF NOT booking_available(NEW.professional_id,NEW.service_id,NEW.starts_at,NEW.id) THEN RAISE EXCEPTION 'Horário indisponível: confira profissional, expediente, folgas e reservas.' USING ERRCODE='23505'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER appointments_validate_integrity BEFORE INSERT OR UPDATE OF starts_at,professional_id,service_id,client_package_id,status ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.validate_reservation_integrity();

CREATE OR REPLACE FUNCTION public.schedule_package_followups(_appointment uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a record; cp record; it record; qty integer; used integer; remaining integer; k integer; attempt integer; made integer:=0; cursor_at timestamptz; base_at timestamptz; candidate timestamptz; ok boolean;
BEGIN
 SELECT ap.*,s.duration_min AS duration INTO a FROM appointments ap JOIN services s ON s.id=ap.service_id WHERE ap.id=_appointment;
 IF a IS NULL OR a.client_package_id IS NULL OR a.status='cancelled' THEN RETURN 0; END IF;
 IF NOT (a.user_id=auth.uid() OR has_role(auth.uid(),'admin') OR is_staff(auth.uid())) THEN RAISE EXCEPTION 'not allowed'; END IF;
 PERFORM 1 FROM professionals WHERE id=a.professional_id FOR UPDATE;
 SELECT * INTO cp FROM client_packages WHERE id=a.client_package_id FOR UPDATE;
 cursor_at:=a.starts_at+make_interval(mins=>a.duration);
 FOR it IN SELECT pi.*,s.duration_min FROM package_items pi JOIN services s ON s.id=pi.service_id WHERE pi.package_service_id=cp.package_service_id ORDER BY (pi.service_id=a.service_id) DESC,pi.interval_days,pi.service_id LOOP
  qty:=coalesce((cp.quantities->>it.service_id::text)::integer,it.quantity);
  SELECT count(*) INTO used FROM appointments WHERE client_package_id=cp.id AND service_id=it.service_id AND status<>'cancelled';
  remaining:=qty-used; base_at:=a.starts_at;
  IF it.service_id<>a.service_id AND remaining>0 AND used=0 AND cursor_at<cp.expires_at AND booking_available(a.professional_id,it.service_id,cursor_at) THEN
   INSERT INTO appointments(user_id,service_id,professional_id,starts_at,total_cents,paid_cents,payment_method,status,client_package_id,created_by) VALUES(a.user_id,it.service_id,a.professional_id,cursor_at,0,0,'pacote','confirmed',cp.id,auth.uid());
   base_at:=cursor_at; cursor_at:=cursor_at+make_interval(mins=>it.duration_min); made:=made+1; remaining:=remaining-1;
  ELSIF it.service_id<>a.service_id AND used>0 THEN
   SELECT min(starts_at) INTO base_at FROM appointments WHERE client_package_id=cp.id AND service_id=it.service_id AND status<>'cancelled';
  END IF;
  IF it.interval_days<=0 THEN CONTINUE; END IF;
  k:=1;
  WHILE remaining>0 LOOP
   candidate:=base_at+make_interval(days=>it.interval_days*k); ok:=false;
   FOR attempt IN 0..6 LOOP
    EXIT WHEN candidate>=cp.expires_at;
    IF candidate>=cp.starts_at AND booking_available(a.professional_id,it.service_id,candidate) THEN ok:=true; EXIT; END IF;
    candidate:=candidate+interval '1 day';
   END LOOP;
   EXIT WHEN candidate>=cp.expires_at;
   IF ok THEN
    INSERT INTO appointments(user_id,service_id,professional_id,starts_at,total_cents,paid_cents,payment_method,status,client_package_id,created_by) VALUES(a.user_id,it.service_id,a.professional_id,candidate,0,0,'pacote','confirmed',cp.id,auth.uid());
    made:=made+1; remaining:=remaining-1;
   END IF;
   k:=k+1;
  END LOOP;
 END LOOP;
 RETURN made;
END $$;
REVOKE ALL ON FUNCTION public.schedule_package_followups(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.schedule_package_followups(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.finalize_provider_payment(_payment uuid,_provider_id text,_status text,_amount integer,_method text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p record; a record; next_paid integer;
BEGIN
 SELECT * INTO p FROM payments WHERE id=_payment FOR UPDATE;
 IF p IS NULL THEN RAISE EXCEPTION 'payment not found'; END IF;
 SELECT * INTO a FROM appointments WHERE id=p.appointment_id FOR UPDATE;
 IF a IS NULL THEN RAISE EXCEPTION 'appointment not found'; END IF;
 IF p.status='approved' THEN RETURN; END IF;
 IF _status<>'approved' THEN UPDATE payments SET status=_status,provider_payment_id=_provider_id,payment_method=_method,updated_at=now() WHERE id=p.id; RETURN; END IF;
 IF _amount<>p.amount_cents OR _amount<=0 THEN RAISE EXCEPTION 'payment amount mismatch'; END IF;
 next_paid:=a.paid_cents+p.amount_cents;
 UPDATE payments SET status='approved',provider_payment_id=_provider_id,payment_method=_method,updated_at=now(),reconciliation_required=(a.status='cancelled' OR next_paid>a.total_cents) WHERE id=p.id;
 UPDATE appointments SET paid_cents=next_paid,status=CASE WHEN a.status='cancelled' THEN 'cancelled' WHEN next_paid>=a.total_cents THEN 'paid' ELSE 'confirmed' END,payment_method=_method WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.finalize_provider_payment(uuid,text,text,integer,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_provider_payment(uuid,text,text,integer,text) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_balance_checkout(_appointment uuid)
RETURNS SETOF public.payments LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a record; p payments;
BEGIN
 SELECT * INTO a FROM appointments WHERE id=_appointment FOR UPDATE;
 IF a IS NULL OR a.user_id<>auth.uid() THEN RAISE EXCEPTION 'not allowed'; END IF;
 IF a.status='cancelled' OR a.total_cents<=a.paid_cents THEN RAISE EXCEPTION 'Não há saldo disponível para pagamento.'; END IF;
 SELECT * INTO p FROM payments WHERE appointment_id=a.id AND kind='balance' AND status='pending' ORDER BY created_at DESC LIMIT 1;
 IF p.id IS NOT NULL THEN RETURN NEXT p; RETURN; END IF;
 INSERT INTO payments(appointment_id,user_id,kind,amount_cents,status) VALUES(a.id,a.user_id,'balance',a.total_cents-a.paid_cents,'pending') RETURNING * INTO p;
 RETURN NEXT p;
END $$;
REVOKE ALL ON FUNCTION public.claim_balance_checkout(uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.claim_balance_checkout(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.confirm_deposit_manual(_appointment_id uuid,_method text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a record; amount integer;
BEGIN
 SELECT * INTO a FROM appointments WHERE id=_appointment_id FOR UPDATE;
 IF a IS NULL THEN RAISE EXCEPTION 'not found'; END IF;
 IF NOT(has_role(auth.uid(),'admin') OR a.professional_id=professional_id_of(auth.uid())) THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF _method NOT IN('dinheiro','maquininha_credito','maquininha_debito','pix_salao') OR a.status<>'pending' THEN RAISE EXCEPTION 'invalid payment'; END IF;
 amount:=round(a.total_cents*deposit_percent_for(a.user_id)/100.0);
 INSERT INTO payments(appointment_id,user_id,kind,amount_cents,status,provider,payment_method) VALUES(a.id,a.user_id,'deposit',amount,'approved','salao',_method);
 UPDATE appointments SET paid_cents=amount,status=CASE WHEN amount>=total_cents THEN 'paid' ELSE 'confirmed' END,payment_method=_method WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.confirm_deposit_manual(uuid,text) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.confirm_deposit_manual(uuid,text) TO authenticated;