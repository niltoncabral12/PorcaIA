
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
  let totalSowsInseminated = 0;

  const today = new Date().toISOString().split('T')[0];
  let predictedInseminations = 0;

  // Processamento de Ciclos e Partos
  cycles.forEach(cycle => {
    // Contamos porcas em ciclos que já deveriam ter parido ou que têm resultado
    totalSowsInseminated += cycle.sows.length;

    if (cycle.status === 'active') {
      activeCyclesCount++;
      if (cycle.inseminationDate >= today) {
        predictedInseminations += cycle.sows.length;
      }
    }

    cycle.sows.forEach(sow => {
      // Um parto é contabilizado se o resultado foi um nascimento (mesmo que natimorto total)
      if (sow.farrowing?.outcome === 'Nascimento') {
        const f = sow.farrowing;
        totalFarrowings++;
        
        // Garantir que totalBorn seja consistente
        const calcTotal = (f.bornAlive || 0) + (f.stillborn || 0) + (f.mummified || 0);
        const actualTotal = Math.max(f.totalBorn || 0, calcTotal);
        
        totalBorn += actualTotal;
        bornAlive += (f.bornAlive || 0);
        stillborn += (f.stillborn || 0);
        mummified += (f.mummified || 0);

        if (f.piglets && f.piglets.length > 0) {
          f.piglets.forEach(p => {
            if (p.birthWeight) {
              totalBirthWeight += p.birthWeight;
              weightCount++;
            }
          });
        } else if (f.avgWeight) {
          totalBirthWeight += f.avgWeight * (f.bornAlive || 0);
          weightCount += (f.bornAlive || 0);
        }
      }
    });
  });

  const avgPigletsPerFarrowing = totalFarrowings > 0 ? totalBorn / totalFarrowings : 0;
  const mortalityRate = totalBorn > 0 ? ((stillborn + mummified) / totalBorn) * 100 : 0;
  const avgBirthWeight = weightCount > 0 ? totalBirthWeight / weightCount : 0;
  const birthRate = totalSowsInseminated > 0 ? (totalFarrowings / totalSowsInseminated) * 100 : 0;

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

  // Breakdown por produtor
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
          const f = s.farrowing;
          const calcTotal = (f.bornAlive || 0) + (f.stillborn || 0) + (f.mummified || 0);
          pTotalBorn += Math.max(f.totalBorn || 0, calcTotal);
          pStillborn += (f.stillborn || 0);
          pMummified += (f.mummified || 0);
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

  // Chart data: Agrupar por mês e ordenar cronologicamente
  const monthStats = new Map<string, { count: number, timestamp: number }>();
  cycles.forEach(cycle => {
    const d = new Date(cycle.startDate);
    const monthKey = d.toLocaleString('pt-PT', { month: 'short' });
    const yearKey = d.getFullYear();
    const key = `${monthKey}/${yearKey}`;
    
    if (!monthStats.has(key)) {
      monthStats.set(key, { count: 0, timestamp: new Date(d.getFullYear(), d.getMonth(), 1).getTime() });
    }
    const stat = monthStats.get(key)!;
    stat.count++;
  });

  const cyclesByMonth = Array.from(monthStats.entries())
    .map(([name, stat]) => ({ name, value: stat.count, timestamp: stat.timestamp }))
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-6)
    .map(({ name, value }) => ({ name, value }));

  const breedUsageMap = new Map<string, number>();

  // Dicionário de normalização para raças comuns (evita duplicatas por erros de digitação)
  const normalizeBreed = (name: string): string => {
    const n = name.trim().toLowerCase();
    if (n.startsWith('duroc') || n === 'durok' || n === 'durock') return 'Duroc';
    if (n.startsWith('large white') || n === 'lw') return 'Large White';
    if (n.startsWith('landrace') || n === 'ld') return 'Landrace';
    if (n.startsWith('pietrain') || n === 'pietrai') return 'Pietrain';
    
    // Retorna com a primeira letra maiúscula se não for mapeada
    return name.trim().split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');
  };

  // 1. Contabilizar Demanda/Uso nos Ciclos (Raça Macho selecionada nas Matrizes)
  cycles.forEach(c => {
    c.sows.forEach(sow => {
      if (sow.boarBreed) {
        const breed = normalizeBreed(sow.boarBreed);
        breedUsageMap.set(breed, (breedUsageMap.get(breed) || 0) + 1);
      }
    });

    // Fallback: Se por algum motivo as porcas não tiverem a raça, mas o ciclo tiver rastreabilidade definida
    if (c.sows.length > 0 && (!c.sows[0].boarBreed || c.sows[0].boarBreed === 'Não Definido')) {
       if (c.semenTraceabilityMap) {
         Object.keys(c.semenTraceabilityMap).forEach(breedKey => {
           const breed = normalizeBreed(breedKey);
           // Adicionamos o proporcional de porcas se o dado estiver no nível do ciclo
           // Mas para evitar duplicidade, só fazemos se a porca não tiver breed
           const targetSowsCount = c.sows.filter(s => !s.boarBreed || s.boarBreed === 'Não Definido').length;
           if (targetSowsCount > 0) {
             breedUsageMap.set(breed, (breedUsageMap.get(breed) || 0) + targetSowsCount);
           }
         });
       } else if (c.semenTraceability?.boarId) {
          const breed = normalizeBreed(c.semenTraceability.boarId);
          const targetSowsCount = c.sows.filter(s => !s.boarBreed || s.boarBreed === 'Não Definido').length;
          breedUsageMap.set(breed, (breedUsageMap.get(breed) || 0) + targetSowsCount);
       }
    }
  });

  // 2. Formatar dados para o gráfico e tabela
  const boarBreedData = Array.from(breedUsageMap.entries())
    .map(([name, value]) => ({
      name,
      value,
      usage: value
    }))
    .sort((a, b) => b.value - a.value);

  return {
    avgPigletsPerFarrowing,
    mortalityRate,
    avgBirthWeight,
    birthRate,
    activeCyclesCount,
    totalSowsCount,
    cyclesByMonth,
    categoryData,
    boarBreedData,
    totalBorn,
    totalPigletsCount: totalBorn,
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
    calculateStats(filteredCycles, activeProducer ? [activeProducer] : state.producers),
    [filteredCycles, activeProducer, state.producers]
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
