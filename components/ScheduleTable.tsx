import React from 'react';
import { ReproductiveCycle, Producer, AppSettings } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { getCycleStatusInfo } from '../utils/statusHelpers';
import { isBefore } from 'date-fns';
import { Calendar, CheckCircle, Clock, Edit, Syringe, Filter, Search, Users, Sparkles, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { useApp } from '../context/AppContext';

interface Props {
  onEdit: (cycle: ReproductiveCycle) => void;
}

const ScheduleTable: React.FC<Props> = ({ onEdit }) => {
  const { state } = useApp();
  const { cycles, producers, activeProducerId, settings } = state;
  const [searchTerm, setSearchTerm] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');


  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const agendaItems = React.useMemo(() => {
    const items: any[] = [];

    producers.forEach(p => {
      // Filtro de Busca por Produtor
      const matchesSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (p.farmName?.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (p.location.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchesSearch) return;

      const producerCycles = cycles.filter(c => c.producerId === p.id && c.status === 'active');

      if (producerCycles.length > 0) {
        // Produtor com Ciclos Ativos
        if (statusFilter !== 'S') {
          producerCycles.forEach(cycle => {
            const status = getCycleStatusInfo(cycle, settings);

            // Filtro de Status do Ciclo
            if (statusFilter === 'all' || status.letter === statusFilter) {
              cycle.sows.forEach(sow => {
                items.push({ type: 'active', cycle, sow, producer: p, status });
              });
            }
          });
        }
      } else {
        // Produtor Sem Ciclo Ativo
        if (statusFilter === 'all' || statusFilter === 'S') {
          items.push({ type: 'idle', producer: p });
        }
      }
    });

    return items;
  }, [producers, cycles, statusFilter, searchTerm, settings]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* Barra de Filtros */}
      <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex flex-wrap gap-4 items-center flex-1">
          {/* Busca */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Buscar por proprietário ou ciclo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-2xl text-sm font-bold text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500/20 transition-all"
            />
          </div>


          {/* Filtro de Status */}
          <div className="relative min-w-[180px]">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full pl-4 pr-10 py-3 bg-slate-50 border-none rounded-2xl text-xs font-black uppercase tracking-widest text-slate-600 appearance-none cursor-pointer focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="all">Todos os Status</option>
              <option value="E">Espera (E)</option>
              <option value="H">Hormônio (H)</option>
              <option value="I">Inseminação (I)</option>
              <option value="G">Gestação (G)</option>
              <option value="P">Parto (P)</option>
              <option value="C">Concluído (C)</option>
              <option value="S">Sem Ciclo Ativo (S)</option>
            </select>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              <Filter size={16} />
            </div>
          </div>
        </div>

        <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
          {agendaItems.length} Registros Encontrados
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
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
              <AnimatePresence mode="popLayout">
                {agendaItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-24 text-center">
                      <div className="flex flex-col items-center gap-3 opacity-20">
                        <Clock size={64} />
                        <p className="text-sm font-black uppercase tracking-widest">Nenhum registro encontrado</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  agendaItems.map((item, index) => {
                    const { type, producer, cycle, sow, status } = item;

                    if (type === 'idle') {
                      return (
                        <motion.tr
                          key={`idle-${producer.id}`}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.02 }}
                          className="hover:bg-slate-50/50 transition-colors group bg-slate-50/20"
                        >
                          <td className="py-5 px-8">
                            <div className="flex flex-col">
                              <span className="font-black text-slate-400 tracking-tight italic">SEM ANIMAIS</span>
                              <span className="text-xs text-slate-500 font-bold">{producer.name}</span>
                            </div>
                          </td>
                          <td className="py-5 px-8">
                            <span className="text-xs text-slate-400 font-bold italic">Sem atividade reprodutiva</span>
                          </td>
                          <td className="py-5 px-8">
                            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-400 border-slate-200">
                              <span className="w-2 h-2 rounded-full bg-slate-300" />
                              <span className="flex items-center gap-1.5">Inativo / Aguardando</span>
                            </div>
                          </td>
                          <td className="py-5 px-8">
                            <span className="text-xs text-slate-300 font-bold uppercase tracking-widest">---</span>
                          </td>
                          <td className="py-5 px-8 text-right">
                            <div className="text-[10px] font-black text-slate-300 uppercase tracking-tighter mr-2">Sem Ciclo</div>
                          </td>
                        </motion.tr>
                      );
                    }

                    return (
                      <motion.tr
                        key={`${cycle.id}-${sow.id}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.02 }}
                        className="hover:bg-slate-50/50 transition-colors group"
                      >
                        <td className="py-5 px-8">
                          <div className="flex flex-col">
                            <span className="font-black text-slate-800 tracking-tight">#{sow.id}</span>
                            <span className="text-xs text-slate-500 font-bold truncate max-w-[180px]">{producer.name}</span>
                          </div>
                        </td>
                        <td className="py-5 px-8">
                          <div className="flex flex-col gap-1.5">
                            <span className="text-sm font-black text-slate-700">{sow.breed}</span>
                            <span className="text-[10px] text-blue-600 font-black uppercase tracking-widest">
                              Macho: {sow.boarBreed || 'N/A'}
                            </span>
                            <span className="text-[9px] text-slate-400 font-bold italic">Ciclo #{cycle.id.slice(-4)}</span>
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
                              {formatDate(status.date || '')}
                            </span>
                            <span className={`text-[10px] font-black uppercase mt-1 ${(status.days || 0) > 0 ? 'text-blue-500' : 'text-slate-400'}`}>
                              {(status.days || 0) > 0 ? `Faltam ${status.days} dias` : status.days === 0 ? 'Hoje' : 'Concluído'}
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
        {agendaItems.length > 0 && (
          <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex flex-wrap gap-4 md:gap-6 justify-center sm:justify-start">
            <LegendItem color="bg-emerald-500" letter="E" label="Espera" />
            <LegendItem color="bg-indigo-600" letter="H" label="Hormônio (18d) " />
            <LegendItem color="bg-amber-500" letter="I" label="Inseminação (5d)" />
            <LegendItem color="bg-blue-500" letter="G" label="Gestação" />
            <LegendItem color="bg-rose-500" letter="P" label="Parto (3d)" />
            <LegendItem color="bg-slate-400" letter="C" label="Concluído" />
            <LegendItem color="bg-slate-300" letter="S" label="Sem Ciclo" />
          </div>
        )}
      </div>
    </motion.div>
  );
};

const LegendItem = ({ color, letter, label }: { color: string, letter: string, label: string }) => (
  <div className="flex items-center gap-2.5 text-[10px] font-black text-slate-500 uppercase tracking-widest">
    <span className={`w-5 h-5 rounded flex items-center justify-center text-white shadow-sm ${color}`}>{letter}</span> {label}
  </div>
);

export default ScheduleTable;
