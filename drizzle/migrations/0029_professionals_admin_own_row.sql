CREATE OR REPLACE FUNCTION public.professionals_admin()
RETURNS SETOF public.professionals
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') THEN
    RETURN QUERY SELECT * FROM public.professionals ORDER BY name;
  ELSE
    RETURN QUERY SELECT * FROM public.professionals WHERE user_id = auth.uid() AND active ORDER BY name;
  END IF;
END $$;