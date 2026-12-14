ALTER TABLE public.professionals ADD COLUMN image_url text NOT NULL DEFAULT '';
COMMENT ON COLUMN public.professionals.image_url IS 'Salon-managed professional photo storage path, shown to clients when booking. Separate from private account avatars.';
GRANT SELECT (image_url) ON public.professionals TO anon, authenticated;