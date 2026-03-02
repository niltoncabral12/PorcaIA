
import React from 'react';
import { ReproductiveCycle } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { differenceInDays, isBefore } from 'date-fns';
import { Calendar, CheckCircle, Clock, Edit, Syringe } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  cycles: ReproductiveCycle[];
  onEdit: (cycle: ReproductiveCycle) => void;
}

const ScheduleTable: React.FC<Props> = ({ cycles, onEdit }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const getEventStatus = (cycle: ReproductiveCycle) => {
    const startDate = new Date(cycle.startDate);
    startDate.setHours(0, 0, 0, 0);

    const insDate = new Date(cycle.inseminationDate);
    insDate.setHours(0, 0, 0, 0);

    const dueDate = new Date(cycle.dueDate);
    dueDate.setHours(0, 0, 0, 0);

    const daysToParto = differenceInDays(dueDate, today);
    const daysToInsemination = differenceInDays(insDate, today);
    const daysSinceStart = differenceInDays(today, startDate); // Positivo se a data passou

    // 1. Passou do parto (Ciclo concluído)
    if (daysToParto < 0) {
      return {
        label: 'Ciclo Concluído',
        letter: 'C',
        color: 'bg-slate-50 text-slate-500 border-slate-100',
        dotColor: 'bg-slate-400',
        date: cycle.dueDate,
        days: daysToParto,
        icon: <CheckCircle size={14} />
      };
    }

    // 2. Dia do parto ou até 3 dias antes
    if (daysToParto <= 3 && daysToParto >= 0) {
      return {
        label: daysToParto === 0 ? 'Dia do Parto!' : 'Parto Próximo',
        letter: 'P',
        color: 'bg-rose-50 text-rose-700 border-rose-100',
        dotColor: 'bg-rose-500',
        date: cycle.dueDate,
        days: daysToParto,
        icon: <Clock size={14} />
      };
    }

    // 3. Em gestação (já passou a inseminação, falta mais de 3 dias para o parto)
    if (daysToInsemination < 0) {
      return {
        label: 'Em Gestação',
        letter: 'G',
        color: 'bg-blue-50 text-blue-700 border-blue-100',
        dotColor: 'bg-blue-500',
        date: cycle.dueDate,
        days: daysToParto, // Mostrar os dias até o parto
        icon: <Clock size={14} />
      };
    }

    // 4. Dia da Inseminação
    if (daysToInsemination === 0) {
      return {
        label: 'Dia da Inseminação!',
        letter: 'I',
        color: 'bg-amber-100 text-amber-800 border-amber-200',
        dotColor: 'bg-amber-500',
        date: cycle.inseminationDate,
        days: 0,
        icon: <Calendar size={14} />
      };
    }

    // 5. 5 dias antes da inseminação
    if (daysToInsemination <= 5 && daysToInsemination > 0) {
      return {
        label: 'Preparo p/ Inseminação',
        letter: 'I',
        color: 'bg-amber-50 text-amber-700 border-amber-100',
        dotColor: 'bg-amber-500',
        date: cycle.inseminationDate,
        days: daysToInsemination,
        icon: <Calendar size={14} />
      };
    }

    // 6. Durante os 18 dias de hormônio (do start date até antes dos 5 ultimos dias da IA)
    if (daysSinceStart >= 0 && daysToInsemination > 5) {
      const daysOfHormone = Math.min(18, daysSinceStart + 1); // Dia 1 até 18
      return {
        label: `Hormônio (Dia ${daysOfHormone})`,
        letter: 'H',
        color: 'bg-indigo-50 text-indigo-700 border-indigo-100',
        dotColor: 'bg-indigo-600',
        date: cycle.inseminationDate,
        days: daysToInsemination, // Faltam X dias para IA
        icon: <Syringe size={14} />
      };
    }

    // 7. Antes do início (Em Protocolo)
    return {
      label: 'Aguardando Início',
      letter: 'E',
      color: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      dotColor: 'bg-emerald-500',
      date: cycle.startDate,
      days: Math.abs(daysSinceStart), // Faltam X dias para o início base
      icon: <Calendar size={14} />
    };
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden"
    >
      <div className="overflow-x-auto optimize-gpu">
        <table className="w-full text-left border-collapse content-visibility-auto">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-100">
              <th className="py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Registro / Responsável</th>
              <th className="py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Qtd / Raça</th>
              <th className="py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Status & Alerta</th>
              <th className="py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Próxima Data</th>
              <th className="py-5 px-8 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em] text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            <AnimatePresence>
              {cycles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-24 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-20">
                      <Clock size={64} />
                      <p className="text-sm font-black uppercase tracking-widest">Nenhum ciclo ativo no momento</p>
                    </div>
                  </td>
                </tr>
              ) : (
                cycles.map((cycle, index) => {
                  const status = getEventStatus(cycle);
                  return (
                    <motion.tr
                      key={cycle.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-slate-50/50 transition-colors group"
                    >
                      <td className="py-5 px-8">
                        <div className="flex flex-col">
                          <span className="font-black text-slate-800 tracking-tight">Ciclo #{cycle.id.slice(-4)}</span>
                          <span className="text-xs text-slate-500 font-bold truncate max-w-[180px]">{cycle.property.ownerName}</span>
                        </div>
                      </td>
                      <td className="py-5 px-8">
                        <div className="flex flex-col">
                          <span className="text-sm font-black text-slate-700">{cycle.sows.length} Matrizes</span>
                          <span className="text-[10px] text-blue-600 font-black uppercase tracking-widest">
                            {cycle.sows[0]?.breed || 'Diversas'}
                            <span className="text-slate-300 mx-1">/</span>
                            <span className="text-blue-400">{cycle.sows[0]?.boarBreed || 'SÊMEN N/A'}</span>
                          </span>
                        </div>
                      </td>
                      <td className="py-5 px-8">
                        <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${status.color}`}>
                          <span className={`w-2 h-2 rounded-full ${status.dotColor} animate-pulse`} />
                          <span className="flex items-center gap-1.5">{status.icon} {status.label}</span>
                        </div>
                      </td>
                      <td className="py-5 px-8">
                        <div className="flex flex-col">
                          <span className="text-sm font-black text-slate-800 flex items-center gap-2">
                            <span className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-black text-white ${status.dotColor}`}>
                              {status.letter}
                            </span>
                            {formatDate(status.date)}
                          </span>
                          <span className={`text-[10px] font-black uppercase mt-1 ${status.days > 0 ? 'text-blue-500' : 'text-slate-400'}`}>
                            {status.days > 0 ? `Faltam ${status.days} dias` : status.days === 0 ? 'Hoje' : 'Passado'}
                          </span>
                        </div>
                      </td>
                      <td className="py-5 px-8 text-right">
                        <button
                          onClick={() => onEdit(cycle)}
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition-all"
                          title="Editar Ciclo"
                        >
                          <Edit size={18} />
                        </button>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
      {cycles.length > 0 && (
        <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex flex-wrap gap-4 md:gap-6 justify-center sm:justify-start">
          <LegendItem color="bg-emerald-500" letter="E" label="Espera" />
          <LegendItem color="bg-indigo-600" letter="H" label="Hormônio (18d) " />
          <LegendItem color="bg-amber-500" letter="I" label="Inseminação (5d)" />
          <LegendItem color="bg-blue-500" letter="G" label="Gestação" />
          <LegendItem color="bg-rose-500" letter="P" label="Parto (3d)" />
          <LegendItem color="bg-slate-400" letter="C" label="Concluído" />
        </div>
      )}
    </motion.div>
  );
};

const LegendItem = ({ color, letter, label }: { color: string, letter: string, label: string }) => (
  <div className="flex items-center gap-2.5 text-[10px] font-black text-slate-500 uppercase tracking-widest">
    <span className={`w-5 h-5 rounded flex items-center justify-center text-white shadow-sm ${color}`}>{letter}</span> {label}
  </div>
);

export default ScheduleTable;
