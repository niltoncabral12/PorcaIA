import { supabase } from '../lib/supabase';
import { AppState, Producer, ReproductiveCycle, AppSettings } from '../types';

const SETTINGS_KEY = 'progene_settings';
const ACTIVE_PRODUCER_KEY = 'progene_active_id';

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

// ==========================================
// PRODUTORES — CRUD via Supabase
// ==========================================

export const fetchProducers = async (): Promise<Producer[]> => {
    const { data, error } = await supabase
        .from('produtores')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Erro ao buscar produtores:', error);
        return [];
    }

    // Mapear dados do Supabase para o formato Producer do app
    return (data || []).map(row => ({
        id: row.id,
        name: row.nome,
        farmName: '',
        contact: row.contacto || '',
        email: '',
        location: row.localizacao || '',
        island: '',
        municipality: '',
        coordinates: '',
        productionSystem: 'Semi-intensivo' as const,
        installedCapacity: 0,
        technicalNotes: '',
        registrationPhase: 'Ativo' as const,
        sows: [],
        boars: [],
        _createdBy: row.created_by,
        _createdByName: row.created_by_name,
    }));
};

export const saveProducer = async (producer: Producer): Promise<boolean> => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    const userName = session?.user?.user_metadata?.name || 'Técnico';

    const { error } = await supabase
        .from('produtores')
        .upsert({
            id: producer.id,
            nome: producer.name,
            contacto: producer.contact,
            localizacao: producer.location,
            created_by: userId,
            created_by_name: userName,
        }, { onConflict: 'id' });

    if (error) {
        console.error('Erro ao salvar produtor:', error);
        return false;
    }
    return true;
};

export const deleteProducer = async (id: string): Promise<boolean> => {
    const { error } = await supabase
        .from('produtores')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Erro ao deletar produtor:', error);
        return false;
    }
    return true;
};

// ==========================================
// ANIMAIS — Salvar matrizes/varrões no Supabase
// ==========================================

export const saveSowsForProducer = async (producerId: string, sows: any[]): Promise<boolean> => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    const userName = session?.user?.user_metadata?.name || 'Técnico';

    // Para cada matriz, upsert no Supabase
    for (const sow of sows) {
        const { error } = await supabase
            .from('animais')
            .upsert({
                id: sow.id,
                produtor_id: producerId,
                identificacao: sow.id,
                raca: sow.breed || '',
                data_nascimento: sow.birthDate || null,
                status_reprodutivo: sow.status || 'Ativo',
                created_by: userId,
                created_by_name: userName,
            }, { onConflict: 'id' });

        if (error) {
            console.error('Erro ao salvar animal:', error);
        }
    }
    return true;
};

// ==========================================
// EVENTOS — Salvar ciclos reprodutivos no Supabase
// ==========================================

export const saveEventForAnimal = async (animalId: string, event: any): Promise<boolean> => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id;
    const userName = session?.user?.user_metadata?.name || 'Técnico';

    const { error } = await supabase
        .from('eventos_reprodutivos')
        .upsert({
            id: event.id,
            animal_id: animalId,
            tipo_evento: event.tipo_evento || 'Inseminação',
            data_evento: event.data_evento,
            proxima_data: event.proxima_data || null,
            observacoes: event.observacoes || '',
            created_by: userId,
            created_by_name: userName,
        }, { onConflict: 'id' });

    if (error) {
        console.error('Erro ao salvar evento:', error);
        return false;
    }
    return true;
};

// ==========================================
// ESTADO COMPLETO — Load & Save (híbrido)
// Os dados dos produtores vêm do Supabase.
// Configurações e ciclos detalhados ficam no localStorage
// até a migração completa.
// ==========================================

export const loadStateFromSupabase = async (): Promise<AppState> => {
    const producers = await fetchProducers();

    // Configurações e ciclos ainda do localStorage (migração gradual)
    const settingsJson = localStorage.getItem(SETTINGS_KEY);
    const settings: AppSettings = settingsJson ? JSON.parse(settingsJson) : DEFAULT_SETTINGS;
    const activeProducerId = localStorage.getItem(ACTIVE_PRODUCER_KEY);

    // Carregar ciclos do localStorage para cada produtor
    const cycles: ReproductiveCycle[] = [];
    for (const p of producers) {
        const cyclesJson = localStorage.getItem(`progene_cycles_${p.id}`);
        if (cyclesJson) {
            cycles.push(...JSON.parse(cyclesJson));
        }
    }

    const activeProducer = activeProducerId ? producers.find(p => p.id === activeProducerId) : null;

    return {
        producers,
        activeProducerId,
        settings,
        cycles,
        property: activeProducer ? {
            ownerName: activeProducer.name,
            contact: activeProducer.contact,
            location: activeProducer.location,
        } : { ownerName: '', contact: '', location: '' },
    };
};

export const saveStateToSupabase = async (state: AppState): Promise<void> => {
    // Salvar configurações localmente
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));

    if (state.activeProducerId) {
        localStorage.setItem(ACTIVE_PRODUCER_KEY, state.activeProducerId);
        // Salvar ciclos do produtor ativo
        const activeCycles = state.cycles.filter(c => c.producerId === state.activeProducerId);
        localStorage.setItem(`progene_cycles_${state.activeProducerId}`, JSON.stringify(activeCycles));
    }

    // Salvar cada produtor no Supabase
    for (const producer of state.producers) {
        await saveProducer(producer);
    }
};
