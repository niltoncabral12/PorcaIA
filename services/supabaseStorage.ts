import { supabase } from '../lib/supabase';
import { AppState, AppSettings } from '../types';

const DEFAULT_SETTINGS: AppSettings = {
    gestationDays: 114,
    heatIntervalMin: 4,
    heatIntervalMax: 7,
    estrousCycleDays: 21,
    alertDaysAdvance: 5,
    availableHormones: ['PG600', 'OvuGel', 'Regumate', 'Altresyn'],
    sowBreeds: ['SRD', 'Duroc', 'Pietrain', 'Large White', 'Landrace', 'Híbrido', 'Mistura', 'R. Terra'],
    boarBreeds: ['Large White', 'Landrace', 'Duroc', 'Pietrain'],
    pricing: {
        hormonePerSow: 2500,
        laborPerService: 3500,
        semenMaternal: 10000,
        semenFinalizador: 8000,
    }
};

const DEFAULT_STATE: AppState = {
    producers: [],
    activeProducerId: null,
    property: { ownerName: '', contact: '', location: '' },
    cycles: [],
    settings: DEFAULT_SETTINGS,
};

// Debounce para evitar salvar muitas vezes seguidas
let saveTimeout: ReturnType<typeof setTimeout> | null = null;

// ==========================================
// CARREGAR ESTADO COMPLETO DO SUPABASE
// ==========================================
export const loadStateFromSupabase = async (): Promise<AppState | null> => {
    try {
        const { data, error } = await supabase
            .from('app_state')
            .select('data')
            .eq('id', 'global')
            .single();

        if (error) {
            if (error.code === 'PGRST116') { // Código para "não encontrado"
                console.log('Sem dados no Supabase, iniciando novo estado.');
                return DEFAULT_STATE;
            }
            console.error('Erro ao consultar Supabase:', error);
            return null;
        }

        if (!data) return DEFAULT_STATE;

        const savedState = data.data as AppState;

        // Garantir que todos os campos existem (proteção contra dados parciais)
        return {
            producers: savedState.producers || [],
            activeProducerId: savedState.activeProducerId || null,
            property: savedState.property || DEFAULT_STATE.property,
            cycles: savedState.cycles || [],
            settings: savedState.settings || DEFAULT_SETTINGS,
        };
    } catch (err) {
        console.error('Erro fatal ao carregar do Supabase:', err);
        return null;
    }
};

// ==========================================
// SALVAR ESTADO COMPLETO NO SUPABASE
// ==========================================
export const saveStateToSupabase = async (state: AppState): Promise<void> => {
    // Debounce: esperar 1.5s antes de salvar para evitar spam
    if (saveTimeout) clearTimeout(saveTimeout);

    saveTimeout = setTimeout(async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const userId = session?.user?.id;
            const userName = session?.user?.user_metadata?.name || 'Técnico';

            const { error } = await supabase
                .from('app_state')
                .upsert({
                    id: 'global',
                    data: state,
                    updated_at: new Date().toISOString(),
                    updated_by: userId,
                    updated_by_name: userName,
                }, { onConflict: 'id' });

            if (error) {
                console.error('Erro ao salvar no Supabase:', error);
            }
        } catch (err) {
            console.error('Erro de conexão ao salvar:', err);
        }
    }, 1500);
};
