REVOKE SELECT ON public.professionals FROM anon, authenticated;
GRANT SELECT (id, name, specialty, active, open_time, close_time, break_start, break_end, allow_past_closing)
  ON public.professionals TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.professionals_admin()
RETURNS SETOF public.professionals
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'not allowed'; END IF;
  RETURN QUERY SELECT * FROM public.professionals ORDER BY name;
END $$;
REVOKE ALL ON FUNCTION public.professionals_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.professionals_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.my_professional()
RETURNS TABLE (id uuid, name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.name FROM public.professionals p WHERE p.user_id = auth.uid() AND p.active LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.my_professional() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_professional() TO authenticated;