-- Aplique após disponibilizar o endpoint /api/admin em homologação.
-- Mantém o PIN existente; não cria conta, não altera dados de campanha/placar.
BEGIN;
CREATE TABLE IF NOT EXISTS public.display_admin_sessions (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.display_admin_login_limits (
  id integer PRIMARY KEY CHECK(id=1),
  attempts integer NOT NULL DEFAULT 0,
  window_started timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz
);
INSERT INTO public.display_admin_login_limits(id) VALUES(1) ON CONFLICT DO NOTHING;
ALTER TABLE public.display_admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.display_admin_login_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.display_admin_sessions, public.display_admin_login_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.display_admin_sessions, public.display_admin_login_limits TO service_role;

CREATE OR REPLACE FUNCTION public.display_admin_login(p_pin text,p_token_hash text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE lim public.display_admin_login_limits%ROWTYPE;
BEGIN
  SELECT * INTO lim FROM public.display_admin_login_limits WHERE id=1 FOR UPDATE;
  IF lim.blocked_until IS NOT NULL AND lim.blocked_until > now() THEN RETURN 'limited'; END IF;
  IF lim.window_started < now()-interval '10 minutes' OR lim.blocked_until IS NOT NULL THEN
    lim.attempts:=0; lim.window_started:=now(); lim.blocked_until:=NULL;
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.admin_auth WHERE id=1 AND pin=p_pin) THEN
    UPDATE public.display_admin_login_limits SET attempts=lim.attempts+1,window_started=lim.window_started,
      blocked_until=CASE WHEN lim.attempts+1>=5 THEN now()+interval '10 minutes' ELSE NULL END WHERE id=1;
    RETURN CASE WHEN lim.attempts+1>=5 THEN 'limited' ELSE 'invalid' END;
  END IF;
  UPDATE public.display_admin_login_limits SET attempts=0,window_started=now(),blocked_until=NULL WHERE id=1;
  DELETE FROM public.display_admin_sessions WHERE expires_at<=now();
  INSERT INTO public.display_admin_sessions(token_hash,expires_at) VALUES(p_token_hash,now()+interval '12 hours');
  RETURN 'ok';
END; $$;
REVOKE ALL ON FUNCTION public.display_admin_login(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.display_admin_login(text,text) TO service_role;
-- No browser may read or change the stored PIN directly.
ALTER TABLE public.admin_auth ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "acesso total publico admin_auth" ON public.admin_auth;
REVOKE ALL ON public.admin_auth FROM PUBLIC,anon,authenticated;
GRANT SELECT,UPDATE ON public.admin_auth TO service_role;
-- The server is the only writer. Existing public TV SELECT policies stay unchanged.
DROP POLICY IF EXISTS campaigns_admin ON public.display_campaigns;
DROP POLICY IF EXISTS campaign_items_admin ON public.display_campaign_items;
DROP POLICY IF EXISTS campaign_artwork_admin_insert ON storage.objects;
REVOKE INSERT,UPDATE,DELETE ON public.display_campaigns,public.display_campaign_items FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.display_campaigns,public.display_campaign_items TO service_role;
DO $$BEGIN
 IF to_regclass('public.avisos') IS NOT NULL THEN
   EXECUTE 'DROP POLICY IF EXISTS avisos_marketing_admin ON public.avisos';
   EXECUTE 'REVOKE INSERT,UPDATE,DELETE ON public.avisos FROM PUBLIC,anon,authenticated';
   EXECUTE 'GRANT SELECT,INSERT,UPDATE,DELETE ON public.avisos TO service_role';
 END IF;
END$$;
NOTIFY pgrst,'reload schema';
COMMIT;
