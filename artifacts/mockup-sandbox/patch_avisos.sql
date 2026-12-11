-- ========================================================
-- TABELA DE AVISOS & TELÕES - LOPES DIGITAL DISPLAY
-- Execute no SQL Editor do Supabase se desejar persistência em banco.
-- ========================================================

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
    criado_em TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- Habilitar RLS (Row Level Security)
ALTER TABLE public.avisos ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso público para leitura e escrita pelo dashboard
CREATE POLICY "Leitura pública de avisos" 
ON public.avisos FOR SELECT 
TO public 
USING (true);

CREATE POLICY "Inserção pública de avisos" 
ON public.avisos FOR INSERT 
TO public 
WITH CHECK (true);

CREATE POLICY "Atualização pública de avisos" 
ON public.avisos FOR UPDATE 
TO public 
USING (true);

CREATE POLICY "Exclusão pública de avisos" 
ON public.avisos FOR DELETE 
TO public 
USING (true);

-- Inserir o primeiro aviso oficial (Reunião Geral e Pódio do Mês)
INSERT INTO public.avisos (id, titulo, subtitulo, imagem_url, unidade_id, ordem, duracao_segundos, ativo, exibir_placar, exibir_sinalizacao)
VALUES (
    'aviso-reuniao-geral-07-10',
    'Reunião Geral & Pódio do Mês',
    'Terça-feira, 07 de Outubro às 09:00 no Auditório Central',
    '/comunicados/reuniao-geral-podio.png',
    'Todas',
    1,
    15,
    true,
    true,
    true
)
ON CONFLICT (id) DO UPDATE SET
    titulo = EXCLUDED.titulo,
    subtitulo = EXCLUDED.subtitulo,
    imagem_url = EXCLUDED.imagem_url,
    ativo = EXCLUDED.ativo;
