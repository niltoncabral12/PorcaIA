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
    serviceReceipts: [],
    settings: DEFAULT_SETTINGS,
};

// Debounce para evitar salvar muitas vezes seguidas
let saveTimeout: ReturnType<typeof setTimeout> | null = null;

// ==========================================
// CARREGAR ESTADO COMPLETO DO SUPABASE
// ==========================================
export const loadStateFromSupabase = async (): Promise<{ state: AppState; lastUpdated: string } | null> => {
    try {
        const { data, error } = await supabase
            .from('app_state')
            .select('id, data, updated_at');

        if (error) {
            console.error('Erro ao consultar Supabase:', error);
            return null;
        }

        if (!data || data.length === 0) {
            return { state: DEFAULT_STATE, lastUpdated: new Date(0).toISOString() };
        }

        // Encontrar o timestamp mais recente da nuvem
        const latestTime = data.reduce((latest, record) => {
            if (!record.updated_at) return latest;
            const recordTime = new Date(record.updated_at).getTime();
            return recordTime > latest ? recordTime : latest;
        }, 0);
        const lastUpdated = new Date(latestTime).toISOString();

        // Migração: Se o banco ainda estiver no formato antigo ('global'), carregamos ele
        const globalRecord = data.find(r => r.id === 'global');
        if (globalRecord && data.length === 1) {
            const savedState = globalRecord.data as AppState;
            return {
                state: {
                    producers: savedState.producers || [],
                    activeProducerId: savedState.activeProducerId || null,
                    property: savedState.property || DEFAULT_STATE.property,
                    cycles: savedState.cycles || [],
                    serviceReceipts: savedState.serviceReceipts || [],
                    settings: savedState.settings || DEFAULT_SETTINGS,
                },
                lastUpdated
            };
        }

        // Novo formato estruturado (dados divididos por módulo em vez de um grande JSON)
        return {
            state: {
                producers: data.find(r => r.id === 'producers')?.data || [],
                activeProducerId: null, // Tela limpa por segurança ao carregar em outro aparelho
                property: data.find(r => r.id === 'property')?.data || DEFAULT_STATE.property,
                cycles: data.find(r => r.id === 'cycles')?.data || [],
                serviceReceipts: data.find(r => r.id === 'serviceReceipts')?.data || [],
                settings: data.find(r => r.id === 'settings')?.data || DEFAULT_SETTINGS,
            },
            lastUpdated
        };
    } catch (err) {
        console.error('Erro fatal ao carregar do Supabase:', err);
        return null;
    }
};

// ==========================================
// SALVAR ESTADO COMPLETO NO SUPABASE
// ==========================================
export const saveStateToSupabase = async (state: AppState, immediate: boolean = false): Promise<void> => {
    // Debounce: esperar 1.5s antes de salvar para evitar spam
    if (saveTimeout) clearTimeout(saveTimeout);

    const performSave = async () => {
        try {
            // MODELO DE DADOS COMPARTILHADO:
            // Todos os técnicos autenticados da Progene compartilham o mesmo conjunto de dados
            // (uma única linha por tipo em 'app_state', sem partição por usuário). As políticas
            // RLS permitem leitura/escrita a qualquer técnico autenticado; 'updated_by' serve
            // apenas como registro de auditoria (quem fez a última alteração).
            const { data: { session } } = await supabase.auth.getSession();
            const userId = session?.user?.id;

            if (!userId) {
                console.warn('⚠️ Não é possível salvar no Supabase: Usuário não autenticado.');
                return;
            }

            const userName = session?.user?.user_metadata?.name || 'Técnico';
            const timestamp = new Date().toISOString();

            // Dividindo o estado em várias linhas para evitar estourar o limite
            // e proteger contra corrupção geral de arquivo (Option 4).
            const recordsToSave = [
                { id: 'producers', data: state.producers, updated_at: timestamp, updated_by: userId, updated_by_name: userName },
                { id: 'cycles', data: state.cycles, updated_at: timestamp, updated_by: userId, updated_by_name: userName },
                { id: 'serviceReceipts', data: state.serviceReceipts || [], updated_at: timestamp, updated_by: userId, updated_by_name: userName },
                { id: 'settings', data: state.settings, updated_at: timestamp, updated_by: userId, updated_by_name: userName },
                { id: 'property', data: state.property, updated_at: timestamp, updated_by: userId, updated_by_name: userName }
            ];

            const { error } = await supabase
                .from('app_state')
                .upsert(recordsToSave, { onConflict: 'id' });

            if (error) {
                console.error('Erro ao salvar no Supabase:', error);
            } else {
                console.log('✅ Dados salvos com segurança (modelo de equipe compartilhado).');
            }
        } catch (err) {
            console.error('Erro de conexão ao salvar:', err);
        }
    };

    if (immediate) {
        await performSave();
    } else {
        saveTimeout = setTimeout(performSave, 1500);
    }
};
