CREATE OR REPLACE FUNCTION public.edit_appointment(_appointment uuid, _service uuid, _total integer, _format text DEFAULT '') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.appointments; s public.services;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente a administradora pode editar atendimentos.'; END IF;
 SELECT * INTO a FROM public.appointments WHERE id=_appointment FOR UPDATE;
 IF NOT FOUND OR a.status='cancelled' THEN RAISE EXCEPTION 'Agendamento não encontrado ou cancelado.'; END IF;
 SELECT * INTO s FROM public.services WHERE id=_service;
 IF NOT FOUND OR (NOT s.active AND _service<>a.service_id) THEN RAISE EXCEPTION 'Procedimento indisponível.'; END IF;
 IF _total IS NULL OR _total<0 OR _total<a.paid_cents THEN RAISE EXCEPTION 'O total não pode ser menor que o valor já pago.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM professional_services WHERE professional_id=a.professional_id AND service_id=_service) AND _service<>a.service_id THEN RAISE EXCEPTION 'Esta profissional não realiza o procedimento escolhido.'; END IF;
 IF _service<>a.service_id AND (a.client_package_id IS NOT NULL OR EXISTS(SELECT 1 FROM client_packages WHERE appointment_id=a.id) OR s.package_days>0) THEN RAISE EXCEPTION 'A troca de pacote precisa ser tratada separadamente para preservar as sessões.'; END IF;
 IF length(coalesce(_format,''))>80 OR (coalesce(_format,'')<>'' AND NOT EXISTS(SELECT 1 FROM service_formats WHERE service_id=_service AND name=_format)) THEN RAISE EXCEPTION 'Escolha um formato válido para este procedimento.'; END IF;
 PERFORM 1 FROM payments WHERE appointment_id=a.id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM payments WHERE appointment_id=a.id AND provider='mercadopago' AND (status='pending' OR processing_started_at IS NOT NULL OR reconciliation_required)) THEN RAISE EXCEPTION 'Existe uma cobrança online pendente. Resolva a cobrança antes de alterar o atendimento.'; END IF;
 UPDATE appointments SET service_id=_service,total_cents=_total,format_name=coalesce(_format,''),status=CASE WHEN a.status='paid' AND _total>a.paid_cents THEN 'confirmed' WHEN a.paid_cents>0 AND _total=a.paid_cents THEN 'paid' ELSE a.status END WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.edit_appointment(uuid,uuid,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edit_appointment(uuid,uuid,integer,text) TO authenticated;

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
 IF TG_OP='UPDATE' AND public.has_role(auth.uid(),'admin') AND NEW.starts_at<=now() AND NEW.starts_at=OLD.starts_at AND NEW.professional_id=OLD.professional_id AND NEW.client_package_id IS NOT DISTINCT FROM OLD.client_package_id AND OLD.status<>'cancelled' THEN RETURN NEW; END IF;
 UPDATE appointments SET status='cancelled' WHERE professional_id=NEW.professional_id AND status='pending' AND created_at<=now()-interval '20 minutes' AND id<>NEW.id;
 IF NOT booking_available(NEW.professional_id,NEW.service_id,NEW.starts_at,NEW.id) THEN RAISE EXCEPTION 'Horário indisponível: confira profissional, expediente, folgas e reservas.' USING ERRCODE='23505'; END IF;
 RETURN NEW;
END $$;