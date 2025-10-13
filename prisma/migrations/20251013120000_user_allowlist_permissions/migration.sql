ALTER TABLE public.user_allowlist OWNER TO postgres;

GRANT ALL ON TABLE public.user_allowlist TO anon;

GRANT USAGE ON SCHEMA public TO anon;