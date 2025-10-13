ALTER TABLE public.user_allowlist OWNER TO postgres;

GRANT ALL ON TABLE public.user_allowlist TO service_role;

GRANT USAGE ON SCHEMA public TO service_role;