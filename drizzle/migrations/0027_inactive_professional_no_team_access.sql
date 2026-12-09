CREATE OR REPLACE FUNCTION public.professional_id_of(_user_id uuid)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT id FROM public.professionals WHERE user_id = _user_id AND active LIMIT 1
$function$;

CREATE OR REPLACE FUNCTION public.is_client_of_professional(_client uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.appointments a JOIN public.professionals p ON p.id = a.professional_id
    WHERE a.user_id = _client AND p.user_id = _user_id AND p.active)
$function$;