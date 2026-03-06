
import { useMemo } from 'react';
import { AppState, ReproductiveCycle, Producer } from '../types';

export const calculateStats = (cycles: ReproductiveCycle[], producers: Producer[]) => {
  let totalBorn = 0;
  let bornAlive = 0;
  let stillborn = 0;
  let mummified = 0;
  let totalBirthWeight = 0;
  let weightCount = 0;
  let totalFarrowings = 0;
  let activeCyclesCount = 0;

  const today = new Date().toISOString().split('T')[0];
  let predictedInseminations = 0;

  // Processamento de Ciclos e Partos em menos iterações
  cycles.forEach(cycle => {
    if (cycle.status === 'active') {
      activeCyclesCount++;
      if (cycle.inseminationDate >= today) {
        predictedInseminations += cycle.sows.length;
      }
    }

    cycle.sows.forEach(sow => {
      if (sow.farrowing?.outcome === 'Nascimento') {
        totalFarrowings++;
        totalBorn += (sow.farrowing.totalBorn || 0);
        bornAlive += (sow.farrowing.bornAlive || 0);
        stillborn += (sow.farrowing.stillborn || 0);
        mummified += (sow.farrowing.mummified || 0);

        if (sow.farrowing.piglets) {
          sow.farrowing.piglets.forEach(p => {
            if (p.birthWeight) {
              totalBirthWeight += p.birthWeight;
              weightCount++;
            }
          });
        } else if (sow.farrowing.avgWeight) {
          totalBirthWeight += sow.farrowing.avgWeight * (sow.farrowing.totalBorn || 0);
          weightCount += (sow.farrowing.totalBorn || 0);
        }
      }
    });
  });

  const avgPigletsPerFarrowing = totalFarrowings > 0 ? totalBorn / totalFarrowings : 0;
  const mortalityRate = totalBorn > 0 ? ((stillborn + mummified) / totalBorn) * 100 : 0;
  const avgBirthWeight = weightCount > 0 ? totalBirthWeight / weightCount : 0;

  // Dados de Produtores
  let totalSowsCount = 0;
  const categoryMap = new Map<string, number>();

  producers.forEach(p => {
    totalSowsCount += (p.sows?.length || 0);
    p.sows?.forEach(sow => {
      categoryMap.set(sow.category, (categoryMap.get(sow.category) || 0) + 1);
    });
  });

  const categoryData = Array.from(categoryMap.entries()).map(([name, value]) => ({ name, value }));

  // Breakdown por produtor (um pouco mais pesado, mantemos se necessário)
  const producerBreakdown = producers.map(producer => {
    const pCycles = cycles.filter(c => c.producerId === producer.id);
    let pTotalBorn = 0;
    let pStillborn = 0;
    let pMummified = 0;
    let pFarrowCount = 0;

    pCycles.forEach(c => {
      c.sows.forEach(s => {
        if (s.farrowing?.outcome === 'Nascimento') {
          pFarrowCount++;
          pTotalBorn += (s.farrowing.totalBorn || 0);
          pStillborn += (s.farrowing.stillborn || 0);
          pMummified += (s.farrowing.mummified || 0);
        }
      });
    });

    return {
      id: producer.id,
      name: producer.name,
      farmName: producer.farmName,
      cyclesCount: pCycles.length,
      avgPiglets: pFarrowCount > 0 ? pTotalBorn / pFarrowCount : 0,
      mortalityRate: pTotalBorn > 0 ? ((pStillborn + pMummified) / pTotalBorn) * 100 : 0,
      totalBorn: pTotalBorn
    };
  }).sort((a, b) => b.totalBorn - a.totalBorn);

  // Chart data
  const monthMap = new Map<string, number>();
  cycles.slice(-50).forEach(cycle => { // Limitar scan para performance
    const month = new Date(cycle.startDate).toLocaleString('pt-PT', { month: 'short' });
    monthMap.set(month, (monthMap.get(month) || 0) + 1);
  });
  const cyclesByMonth = Array.from(monthMap.entries()).map(([name, value]) => ({ name, value })).slice(-6);

  const breedMap = new Map<string, number>();
  cycles.flatMap(c => c.sows).forEach(sow => {
    const breed = sow.boarBreed || 'Não Definido';
    breedMap.set(breed, (breedMap.get(breed) || 0) + 1);
  });
  const boarBreedData = Array.from(breedMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  return {
    avgPigletsPerFarrowing,
    mortalityRate,
    avgBirthWeight,
    activeCyclesCount,
    totalSowsCount,
    cyclesByMonth,
    categoryData,
    boarBreedData,
    totalBorn,
    totalPigletsCount: totalBorn, // Alias para Dashboard Individual
    bornAlive,
    stillborn,
    mummified,
    totalFarrowings,
    producerBreakdown,
    predictedInseminations
  };
};

export const useProducerData = (state: AppState) => {
  const activeProducer = useMemo(() =>
    state.producers.find(p => p.id === state.activeProducerId) || null,
    [state.producers, state.activeProducerId]
  );

  const filteredCycles = useMemo(() =>
    state.cycles.filter(c => !state.activeProducerId || c.producerId === state.activeProducerId),
    [state.cycles, state.activeProducerId]
  );

  const stats = useMemo(() =>
    calculateStats(filteredCycles, state.producers),
    [filteredCycles, state.producers]
  );

  const globalStats = useMemo(() =>
    calculateStats(state.cycles, state.producers),
    [state.cycles, state.producers]
  );

  return {
    activeProducer,
    filteredCycles,
    stats,
    globalStats
  };
};

export const useIndividualStats = (state: AppState, producerId: string | null) => {
  return useMemo(() => {
    const emptyStats = calculateStats([], []);
    if (!producerId) return { producer: null, cycles: [], individualStats: emptyStats };

    const producer = state.producers.find(p => p.id === producerId);
    if (!producer) return { producer: null, cycles: [], individualStats: emptyStats };

    const cycles = state.cycles.filter(c => c.producerId === producerId);

    // Calcula estatísticas apenas para este produtor
    const stats = calculateStats(cycles, [producer]);

    return {
      producer,
      cycles,
      individualStats: stats
    };
  }, [state.producers, state.cycles, producerId]);
};
