-- ============================================================================
-- SCHEMA DO PROGENE - Sistema de Controle Reprodutivo
-- ============================================================================

-- Habilita extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABELA: PROPERTIES (Propriedades/Fazendas)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.properties (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    owner_name VARCHAR(255) NOT NULL,
    contact VARCHAR(255),
    location VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- ============================================================================
-- 2. TABELA: PRODUCERS (Produtores/Matrizes e Reprodutores)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.producers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    ear_tag VARCHAR(50),
    breed VARCHAR(100),
    category VARCHAR(50), -- Nulípara, Primípara, Multípara, Reprodutor
    type VARCHAR(20), -- 'sow' ou 'boar'
    birth_date DATE,
    status VARCHAR(50), -- Gestante, Vazia, Lactante, Em cio, Desmamada
    last_farrowing_date DATE,
    last_weaning_date DATE,
    last_heat_date DATE,
    boar_breed VARCHAR(100),
    parity INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- ============================================================================
-- 3. TABELA: REPRODUCTIVE_CYCLES (Ciclos Reprodutivos)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reproductive_cycles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    sow_id UUID NOT NULL REFERENCES public.producers(id) ON DELETE CASCADE,
    boar_id UUID REFERENCES public.producers(id) ON DELETE SET NULL,
    cycle_number INT,
    heat_date DATE,
    service_type VARCHAR(50), -- Natural, Artificial, Manual
    service_date DATE,
    expected_farrowing_date DATE,
    actual_farrowing_date DATE,
    gestation_outcome VARCHAR(100), -- Nascimento, Aborto, Natimorto Total, Reabsorção, Falso Cio, Retorno ao Cio
    status VARCHAR(50), -- Ativo, Finalizado, Cancelado
    observations TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- ============================================================================
-- 4. TABELA: FARROWING_RECORDS (Registros de Partos)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.farrowing_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cycle_id UUID NOT NULL REFERENCES public.reproductive_cycles(id) ON DELETE CASCADE,
    sow_id UUID NOT NULL REFERENCES public.producers(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    litter_id VARCHAR(100) UNIQUE,
    outcome VARCHAR(100),
    farrowing_date DATE,
    total_born INT,
    born_alive INT,
    stillborn INT,
    mummified INT,
    crushed INT,
    avg_weight DECIMAL(10, 2),
    gestational_age INT,
    possible_cause TEXT,
    sanitary_observations TEXT,
    weaning_date DATE,
    weaned_count INT,
    avg_weaning_weight DECIMAL(10, 2),
    observations TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- ============================================================================
-- 5. TABELA: PIGLETS (Leitões - Detalhes Individuais)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.piglets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    farrowing_id UUID NOT NULL REFERENCES public.farrowing_records(id) ON DELETE CASCADE,
    cycle_id UUID NOT NULL REFERENCES public.reproductive_cycles(id) ON DELETE CASCADE,
    producer_id UUID NOT NULL REFERENCES public.producers(id) ON DELETE CASCADE,
    sow_id UUID NOT NULL REFERENCES public.producers(id) ON DELETE CASCADE,
    boar_id UUID REFERENCES public.producers(id) ON DELETE SET NULL,
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    piglet_id VARCHAR(100),
    ear_tag VARCHAR(50),
    sex CHAR(1), -- M ou F
    birth_weight DECIMAL(10, 2),
    condition VARCHAR(50), -- Vivo, Natimorto, Mumificado, Fraco, Esmagamento
    birth_order INT,
    type VARCHAR(50), -- Puro, Cruzado
    observations TEXT,
    weight_7_days DECIMAL(10, 2),
    weight_21_days DECIMAL(10, 2),
    weaning_weight DECIMAL(10, 2),
    weaning_date DATE,
    destination VARCHAR(50), -- Reposição, Engorda, Venda, Óbito
    death_reason TEXT,
    feed_conversion DECIMAL(10, 2),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- ============================================================================
-- 6. TABELA: SERVICE_RECEIPTS (Recibos de Serviço)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.service_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
    cycle_id UUID REFERENCES public.reproductive_cycles(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    receipt_number VARCHAR(50) UNIQUE,
    service_date DATE,
    sow_id VARCHAR(100),
    boar_breed VARCHAR(100),
    
    -- Itens de serviço
    hormone_quantity INT,
    hormone_unit_price DECIMAL(10, 2),
    
    semen_quantity INT,
    semen_unit_price DECIMAL(10, 2),
    semen_breed VARCHAR(100),
    
    procedure_ia_quantity INT,
    procedure_ia_unit_price DECIMAL(10, 2),
    
    transport_quantity INT,
    transport_unit_price DECIMAL(10, 2),
    
    labor_quantity INT,
    labor_unit_price DECIMAL(10, 2),
    
    -- Observações
    boar_breed_obs TEXT,
    location_and_date VARCHAR(255),
    observations TEXT,
    
    -- Total
    total_value DECIMAL(12, 2),
    
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now())
);

-- ============================================================================
-- 7. TABELA: APP_STATE (Estado da Aplicação - Sincronização)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_state (
    id TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT app_state_pkey PRIMARY KEY (id, user_id)
);

-- ============================================================================
-- INDEXES (Otimização de Queries)
-- ============================================================================
CREATE INDEX idx_producers_property ON public.producers(property_id);
CREATE INDEX idx_producers_user ON public.producers(user_id);
CREATE INDEX idx_producers_type ON public.producers(type);

CREATE INDEX idx_cycles_property ON public.reproductive_cycles(property_id);
CREATE INDEX idx_cycles_user ON public.reproductive_cycles(user_id);
CREATE INDEX idx_cycles_sow ON public.reproductive_cycles(sow_id);
CREATE INDEX idx_cycles_status ON public.reproductive_cycles(status);

CREATE INDEX idx_farrowing_cycle ON public.farrowing_records(cycle_id);
CREATE INDEX idx_farrowing_sow ON public.farrowing_records(sow_id);
CREATE INDEX idx_farrowing_property ON public.farrowing_records(property_id);

CREATE INDEX idx_piglets_farrowing ON public.piglets(farrowing_id);
CREATE INDEX idx_piglets_cycle ON public.piglets(cycle_id);
CREATE INDEX idx_piglets_sow ON public.piglets(sow_id);

CREATE INDEX idx_receipts_property ON public.service_receipts(property_id);
CREATE INDEX idx_receipts_user ON public.service_receipts(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) - Segurança
-- ============================================================================

-- Properties
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_properties" ON public.properties;
CREATE POLICY "users_see_own_properties"
    ON public.properties
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_create_own_properties" ON public.properties;
CREATE POLICY "users_create_own_properties"
    ON public.properties
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_update_own_properties" ON public.properties;
CREATE POLICY "users_update_own_properties"
    ON public.properties
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Producers
ALTER TABLE public.producers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_producers" ON public.producers;
CREATE POLICY "users_see_own_producers"
    ON public.producers
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_producers" ON public.producers;
CREATE POLICY "users_crud_own_producers"
    ON public.producers
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Reproductive Cycles
ALTER TABLE public.reproductive_cycles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_cycles" ON public.reproductive_cycles;
CREATE POLICY "users_see_own_cycles"
    ON public.reproductive_cycles
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_cycles" ON public.reproductive_cycles;
CREATE POLICY "users_crud_own_cycles"
    ON public.reproductive_cycles
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Farrowing Records
ALTER TABLE public.farrowing_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_farrowing" ON public.farrowing_records;
CREATE POLICY "users_see_own_farrowing"
    ON public.farrowing_records
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_farrowing" ON public.farrowing_records;
CREATE POLICY "users_crud_own_farrowing"
    ON public.farrowing_records
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Piglets
ALTER TABLE public.piglets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_piglets" ON public.piglets;
CREATE POLICY "users_see_own_piglets"
    ON public.piglets
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_piglets" ON public.piglets;
CREATE POLICY "users_crud_own_piglets"
    ON public.piglets
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Service Receipts
ALTER TABLE public.service_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_receipts" ON public.service_receipts;
CREATE POLICY "users_see_own_receipts"
    ON public.service_receipts
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_receipts" ON public.service_receipts;
CREATE POLICY "users_crud_own_receipts"
    ON public.service_receipts
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- App State
ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_see_own_app_state" ON public.app_state;
CREATE POLICY "users_see_own_app_state"
    ON public.app_state
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "users_crud_own_app_state" ON public.app_state;
CREATE POLICY "users_crud_own_app_state"
    ON public.app_state
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Replica Identity para Realtime
ALTER TABLE public.properties REPLICA IDENTITY FULL;
ALTER TABLE public.producers REPLICA IDENTITY FULL;
ALTER TABLE public.reproductive_cycles REPLICA IDENTITY FULL;
ALTER TABLE public.farrowing_records REPLICA IDENTITY FULL;
ALTER TABLE public.piglets REPLICA IDENTITY FULL;
ALTER TABLE public.service_receipts REPLICA IDENTITY FULL;
ALTER TABLE public.app_state REPLICA IDENTITY FULL;
