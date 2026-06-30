-- ============================================================================
-- TABELA DE AUDITORIA - Rastreia todas as mudanças nos dados
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    operation VARCHAR(20) NOT NULL, -- INSERT, UPDATE, DELETE
    old_data JSONB, -- Dados antigos (para UPDATE e DELETE)
    new_data JSONB, -- Dados novos (para INSERT e UPDATE)
    changed_fields TEXT[], -- Quais campos mudaram
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    ip_address INET,
    user_agent TEXT
);

-- Índices para performance
CREATE INDEX idx_audit_user ON public.audit_logs(user_id);
CREATE INDEX idx_audit_table ON public.audit_logs(table_name);
CREATE INDEX idx_audit_record ON public.audit_logs(record_id);
CREATE INDEX idx_audit_created ON public.audit_logs(created_at DESC);

-- RLS - cada usuário vê apenas seu próprio histórico
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_see_own_audit_logs" ON public.audit_logs;
CREATE POLICY "users_see_own_audit_logs"
    ON public.audit_logs
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- ============================================================================
-- FUNÇÃO PARA RASTREAR MUDANÇAS AUTOMATICAMENTE
-- ============================================================================

CREATE OR REPLACE FUNCTION record_audit_log()
RETURNS TRIGGER AS $$
DECLARE
    old_row JSONB;
    new_row JSONB;
    changed_fields TEXT[];
BEGIN
    -- Convertendo para JSONB
    old_row := to_jsonb(OLD);
    new_row := to_jsonb(NEW);
    
    -- Detectando quais campos mudaram
    changed_fields := ARRAY(
        SELECT key FROM jsonb_each(new_row)
        WHERE old_row->key IS DISTINCT FROM new_row->key
    );
    
    -- Inserindo no log
    INSERT INTO public.audit_logs (
        user_id,
        table_name,
        record_id,
        operation,
        old_data,
        new_data,
        changed_fields
    ) VALUES (
        COALESCE(NEW.user_id, OLD.user_id),
        TG_TABLE_NAME,
        COALESCE(NEW.id, OLD.id),
        TG_OP,
        CASE WHEN TG_OP = 'DELETE' THEN old_row ELSE NULL END,
        CASE WHEN TG_OP = 'INSERT' THEN new_row ELSE new_row END,
        changed_fields
    );
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- TRIGGERS - Auditoria automática em cada tabela
-- ============================================================================

-- Producers
DROP TRIGGER IF EXISTS audit_producers ON public.producers;
CREATE TRIGGER audit_producers
    AFTER INSERT OR UPDATE OR DELETE ON public.producers
    FOR EACH ROW EXECUTE FUNCTION record_audit_log();

-- Reproductive Cycles
DROP TRIGGER IF EXISTS audit_reproductive_cycles ON public.reproductive_cycles;
CREATE TRIGGER audit_reproductive_cycles
    AFTER INSERT OR UPDATE OR DELETE ON public.reproductive_cycles
    FOR EACH ROW EXECUTE FUNCTION record_audit_log();

-- Farrowing Records
DROP TRIGGER IF EXISTS audit_farrowing_records ON public.farrowing_records;
CREATE TRIGGER audit_farrowing_records
    AFTER INSERT OR UPDATE OR DELETE ON public.farrowing_records
    FOR EACH ROW EXECUTE FUNCTION record_audit_log();

-- Piglets
DROP TRIGGER IF EXISTS audit_piglets ON public.piglets;
CREATE TRIGGER audit_piglets
    AFTER INSERT OR UPDATE OR DELETE ON public.piglets
    FOR EACH ROW EXECUTE FUNCTION record_audit_log();

-- Service Receipts
DROP TRIGGER IF EXISTS audit_service_receipts ON public.service_receipts;
CREATE TRIGGER audit_service_receipts
    AFTER INSERT OR UPDATE OR DELETE ON public.service_receipts
    FOR EACH ROW EXECUTE FUNCTION record_audit_log();

-- ============================================================================
-- TABELA DE BACKUP MANUAL - Para backup sob demanda
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.data_backups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    backup_name VARCHAR(255) NOT NULL,
    backup_date TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    backup_data JSONB NOT NULL,
    description TEXT,
    size_bytes INT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

CREATE INDEX idx_backups_user ON public.data_backups(user_id);
CREATE INDEX idx_backups_date ON public.data_backups(backup_date DESC);

ALTER TABLE public.data_backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users_manage_own_backups" ON public.data_backups;
CREATE POLICY "users_manage_own_backups"
    ON public.data_backups
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
