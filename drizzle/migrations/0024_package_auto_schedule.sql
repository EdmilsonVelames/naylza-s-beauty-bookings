CREATE OR REPLACE FUNCTION public.schedule_package_followups(_appointment uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a record; cp record; it record;
  _qty int; _used int; _rem int; _k int; _try int; _created int := 0;
  _base timestamptz; _start timestamptz; _dur int; _ok boolean; _cursor timestamptz;
BEGIN
  SELECT ap.*, s.duration_min AS dur INTO a FROM appointments ap JOIN services s ON s.id = ap.service_id WHERE ap.id = _appointment;
  IF a IS NULL OR a.client_package_id IS NULL THEN RETURN 0; END IF;
  IF NOT (a.user_id = auth.uid() OR public.has_role(auth.uid(),'admin')
          OR EXISTS (SELECT 1 FROM professionals p WHERE p.user_id = auth.uid())) THEN
    RAISE EXCEPTION 'not allowed';
  END IF;
  SELECT * INTO cp FROM client_packages WHERE id = a.client_package_id;
  _cursor := a.starts_at + make_interval(mins => a.dur);
  FOR it IN SELECT pi.service_id, pi.quantity, pi.interval_days, s.duration_min
            FROM package_items pi JOIN services s ON s.id = pi.service_id
            WHERE pi.package_service_id = cp.package_service_id
            ORDER BY (pi.service_id = a.service_id) DESC, pi.interval_days LOOP
    _qty := COALESCE((cp.quantities ->> it.service_id::text)::int, it.quantity);
    SELECT count(*) INTO _used FROM appointments WHERE client_package_id = cp.id AND service_id = it.service_id AND status <> 'cancelled';
    _rem := _qty - _used;
    _dur := it.duration_min;
    -- Other procedures of the package start the same day, right after the booked one.
    IF it.service_id <> a.service_id AND _rem > 0 AND _used = 0 THEN
      IF NOT EXISTS (SELECT 1 FROM appointments x JOIN services sx ON sx.id = x.service_id
                     WHERE x.professional_id = a.professional_id AND x.status <> 'cancelled'
                       AND x.starts_at < _cursor + make_interval(mins => _dur)
                       AND x.starts_at + make_interval(mins => sx.duration_min) > _cursor) THEN
        INSERT INTO appointments(user_id, service_id, professional_id, starts_at, total_cents, paid_cents, payment_method, status, client_package_id, created_by)
        VALUES (a.user_id, it.service_id, a.professional_id, _cursor, 0, 0, 'pacote', 'confirmed', cp.id, auth.uid());
        _cursor := _cursor + make_interval(mins => _dur);
        _created := _created + 1; _rem := _rem - 1;
      END IF;
    END IF;
    IF it.interval_days IS NULL OR it.interval_days <= 0 THEN CONTINUE; END IF;
    _base := CASE WHEN it.service_id = a.service_id THEN a.starts_at ELSE _cursor - make_interval(mins => _dur) END;
    _k := 1;
    WHILE _rem > 0 LOOP
      _start := _base + make_interval(days => it.interval_days * _k);
      _ok := false; _try := 0;
      WHILE NOT _ok AND _try < 7 LOOP
        IF _start >= cp.expires_at THEN EXIT; END IF;
        _ok := NOT EXISTS (SELECT 1 FROM appointments x JOIN services sx ON sx.id = x.service_id
                     WHERE x.professional_id = a.professional_id AND x.status <> 'cancelled'
                       AND x.starts_at < _start + make_interval(mins => _dur)
                       AND x.starts_at + make_interval(mins => sx.duration_min) > _start)
           AND NOT EXISTS (SELECT 1 FROM blocked_slots b WHERE b.professional_id = a.professional_id
                       AND b.starts_at >= _start AND b.starts_at < _start + make_interval(mins => _dur));
        IF NOT _ok THEN _start := _start + interval '1 day'; _try := _try + 1; END IF;
      END LOOP;
      EXIT WHEN NOT _ok;
      INSERT INTO appointments(user_id, service_id, professional_id, starts_at, total_cents, paid_cents, payment_method, status, client_package_id, created_by)
      VALUES (a.user_id, it.service_id, a.professional_id, _start, 0, 0, 'pacote', 'confirmed', cp.id, auth.uid());
      _created := _created + 1; _rem := _rem - 1; _k := _k + 1;
    END LOOP;
  END LOOP;
  RETURN _created;
END $$;
REVOKE ALL ON FUNCTION public.schedule_package_followups(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.schedule_package_followups(uuid) TO authenticated;