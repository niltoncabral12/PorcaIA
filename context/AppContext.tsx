
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import localforage from 'localforage';
import { AppState, ReproductiveCycle, Producer, AppSettings, SowData, ServiceReceipt } from '../types';
import { loadStateFromSupabase, saveStateToSupabase } from '../services/supabaseStorage';
import { sendCycleToWebhook } from '../services/webhookService';
import { useAuth } from './AuthContext';

// Configura o LocalForage para usar IndexedDB
localforage.config({
    name: 'ProgeneDB',
    storeName: 'app_state'
});

const DEFAULT_STATE: AppState = {
    producers: [],
    activeProducerId: null,
    property: { ownerName: '', contact: '', location: '' },
    cycles: [],
    serviceReceipts: [],
    settings: {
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
    }
};

interface AppContextType {
    state: AppState;
    setState: React.Dispatch<React.SetStateAction<AppState>>;
    updateState: (newState: Partial<AppState>) => void;
    saveCycle: (cycle: ReproductiveCycle) => void;
    updateCycleInState: (updatedCycle: ReproductiveCycle) => void;
    deleteCycle: (id: string) => void;
    updateSettings: (newSettings: AppSettings) => void;
    saveServiceReceipt: (receipt: ServiceReceipt) => void;
    deleteServiceReceipt: (id: string) => void;
    isLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { isAuthenticated } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [isDataLoaded, setIsDataLoaded] = useState(false);
    const [state, setState] = useState<AppState>(DEFAULT_STATE);

    useEffect(() => {
        const initializeApp = async () => {
            if (!isAuthenticated) return;
            
            setIsLoading(true);
            
            // 1. Tentar carregar do IndexedDB primeiro (super rápido e sem limite de 5MB)
            try {
                const localData = await localforage.getItem<AppState>('progene_backup');
                if (localData) {
                    setState(localData);
                }
            } catch (e) {
                console.error('Erro ao ler backup local via IndexedDB', e);
            }

            // 2. Sincronizar com a nuvem (Supabase)
            const supabaseState = await loadStateFromSupabase();
            if (supabaseState) {
                setState(supabaseState);
                setIsDataLoaded(true);
                // Atualizar backup local com os dados mais recentes da nuvem
                await localforage.setItem('progene_backup', supabaseState);
            } else {
                console.error('Falha ao sincronizar com nuvem. Mantendo dados locais (IndexedDB) para segurança.');
                // Define isDataLoaded para permitir edições offline seguras
                setIsDataLoaded(true);
            }
            
            setIsLoading(false);
        };

        initializeApp();
    }, [isAuthenticated]);

    const prevStateRef = useRef<AppState | null>(null);

    useEffect(() => {
        if (isAuthenticated && !isLoading && isDataLoaded) {
            const currentSowsCount = state.producers.reduce((acc, p) => acc + (p.sows?.length || 0), 0);
            const prevSowsCount = prevStateRef.current ? prevStateRef.current.producers.reduce((acc, p) => acc + (p.sows?.length || 0), 0) : 0;

            const currentBoarsCount = state.producers.reduce((acc, p) => acc + (p.boars?.length || 0), 0);
            const prevBoarsCount = prevStateRef.current ? prevStateRef.current.producers.reduce((acc, p) => acc + (p.boars?.length || 0), 0) : 0;

            const isDeletion = prevStateRef.current && (
                state.producers.length < prevStateRef.current.producers.length ||
                state.cycles.length < prevStateRef.current.cycles.length ||
                (state.serviceReceipts || []).length < (prevStateRef.current.serviceReceipts || []).length ||
                currentSowsCount < prevSowsCount ||
                currentBoarsCount < prevBoarsCount
            );

            saveStateToSupabase(state, !!isDeletion);
            // Salvar sempre no IndexedDB como redundância local robusta
            localforage.setItem('progene_backup', state).catch(e => console.error('Erro ao salvar no IndexedDB:', e));
            
            prevStateRef.current = state;
        } else if (isDataLoaded) {
            prevStateRef.current = state;
        }
    }, [state, isAuthenticated, isLoading, isDataLoaded]);

    const updateState = useCallback((newState: Partial<AppState>) => {
        setState(prev => {
            if (newState.activeProducerId && newState.activeProducerId !== prev.activeProducerId) {
                const producer = prev.producers.find(p => p.id === newState.activeProducerId);
                return {
                    ...prev,
                    ...newState,
                    property: producer ? {
                        ownerName: producer.name,
                        contact: producer.contact,
                        location: producer.location
                    } : prev.property
                };
            }
            return { ...prev, ...newState };
        });
    }, []);

    const saveCycle = useCallback((cycle: ReproductiveCycle) => {
        if (state.settings.webhookUrl) {
            sendCycleToWebhook(state.settings.webhookUrl, cycle, state.producers);
        }
        setState(prev => {
            // 1. Atualizar banco de produtores com novas matrizes se necessário
            const updatedProducers = prev.producers.map(p => {
                if (p.id === cycle.producerId) {
                    const existingSowIds = new Set(p.sows.map(s => s.id));
                    const newSows = cycle.sows.filter(s => !existingSowIds.has(s.id));
                    return {
                        ...p,
                        sows: [...p.sows, ...newSows.map(s => ({ ...s, farrowing: undefined }))]
                    };
                }
                return p;
            });

            // 2. Atualizar Ciclos
            const exists = prev.cycles.find(c => c.id === cycle.id);
            let newCycles;
            if (exists) {
                newCycles = prev.cycles.map(c => c.id === cycle.id ? cycle : c);
            } else {
                newCycles = [cycle, ...prev.cycles];
            }

            return {
                ...prev,
                producers: updatedProducers,
                cycles: newCycles
            };
        });
    }, [state.settings.webhookUrl, state.producers]);

    const updateCycleInState = useCallback((updatedCycle: ReproductiveCycle) => {
        if (state.settings.webhookUrl) {
            sendCycleToWebhook(state.settings.webhookUrl, updatedCycle, state.producers);
        }
        setState(prev => {
            const oldCycle = prev.cycles.find(c => c.id === updatedCycle.id);

            const updatedProducers = prev.producers.map(p => {
                if (p.id === updatedCycle.producerId) {
                    const newSows = p.sows.map(sow => {
                        const cycleSow = updatedCycle.sows.find(s => s.id === sow.id);
                        if (cycleSow && cycleSow.farrowing) {
                            const newSow = { ...sow };
                            newSow.lastFarrowingDate = cycleSow.farrowing.actualDate;

                            if (cycleSow.farrowing.weaningDate) {
                                newSow.lastWeaningDate = cycleSow.farrowing.weaningDate;
                            }

                            const oldCycleSow = oldCycle?.sows.find(s => s.id === sow.id);
                            const isNewFarrowing = !oldCycleSow?.farrowing && cycleSow.farrowing;
                            if (isNewFarrowing && cycleSow.farrowing.outcome === 'Nascimento') {
                                newSow.parity = (newSow.parity || 0) + 1;
                            }

                            // Atualizar histórico (Dossiê)
                            const currentHistory = newSow.history || [];
                            // Adicionamos o ID do ciclo ao farrowing para controle
                            const farrowingWithCycle = { ...cycleSow.farrowing, cycleId: updatedCycle.id };
                            
                            // Verificar se já existe registro deste ciclo no histórico
                            const historyIndex = currentHistory.findIndex(h => h.cycleId === updatedCycle.id);
                            if (historyIndex >= 0) {
                                // Atualiza o registro existente
                                currentHistory[historyIndex] = farrowingWithCycle;
                            } else {
                                // Adiciona novo registro
                                currentHistory.push(farrowingWithCycle);
                            }
                            newSow.history = currentHistory;

                            return newSow;
                        }
                        return sow;
                    });
                    return { ...p, sows: newSows };
                }
                return p;
            });

            return {
                ...prev,
                producers: updatedProducers,
                cycles: prev.cycles.map(c => c.id === updatedCycle.id ? updatedCycle : c)
            };
        });
    }, [state.settings.webhookUrl, state.producers]);

    const deleteCycle = useCallback((id: string) => {
        setState(prev => ({
            ...prev,
            cycles: prev.cycles.filter(c => c.id !== id)
        }));
    }, []);

    const saveServiceReceipt = useCallback((receipt: ServiceReceipt) => {
        setState(prev => {
            const receipts = prev.serviceReceipts || [];
            const exists = receipts.find(r => r.id === receipt.id);
            let newReceipts;
            if (exists) {
                newReceipts = receipts.map(r => r.id === receipt.id ? receipt : r);
            } else {
                newReceipts = [receipt, ...receipts];
            }
            return { ...prev, serviceReceipts: newReceipts };
        });
    }, []);

    const deleteServiceReceipt = useCallback((id: string) => {
        setState(prev => ({
            ...prev,
            serviceReceipts: (prev.serviceReceipts || []).filter(r => r.id !== id)
        }));
    }, []);

    const updateSettings = useCallback((newSettings: AppSettings) => {
        setState(prev => ({ ...prev, settings: newSettings }));
    }, []);

    const value = useMemo(() => ({
        state,
        setState,
        updateState,
        saveCycle,
        updateCycleInState,
        deleteCycle,
        updateSettings,
        saveServiceReceipt,
        deleteServiceReceipt,
        isLoading
    }), [state, updateState, saveCycle, updateCycleInState, deleteCycle, updateSettings, saveServiceReceipt, deleteServiceReceipt, isLoading]);

    return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useApp must be used within an AppProvider');
    }
    return context;
};
