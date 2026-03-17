import React from 'react';
import { differenceInDays, addDays, parseISO } from 'date-fns';
import { ReproductiveCycle, SowData } from '../types';
import { formatDate } from './dateHelpers';
import { Calendar, CheckCircle, Clock, Syringe } from 'lucide-react';

export interface StatusInfo {
    label: string;
    dotColor: string;
    textColor?: string;
    dateLabel: string;
    letter: string;
    color?: string; // Para classes de fundo (bg-blue-50 etc)
    icon?: React.ReactNode;
    date?: string;
    days?: number;
}

/**
 * Lógica centralizada para determinar o status de um CICLO (Lote).
 */
export const getCycleStatusInfo = (cycle: ReproductiveCycle, settings: any): StatusInfo => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startDate = new Date(cycle.startDate);
    startDate.setHours(0, 0, 0, 0);
    const insDate = new Date(cycle.inseminationDate);
    insDate.setHours(0, 0, 0, 0);
    const dueDate = new Date(cycle.dueDate);
    dueDate.setHours(0, 0, 0, 0);

    const daysToParto = differenceInDays(dueDate, today);
    const daysToInsemination = differenceInDays(insDate, today);
    const daysSinceStart = differenceInDays(today, startDate);

    // 1. Ciclo Concluído (Parto já passou)
    if (daysToParto < 0) {
        return {
            label: 'Concluído',
            letter: 'C',
            color: 'bg-slate-50 text-slate-500 border-slate-100',
            dotColor: 'bg-slate-400',
            date: cycle.dueDate,
            dateLabel: 'Finalizado',
            days: daysToParto,
            icon: React.createElement(CheckCircle, { size: 14 })
        };
    }

    // 2. Parto Próximo
    if (daysToParto <= 3 && daysToParto >= 0) {
        return {
            label: daysToParto === 0 ? 'Dia do Parto!' : 'Parto Próximo',
            letter: 'P',
            color: 'bg-rose-50 text-rose-700 border-rose-100',
            dotColor: 'bg-rose-500',
            date: cycle.dueDate,
            dateLabel: daysToParto === 0 ? 'HOJE' : `Em ${daysToParto} dias`,
            days: daysToParto,
            icon: React.createElement(Clock, { size: 14 })
        };
    }

    // 3. Em Gestação
    if (daysToInsemination < 0) {
        return {
            label: 'Em Gestação',
            letter: 'G',
            color: 'bg-blue-50 text-blue-700 border-blue-100',
            dotColor: 'bg-blue-500',
            date: cycle.dueDate,
            dateLabel: `Parto em ${daysToParto} dias`,
            days: daysToParto,
            icon: React.createElement(Clock, { size: 14 })
        };
    }

    // 4. Inseminação
    if (daysToInsemination === 0) {
        return {
            label: 'Dia da IA!',
            letter: 'I',
            color: 'bg-amber-100 text-amber-800 border-amber-200',
            dotColor: 'bg-amber-500',
            date: cycle.inseminationDate,
            dateLabel: 'HOJE',
            days: 0,
            icon: React.createElement(Calendar, { size: 14 })
        };
    }

    // 5. Preparo IA
    if (daysToInsemination <= 5 && daysToInsemination > 0) {
        return {
            label: 'Preparo p/ IA',
            letter: 'I',
            color: 'bg-amber-50 text-amber-700 border-amber-100',
            dotColor: 'bg-amber-500',
            date: cycle.inseminationDate,
            dateLabel: `IA em ${daysToInsemination} dias`,
            days: daysToInsemination,
            icon: React.createElement(Calendar, { size: 14 })
        };
    }

    // 6. Hormônio
    if (daysSinceStart >= 0 && daysToInsemination > 5) {
        const daysOfHormone = Math.min(18, daysSinceStart + 1);
        return {
            label: `Hormônio (D${daysOfHormone})`,
            letter: 'H',
            color: 'bg-indigo-50 text-indigo-700 border-indigo-100',
            dotColor: 'bg-indigo-600',
            date: cycle.inseminationDate,
            dateLabel: `IA em ${daysToInsemination} dias`,
            days: daysToInsemination,
            icon: React.createElement(Syringe, { size: 14 })
        };
    }

    // 7. Aguardando Início
    return {
        label: 'Aguardando',
        letter: 'E',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-100',
        dotColor: 'bg-emerald-500',
        date: cycle.startDate,
        dateLabel: `Inicia em ${Math.abs(daysSinceStart)} dias`,
        days: Math.abs(daysSinceStart),
        icon: React.createElement(Calendar, { size: 14 })
    };
};

/**
 * Lógica centralizada para determinar o status biológico de uma MATRIZ.
 */
export const getSowStatusInfo = (sow: SowData, cycles: ReproductiveCycle[], settings: any): StatusInfo => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Encontrar o ciclo mais recente desta matriz
    const sowCycles = cycles
        .filter(c => c.sows.some(s => s.id === sow.id))
        .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());

    const latestCycle = sowCycles[0];
    const latestSowData = latestCycle?.sows.find(s => s.id === sow.id);
    
    // Decidir se usamos o status do ciclo ou o status biológico
    // Usamos o ciclo se ele ainda estiver "em andamento" para esta matriz
    const isCycleConcludedForSow = latestCycle && (
        latestCycle.status === 'completed' || 
        latestSowData?.farrowing?.weaningDate || 
        differenceInDays(today, new Date(latestCycle.dueDate)) > 30 // Parto há mais de 30 dias
    );

    if (latestCycle && !isCycleConcludedForSow) {
        // Reutiliza a lógica de ciclo para a matriz se ela estiver em um ciclo ativo
        const cycleInfo = getCycleStatusInfo(latestCycle, settings);

        // Ajuste específico se a matriz já pariu (lactante)
        if (latestSowData?.farrowing?.outcome === 'Nascimento') {
            return {
                ...cycleInfo,
                label: 'Lactante',
                letter: 'L',
                dotColor: 'bg-blue-400',
                textColor: 'text-blue-600',
                dateLabel: 'Amamentando'
            };
        }

        return { ...cycleInfo, textColor: cycleInfo.color?.split(' ')[1] || '' };
    }

    // Fallback para status biológico básico (Previsão de Cio)
    // Se ela pariu muito recentemente (num ciclo concluído), ela ainda pode ser lactante
    if (latestSowData?.farrowing?.outcome === 'Nascimento' && !latestSowData.farrowing.weaningDate) {
        return { label: 'Lactante', dotColor: 'bg-blue-500', textColor: 'text-blue-600', dateLabel: 'Amamentando', letter: 'L' };
    }

    let baseDate: Date | null = null;
    let type: 'desmame' | 'estral' = 'estral';

    if (sow.lastWeaningDate) {
        baseDate = parseISO(sow.lastWeaningDate);
        type = 'desmame';
    } else if (sow.lastHeatDate) {
        baseDate = parseISO(sow.lastHeatDate);
    }

    if (!baseDate) {
        return { label: 'Aguardando', dotColor: 'bg-slate-200', textColor: 'text-slate-400', dateLabel: 'Sem registros', letter: 'E' };
    }

    const nextHeat = type === 'desmame'
        ? addDays(baseDate, (settings.heatIntervalMin + settings.heatIntervalMax) / 2)
        : addDays(baseDate, settings.estrousCycleDays);

    const diff = differenceInDays(nextHeat, today);
    const isLate = diff < 0;

    return {
        label: isLate ? 'Cio Atrasado' : 'Previsão de Cio',
        dotColor: isLate ? 'bg-rose-500 animate-bounce' : diff <= 2 ? 'bg-amber-500' : 'bg-blue-300',
        textColor: isLate ? 'text-rose-600' : diff <= 2 ? 'text-amber-600' : 'text-blue-500',
        dateLabel: isLate ? `${Math.abs(diff)}d atraso` : diff === 0 ? 'HOJE' : `Em ${diff} dias`,
        letter: 'E'
    };
};
