-- ============================================================================
-- MIGRAÇÃO: Modelo de dados compartilhado entre todos os técnicos da Progene
-- ============================================================================
-- Contexto: a migração anterior (20260527194000_secure_app_state.sql) isolava
-- os dados por técnico (auth.uid() = updated_by), criando uma "ilha" de dados
-- por pessoa que se cadastrasse. A decisão de produto agora é que TODOS os
-- técnicos autenticados compartilhem o MESMO conjunto de produtores, ciclos,
-- recibos e definições (modelo "totalmente aberto" para equipe única).
--
-- Esta migração é NÃO DESTRUTIVA:
--   1. A tabela antiga é RENOMEADA (não apagada) para app_state_legacy_per_technician.
--   2. Uma nova tabela app_state é criada com UMA única linha por tipo de dado
--      (id), eliminando o particionamento por updated_by.
--   3. Os dados antigos são consolidados automaticamente: para cada "id",
--      mantém-se a versão mais recente (maior updated_at) entre todos os
--      técnicos que tinham uma cópia.
--
-- IMPORTANTE: revise o resultado da consolidação após aplicar (passo 3) antes
-- de descartar a tabela legada. Se múltiplos técnicos tinham produtores/ciclos
-- DIFERENTES (não apenas cópias desatualizadas uns dos outros), apenas a linha
-- mais recente é promovida — os dados antigos continuam disponíveis em
-- app_state_legacy_per_technician para conferência/recuperação manual.
-- ============================================================================

-- 1) Preserva a tabela anterior (apenas se ainda não foi renomeada por uma
--    execução anterior desta migração)
DO $$
BEGIN
  IF to_regclass('public.app_state') IS NOT NULL
     AND to_regclass('public.app_state_legacy_per_technician') IS NULL THEN
    ALTER TABLE public.app_state RENAME TO app_state_legacy_per_technician;
  END IF;
END $$;

-- 2) Cria a nova tabela compartilhada (uma linha por "id" de dado, sem
--    particionamento por usuário)
CREATE TABLE IF NOT EXISTS public.app_state (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by_name TEXT
);

-- 3) Consolida os dados antigos (executa apenas se a tabela legada existir e
--    a nova tabela ainda estiver vazia, evitando duplicar em reexecuções)
DO $$
BEGIN
  IF to_regclass('public.app_state_legacy_per_technician') IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.app_state) THEN
    INSERT INTO public.app_state (id, data, updated_at, updated_by, updated_by_name)
    SELECT DISTINCT ON (id) id, data, updated_at, updated_by, updated_by_name
    FROM public.app_state_legacy_per_technician
    ORDER BY id, updated_at DESC
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

-- 4) RLS: ativa e abre a NOVA tabela para qualquer técnico autenticado
--    (a tabela legada mantém as políticas restritivas antigas, servindo
--    apenas como arquivo histórico não usado pelo aplicativo)
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir leitura apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Permitir inserção apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Permitir atualização apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Permitir exclusão apenas dos próprios dados" ON public.app_state;
DROP POLICY IF EXISTS "Equipe Progene: leitura compartilhada" ON public.app_state;
DROP POLICY IF EXISTS "Equipe Progene: insercao compartilhada" ON public.app_state;
DROP POLICY IF EXISTS "Equipe Progene: atualizacao compartilhada" ON public.app_state;
DROP POLICY IF EXISTS "Equipe Progene: exclusao compartilhada" ON public.app_state;

-- Qualquer técnico autenticado pode ver/criar/editar/apagar qualquer registro
-- (modelo "totalmente aberto" escolhido para a equipe única da Progene)
CREATE POLICY "Equipe Progene: leitura compartilhada"
    ON public.app_state
    FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Equipe Progene: insercao compartilhada"
    ON public.app_state
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Equipe Progene: atualizacao compartilhada"
    ON public.app_state
    FOR UPDATE
    TO authenticated
    USING (true)
    WITH CHECK (true);

CREATE POLICY "Equipe Progene: exclusao compartilhada"
    ON public.app_state
    FOR DELETE
    TO authenticated
    USING (true);

ALTER TABLE public.app_state REPLICA IDENTITY FULL;
