
import { useMemo } from 'react';
import { AppState, ReproductiveCycle, Producer } from '../types';

const calculateStats = (cycles: ReproductiveCycle[], producers: Producer[]) => {
  const farrowings = cycles.flatMap(c => c.sows).filter(s => s.farrowing?.outcome === 'Nascimento');
  const totalFarrowings = farrowings.length;
  
  const totalBorn = farrowings.reduce((acc, s) => acc + (s.farrowing?.totalBorn || 0), 0);
  const bornAlive = farrowings.reduce((acc, s) => acc + (s.farrowing?.bornAlive || 0), 0);
  const stillborn = farrowings.reduce((acc, s) => acc + (s.farrowing?.stillborn || 0), 0);
  const mummified = farrowings.reduce((acc, s) => acc + (s.farrowing?.mummified || 0), 0);
  
  let totalBirthWeight = 0;
  let weightCount = 0;
  
  farrowings.forEach(s => {
    if (s.farrowing?.piglets) {
      s.farrowing.piglets.forEach(p => {
        if (p.birthWeight) {
          totalBirthWeight += p.birthWeight;
          weightCount++;
        }
      });
    } else if (s.farrowing?.avgWeight) {
      totalBirthWeight += s.farrowing.avgWeight * (s.farrowing.totalBorn || 0);
      weightCount += (s.farrowing.totalBorn || 0);
    }
  });

  const avgPigletsPerFarrowing = totalFarrowings > 0 ? totalBorn / totalFarrowings : 0;
  const mortalityRate = totalBorn > 0 ? ((stillborn + mummified) / totalBorn) * 100 : 0;
  const avgBirthWeight = weightCount > 0 ? totalBirthWeight / weightCount : 0;
  const activeCyclesCount = cycles.filter(c => c.status === 'active').length;
  
  // Total sows across all producers
  const totalSowsCount = producers.reduce((acc, p) => acc + (p.sows?.length || 0), 0);
  
  // Category breakdown for ALL sows
  const allSows = producers.flatMap(p => p.sows || []);
  const categoryData = allSows.reduce((acc: { name: string, value: number }[], sow) => {
    const existing = acc.find(item => item.name === sow.category);
    if (existing) {
      existing.value += 1;
    } else {
      acc.push({ name: sow.category, value: 1 });
    }
    return acc;
  }, []);

  // Predicted inseminations (sows in active cycles not yet inseminated or scheduled)
  const today = new Date().toISOString().split('T')[0];
  const predictedInseminations = cycles
    .filter(c => c.status === 'active' && c.inseminationDate >= today)
    .reduce((acc, c) => acc + c.sows.length, 0);

  // Producer breakdown
  const producerBreakdown = producers.map(producer => {
    const pCycles = cycles.filter(c => c.producerId === producer.id);
    const pFarrowings = pCycles.flatMap(c => c.sows).filter(s => s.farrowing?.outcome === 'Nascimento');
    const pTotalBorn = pFarrowings.reduce((acc, s) => acc + (s.farrowing?.totalBorn || 0), 0);
    const pStillborn = pFarrowings.reduce((acc, s) => acc + (s.farrowing?.stillborn || 0), 0);
    const pMummified = pFarrowings.reduce((acc, s) => acc + (s.farrowing?.mummified || 0), 0);
    
    return {
      id: producer.id,
      name: producer.name,
      farmName: producer.farmName,
      cyclesCount: pCycles.length,
      avgPiglets: pFarrowings.length > 0 ? pTotalBorn / pFarrowings.length : 0,
      mortalityRate: pTotalBorn > 0 ? ((pStillborn + pMummified) / pTotalBorn) * 100 : 0,
      totalBorn: pTotalBorn
    };
  }).sort((a, b) => b.totalBorn - a.totalBorn);

  // Chart data
  const cyclesByMonth = cycles.reduce((acc: { name: string, value: number }[], cycle) => {
    const month = new Date(cycle.startDate).toLocaleString('pt-PT', { month: 'short' });
    const existing = acc.find(item => item.name === month);
    if (existing) {
      existing.value += 1;
    } else {
      acc.push({ name: month, value: 1 });
    }
    return acc;
  }, []).slice(-6);

  const boarBreedData = cycles.flatMap(c => c.sows).reduce((acc: { name: string, value: number }[], sow) => {
    const breed = sow.boarBreed || 'Não Definido';
    const existing = acc.find(item => item.name === breed);
    if (existing) {
      existing.value += 1;
    } else {
      acc.push({ name: breed, value: 1 });
    }
    return acc;
  }, []).sort((a, b) => b.value - a.value);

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

  const producerSows = useMemo(() => 
    activeProducer?.sows || [],
    [activeProducer]
  );

  const producerBoars = useMemo(() => 
    activeProducer?.boars || [],
    [activeProducer]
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
    producerSows,
    producerBoars,
    stats,
    globalStats
  };
};
