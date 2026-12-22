CREATE FUNCTION public.reservation_conflict(_start timestamptz,_finish timestamptz,_busy_start timestamptz,_busy_end timestamptz,_allow_earlier boolean) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT _start < _busy_end AND _finish > _busy_start AND (NOT coalesce(_allow_earlier,false) OR _busy_start <= _start) $$;
REVOKE ALL ON FUNCTION public.reservation_conflict(timestamptz,timestamptz,timestamptz,timestamptz,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reservation_conflict(timestamptz,timestamptz,timestamptz,timestamptz,boolean) TO authenticated,service_role;

CREATE FUNCTION public.booking_intervals(_professional uuid,_from timestamptz,_to timestamptz) RETURNS TABLE(starts_at timestamptz,ends_at timestamptz,blocked boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.starts_at,a.starts_at+make_interval(mins=>s.duration_min),false FROM appointments a JOIN services s ON s.id=a.service_id WHERE a.professional_id=_professional AND a.status<>'cancelled' AND (a.status<>'pending' OR a.created_at>now()-interval '20 minutes') AND a.starts_at<_to AND a.starts_at+make_interval(mins=>s.duration_min)>_from AND _to>_from AND _to-_from<=interval '32 days'
 UNION ALL
 SELECT b.starts_at,b.starts_at+make_interval(mins=>coalesce((SELECT slot_minutes FROM salon_settings LIMIT 1),30)),true FROM blocked_slots b WHERE b.professional_id=_professional AND b.starts_at<_to AND b.starts_at+make_interval(mins=>coalesce((SELECT slot_minutes FROM salon_settings LIMIT 1),30))>_from AND _to>_from AND _to-_from<=interval '32 days' $$;
REVOKE ALL ON FUNCTION public.booking_intervals(uuid,timestamptz,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.booking_intervals(uuid,timestamptz,timestamptz) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.booking_available(_professional uuid,_service uuid,_start timestamptz,_exclude uuid DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE p record; s record; h record; d date; t time; finish timestamptz; op time; cl time; bs time; be time; allow_earlier boolean;
BEGIN
 SELECT * INTO p FROM professionals WHERE id=_professional AND active;
 SELECT * INTO s FROM services WHERE id=_service AND active;
 SELECT * INTO h FROM salon_settings LIMIT 1;
 IF p IS NULL OR s IS NULL OR s.duration_min <= 0 OR _start IS NULL OR _start < now() THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM professional_services WHERE professional_id=p.id AND service_id=s.id) THEN RETURN false; END IF;
 d:=(_start AT TIME ZONE 'America/Sao_Paulo')::date; t:=(_start AT TIME ZONE 'America/Sao_Paulo')::time;
 IF EXISTS(SELECT 1 FROM professional_days_off WHERE professional_id=p.id AND day=d) OR (EXISTS(SELECT 1 FROM professional_weekly_off WHERE professional_id=p.id AND weekday=extract(dow FROM d)) AND NOT EXISTS(SELECT 1 FROM professional_days_on WHERE professional_id=p.id AND day=d)) THEN RETURN false; END IF;
 op:=coalesce(nullif(p.open_time,''),h.open_time,'09:00')::time; cl:=coalesce(nullif(p.close_time,''),h.close_time,'19:00')::time;
 bs:=nullif(CASE WHEN nullif(p.open_time,'') IS NOT NULL THEN p.break_start ELSE h.break_start END,'')::time;
 be:=nullif(CASE WHEN nullif(p.open_time,'') IS NOT NULL THEN p.break_end ELSE h.break_end END,'')::time;
 finish:=_start+make_interval(mins=>s.duration_min);
 IF t<op OR t>=cl THEN RETURN false; END IF;
 IF NOT coalesce(p.allow_past_closing,h.allow_past_closing,true) AND finish>((d+cl) AT TIME ZONE 'America/Sao_Paulo') THEN RETURN false; END IF;
 IF bs IS NOT NULL AND be IS NOT NULL AND _start<((d+be) AT TIME ZONE 'America/Sao_Paulo') AND finish>((d+bs) AT TIME ZONE 'America/Sao_Paulo') THEN RETURN false; END IF;
 allow_earlier:=public.has_role(auth.uid(),'admin');
 IF EXISTS(SELECT 1 FROM appointments a JOIN services x ON x.id=a.service_id WHERE a.professional_id=p.id AND a.id IS DISTINCT FROM _exclude AND a.status<>'cancelled' AND (a.status<>'pending' OR a.created_at>now()-interval '20 minutes') AND public.reservation_conflict(_start,finish,a.starts_at,a.starts_at+make_interval(mins=>x.duration_min),allow_earlier)) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM blocked_slots b WHERE b.professional_id=p.id AND b.starts_at<finish AND b.starts_at+make_interval(mins=>coalesce(h.slot_minutes,30))>_start) THEN RETURN false; END IF;
 RETURN true;
END $$;