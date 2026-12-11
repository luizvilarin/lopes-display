-- Additive migration. Does not modify existing Lopes Display tables.
BEGIN;
CREATE TABLE IF NOT EXISTS public.display_campaigns (
  id text PRIMARY KEY, title text NOT NULL CHECK(length(trim(title))>0),
  theme text NOT NULL DEFAULT 'default' CHECK(theme IN ('default','christmas')),
  enabled boolean NOT NULL DEFAULT false, theme_enabled boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  theme_starts_at timestamptz NOT NULL, theme_ends_at timestamptz NOT NULL,
  position integer NOT NULL DEFAULT 1 CHECK(position>=0),
  repeat_every_cycles integer NOT NULL DEFAULT 1 CHECK(repeat_every_cycles BETWEEN 1 AND 10),
  CHECK(starts_at<ends_at), CHECK(theme_starts_at<theme_ends_at)
);
CREATE TABLE IF NOT EXISTS public.display_campaign_items (
  id text PRIMARY KEY, campaign_id text NOT NULL REFERENCES public.display_campaigns(id),
  title text NOT NULL CHECK(length(trim(title))>0),
  kind text NOT NULL CHECK(kind IN ('internal','product')),
  details text NOT NULL DEFAULT '', image_url text,
  enabled boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  duration_seconds integer NOT NULL DEFAULT 15 CHECK(duration_seconds BETWEEN 3 AND 120),
  position integer NOT NULL DEFAULT 1 CHECK(position>=0),
  units text[] NOT NULL DEFAULT '{}',
  CHECK(starts_at<ends_at),
  CHECK(NOT enabled OR (image_url IS NOT NULL AND length(trim(image_url))>0)),
  CHECK(units <@ ARRAY['marista','jd-goias','bueno','oeste']::text[])
);
CREATE INDEX IF NOT EXISTS display_campaign_items_campaign_idx ON public.display_campaign_items(campaign_id,position);
ALTER TABLE public.display_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.display_campaign_items ENABLE ROW LEVEL SECURITY;
-- The legacy PIN is intentionally not used as server-side authorization.
-- Set app_metadata.lopes_campaign_admin=true via trusted Supabase administration
-- for designated marketing accounts; never set this using editable user_metadata.
DROP POLICY IF EXISTS campaigns_tv_read ON public.display_campaigns;
CREATE POLICY campaigns_tv_read ON public.display_campaigns FOR SELECT TO anon, authenticated
USING ((enabled AND now()>=starts_at AND now()<ends_at) OR (theme_enabled AND now()>=theme_starts_at AND now()<theme_ends_at));
DROP POLICY IF EXISTS campaigns_admin ON public.display_campaigns;
CREATE POLICY campaigns_admin ON public.display_campaigns FOR ALL TO authenticated
USING ((auth.jwt()->'app_metadata'->>'lopes_campaign_admin')='true')
WITH CHECK ((auth.jwt()->'app_metadata'->>'lopes_campaign_admin')='true');
DROP POLICY IF EXISTS campaign_items_tv_read ON public.display_campaign_items;
CREATE POLICY campaign_items_tv_read ON public.display_campaign_items FOR SELECT TO anon, authenticated
USING (enabled AND image_url IS NOT NULL AND now()>=starts_at AND now()<ends_at AND EXISTS (
 SELECT 1 FROM public.display_campaigns c WHERE c.id=campaign_id AND c.enabled AND now()>=c.starts_at AND now()<c.ends_at
));
DROP POLICY IF EXISTS campaign_items_admin ON public.display_campaign_items;
CREATE POLICY campaign_items_admin ON public.display_campaign_items FOR ALL TO authenticated
USING ((auth.jwt()->'app_metadata'->>'lopes_campaign_admin')='true')
WITH CHECK ((auth.jwt()->'app_metadata'->>'lopes_campaign_admin')='true');
GRANT SELECT ON public.display_campaigns,public.display_campaign_items TO anon, authenticated;
GRANT INSERT,UPDATE,DELETE ON public.display_campaigns,public.display_campaign_items TO authenticated;
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('campaign-artwork','campaign-artwork',true,10485760,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT(id) DO NOTHING;
DROP POLICY IF EXISTS campaign_artwork_admin_insert ON storage.objects;
CREATE POLICY campaign_artwork_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='campaign-artwork' AND (auth.jwt()->'app_metadata'->>'lopes_campaign_admin')='true'
);
-- Seed in draft mode: no unverified price or incentive is shown.
-- Commercial campaign container ends on 25 Dec inclusive; internal pieces
-- explicitly end on 21 Dec inclusive. Product week ends are proposals.
INSERT INTO public.display_campaigns (id,title,theme,starts_at,ends_at,theme_starts_at,theme_ends_at)
VALUES ('natal-lopes-2026','Natal Lopes 2026','christmas','2026-12-09 00:00:00-03','2026-12-26 00:00:00-03','2026-12-09 00:00:00-03','2026-12-26 00:00:00-03')
ON CONFLICT(id) DO NOTHING;
INSERT INTO public.display_campaign_items (id,campaign_id,title,kind,details,starts_at,ends_at,duration_seconds,position) VALUES
('natal-2026-capa','natal-lopes-2026','Natal Lopes 2026','internal','','2026-12-09 00:00:00-03','2026-12-22 00:00:00-03',10,1),
('natal-2026-comissao','natal-lopes-2026','Comissão da campanha','internal','','2026-12-09 00:00:00-03','2026-12-22 00:00:00-03',15,2),
('natal-2026-meta','natal-lopes-2026','Meta da campanha','internal','','2026-12-09 00:00:00-03','2026-12-22 00:00:00-03',20,3),
('natal-2026-digital','natal-lopes-2026','Plantão Digital de Natal','internal','','2026-12-09 00:00:00-03','2026-12-22 00:00:00-03',12,4),
('natal-2026-ecoville','natal-lopes-2026','Ecoville Figueira — Elmo','product','','2026-12-09 00:00:00-03','2026-12-16 00:00:00-03',20,5),
('natal-2026-invite','natal-lopes-2026','Invite Marista','product','','2026-12-09 00:00:00-03','2026-12-16 00:00:00-03',15,6),
('natal-2026-obliq','natal-lopes-2026','OBLIQ','product','','2026-12-09 00:00:00-03','2026-12-16 00:00:00-03',25,7),
('natal-2026-entre-verdes','natal-lopes-2026','Entre Verdes','product','','2026-12-09 00:00:00-03','2026-12-16 00:00:00-03',25,8)
ON CONFLICT(id) DO NOTHING;
COMMIT;
