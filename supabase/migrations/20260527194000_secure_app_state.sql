-- Habilita a extensão necessária para geração de UUID se não estiver ativa
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Cria a tabela app_state se ela não existir
CREATE TABLE IF NOT EXISTS public.app_state (
    id TEXT NOT NULL,
    updated_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by_name TEXT,
    CONSTRAINT app_state_pkey PRIMARY KEY (id, updated_by)
);

-- Ativa o Row Level Security (RLS) na tabela app_state (CRÍTICO para segurança)
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

-- Limpa quaisquer políticas pré-existentes para evitar conflitos na aplicação
DROP POLICY IF EXISTS "Permitir leitura apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Permitir inserção apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Permitir atualização apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Permitir exclusão apenas dos próprios dados" ON public.app_state;

-- Cria políticas RLS de grão fino extremamente restritivas

-- 1. Política de Leitura (SELECT): Técnico só vê os seus próprios registros
CREATE POLICY "Permitir leitura apenas dos próprios dados"
    ON public.app_state
    FOR SELECT
    TO authenticated
    USING (auth.uid() = updated_by);

-- 2. Política de Inserção (INSERT): Técnico só insere dados com seu próprio ID
CREATE POLICY "Permitir inserção apenas dos próprios dados"
    ON public.app_state
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = updated_by);

-- 3. Política de Atualização (UPDATE): Técnico só altera os dados que ele mesmo criou
CREATE POLICY "Permitir atualização apenas dos próprios dados"
    ON public.app_state
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = updated_by)
    WITH CHECK (auth.uid() = updated_by);

-- 4. Política de Exclusão (DELETE): Técnico só pode apagar seus próprios dados
CREATE POLICY "Permitir exclusão apenas dos próprios dados"
    ON public.app_state
    FOR DELETE
    TO authenticated
    USING (auth.uid() = updated_by);

-- Garante que o recurso Realtime respeite as regras de RLS na tabela
ALTER TABLE public.app_state REPLICA IDENTITY FULL;
