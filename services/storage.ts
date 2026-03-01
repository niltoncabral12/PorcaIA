
import { AppState, ReproductiveCycle, Producer, SowData, BoarData, PigletRecord, AppSettings } from '../types';

const STORAGE_KEY = 'suinocontrol_data';
const PRODUCERS_KEY = 'progene_producers';
const SETTINGS_KEY = 'progene_settings';
const ACTIVE_PRODUCER_KEY = 'progene_active_id';
const CYCLES_PREFIX = 'progene_cycles_';

const DEFAULT_STATE: AppState = {
  producers: [],
  activeProducerId: null,
  property: {
    ownerName: '',
    contact: '',
    location: '',
  },
  cycles: [],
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
      semenMaternal: 10000, // 5000 * 2 doses
      semenFinalizador: 8000, // 4000 * 2 doses
    }
  }
};

export const getProducers = (): Producer[] => {
  const saved = localStorage.getItem(PRODUCERS_KEY);
  return saved ? JSON.parse(saved) : [];
};

export const getCyclesByProducer = (producerId: string): ReproductiveCycle[] => {
  const saved = localStorage.getItem(`${CYCLES_PREFIX}${producerId}`);
  return saved ? JSON.parse(saved) : [];
};

export const getAllCycles = (producers: Producer[]): ReproductiveCycle[] => {
  return producers.flatMap(p => getCyclesByProducer(p.id));
};

export const getSowsByProducer = (producerId: string): SowData[] => {
  const producers = getProducers();
  const producer = producers.find(p => p.id === producerId);
  return producer?.sows || [];
};

export const getBoarsByProducer = (producerId: string): BoarData[] => {
  const producers = getProducers();
  const producer = producers.find(p => p.id === producerId);
  return producer?.boars || [];
};

export const getPigletsByProducer = (producerId: string): PigletRecord[] => {
  const cycles = getCyclesByProducer(producerId);
  return cycles.flatMap(c =>
    c.sows.flatMap(s => s.farrowing?.piglets || [])
  );
};

export const loadState = (): AppState => {
  // 1. Try granular storage first
  const producersJson = localStorage.getItem(PRODUCERS_KEY);
  const settingsJson = localStorage.getItem(SETTINGS_KEY);
  const activeId = localStorage.getItem(ACTIVE_PRODUCER_KEY);

  if (producersJson) {
    const producers: Producer[] = JSON.parse(producersJson);
    const settings: AppSettings = settingsJson ? JSON.parse(settingsJson) : DEFAULT_STATE.settings;
    const activeProducerId = activeId; // Mantenha null se não houver um ativo

    // Agora carregamos TODOS os ciclos para visões globais
    const cycles = getAllCycles(producers);

    const activeProducer = activeProducerId ? producers.find(p => p.id === activeProducerId) : null;

    return {
      ...DEFAULT_STATE,
      producers,
      settings,
      activeProducerId,
      cycles,
      property: activeProducer ? {
        ownerName: activeProducer.name,
        contact: activeProducer.contact,
        location: activeProducer.location,
      } : DEFAULT_STATE.property
    };
  }

  // 2. Fallback to old storage and migrate
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return DEFAULT_STATE;

  try {
    const state: AppState = JSON.parse(saved);

    // Migration: Ensure all entities have a producerId
    if (state.producers.length > 0) {
      state.producers = state.producers.map(producer => ({
        ...producer,
        sows: (producer.sows || []).map(sow => ({
          ...sow,
          producerId: sow.producerId || producer.id
        })),
        boars: (producer.boars || []).map(boar => ({
          ...boar,
          producerId: boar.producerId || producer.id
        }))
      }));

      if (state.cycles) {
        state.cycles = state.cycles.map(cycle => {
          const updatedCycle = { ...cycle };
          if (!updatedCycle.producerId) {
            const producer = state.producers.find(p =>
              p.name === cycle.property.ownerName &&
              p.location === cycle.property.location
            );
            if (producer) {
              updatedCycle.producerId = producer.id;
            }
          }

          if (updatedCycle.producerId) {
            updatedCycle.sows = (updatedCycle.sows || []).map(sow => {
              const updatedSow = { ...sow, producerId: sow.producerId || updatedCycle.producerId };
              if (updatedSow.farrowing?.piglets) {
                updatedSow.farrowing.piglets = updatedSow.farrowing.piglets.map(piglet => ({
                  ...piglet,
                  producerId: piglet.producerId || updatedCycle.producerId
                }));
              }
              return updatedSow;
            });
          }

          return updatedCycle;
        });

        // Split cycles by producer for granular storage
        const cyclesByProducer: Record<string, ReproductiveCycle[]> = {};
        state.cycles.forEach(c => {
          if (c.producerId) {
            if (!cyclesByProducer[c.producerId]) cyclesByProducer[c.producerId] = [];
            cyclesByProducer[c.producerId].push(c);
          }
        });

        Object.entries(cyclesByProducer).forEach(([id, cycles]) => {
          localStorage.setItem(`${CYCLES_PREFIX}${id}`, JSON.stringify(cycles));
        });
      }
    }

    return state;
  } catch {
    return DEFAULT_STATE;
  }
};

export const saveState = (state: AppState) => {
  localStorage.setItem(PRODUCERS_KEY, JSON.stringify(state.producers));
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));

  if (state.activeProducerId) {
    localStorage.setItem(ACTIVE_PRODUCER_KEY, state.activeProducerId);
    // IMPORTANTE: Salvar apenas os ciclos do produtor ativo no storage granular
    const activeCycles = state.cycles.filter(c => c.producerId === state.activeProducerId);
    localStorage.setItem(`${CYCLES_PREFIX}${state.activeProducerId}`, JSON.stringify(activeCycles));
  } else {
    localStorage.removeItem(ACTIVE_PRODUCER_KEY);
  }
};
