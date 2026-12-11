-- Migração idempotente de Avisos & Telões. Preserva todos os registros existentes.
-- A conta de marketing da campanha também administra avisos.
BEGIN;
CREATE TABLE IF NOT EXISTS public.avisos (
    id TEXT PRIMARY KEY,
    titulo TEXT NOT NULL,
    subtitulo TEXT,
    imagem_url TEXT NOT NULL,
    unidade_id TEXT DEFAULT 'Todas',
    imovel_id BIGINT,
    imovel_titulo TEXT,
    ordem INT DEFAULT 1,
    duracao_segundos INT DEFAULT 15,
    ativo BOOLEAN DEFAULT true,
    exibir_placar BOOLEAN DEFAULT true,
    exibir_sinalizacao BOOLEAN DEFAULT true,
    criado_em TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.avisos ENABLE ROW LEVEL SECURITY;
-- Remove políticas legadas que permitiam gravação sem autenticação.
DROP POLICY IF EXISTS "Leitura pública de avisos" ON public.avisos;
DROP POLICY IF EXISTS "Inserção pública de avisos" ON public.avisos;
DROP POLICY IF EXISTS "Atualização pública de avisos" ON public.avisos;
DROP POLICY IF EXISTS "Exclusão pública de avisos" ON public.avisos;
DROP POLICY IF EXISTS avisos_tv_read ON public.avisos;
DROP POLICY IF EXISTS avisos_marketing_admin ON public.avisos;
CREATE POLICY avisos_tv_read ON public.avisos FOR SELECT TO anon, authenticated USING (ativo IS TRUE);
CREATE POLICY avisos_marketing_admin ON public.avisos FOR ALL TO authenticated
USING ((auth.jwt()->'app_metadata'->>'lopes_campaign_admin') = 'true')
WITH CHECK ((auth.jwt()->'app_metadata'->>'lopes_campaign_admin') = 'true');
REVOKE INSERT, UPDATE, DELETE ON public.avisos FROM PUBLIC, anon;
GRANT SELECT ON public.avisos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.avisos TO authenticated;
-- Desativar apenas o comunicado legado vencido (não excluir o histórico).
UPDATE public.avisos SET ativo = false WHERE id = 'aviso-reuniao-geral-07-10';
NOTIFY pgrst, 'reload schema';
COMMIT;
