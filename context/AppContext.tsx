
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { AppState, ReproductiveCycle, Producer, AppSettings, SowData, ServiceReceipt } from '../types';
import { loadStateFromSupabase, saveStateToSupabase } from '../services/supabaseStorage';
import { useAuth } from './AuthContext';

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
    const [state, setState] = useState<AppState>({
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
    });

    useEffect(() => {
        if (isAuthenticated) {
            setIsLoading(true);
            loadStateFromSupabase().then(supabaseState => {
                setState(supabaseState);
                setIsLoading(false);
            });
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (isAuthenticated && !isLoading) {
            saveStateToSupabase(state);
        }
    }, [state, isAuthenticated, isLoading]);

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
    }, []);

    const updateCycleInState = useCallback((updatedCycle: ReproductiveCycle) => {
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
    }, []);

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
