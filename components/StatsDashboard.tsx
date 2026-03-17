
import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { AppState } from '../types';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Calendar, Target, Activity, Baby, ArrowUpRight, ArrowRight, AlertTriangle, Clock, Zap, BarChart3, PieChart as PieChartIcon, Award } from 'lucide-react';
import { parseISO } from 'date-fns';
import { useProducerData } from '../hooks/useProducerData';
import { getSowStatusInfo } from '../utils/statusHelpers';
import PremiumStatCard from './Dashboard/PremiumStatCard';

import { useApp } from '../context/AppContext';

interface StatsDashboardProps {
  onSelectProducer?: (id: string) => void;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

const getSowAlerts = (state: AppState, isGlobal: boolean) => {
  const alerts: { sowId: string; producerName: string; days: number; isLate: boolean; date: Date }[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const targetProducers = isGlobal
    ? state.producers
    : state.producers.filter(p => p.id === state.activeProducerId);

  targetProducers.forEach(producer => {
    (producer.sows || []).forEach(sow => {
      const status = getSowStatusInfo(sow, state.cycles, state.settings);

      if (status.letter === 'E' && status.days !== undefined) {
        const isLate = status.label === 'Cio Atrasado';
        const alertDays = state.settings.alertDaysAdvance || 2;

        if (isLate || (status.days <= alertDays)) {
          alerts.push({
            sowId: sow.id,
            producerName: producer.name,
            days: Math.abs(status.days),
            isLate,
            date: status.date ? parseISO(status.date) : new Date()
          });
        }
      }
    });
  });

  return alerts.sort((a, b) => a.date.getTime() - b.date.getTime());
};

const StatsDashboard: React.FC<StatsDashboardProps> = React.memo(({ onSelectProducer }) => {
  const { state } = useApp();
  const { stats, globalStats } = useProducerData(state);
  const isGlobal = !state.activeProducerId;
  const currentStats = isGlobal ? globalStats : stats;
  const alerts = React.useMemo(() => getSowAlerts(state, isGlobal), [state, isGlobal]);
  const [showAllAlerts, setShowAllAlerts] = React.useState(false);
  const displayAlerts = showAllAlerts ? alerts : alerts.slice(0, 2);

  return (
    <div className="space-y-10">
      {/* Alertas Modernizados */}
      {alerts.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse" />
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Ações Urgentes</h4>
          </div>
          <AnimatePresence>
            {displayAlerts.map((alert, index) => (
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                key={`${alert.sowId}-${index}`}
                className={`p-6 rounded-[2rem] border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between shadow-sm gap-6 transition-all ${alert.isLate
                  ? 'bg-rose-50/50 border-rose-100 text-rose-900 group'
                  : 'bg-amber-50/50 border-amber-100 text-amber-900'
                  }`}
              >
                <div className="flex items-center gap-5">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${alert.isLate ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
                    }`}>
                    <AlertTriangle size={24} />
                  </div>
                  <div>
                    <h4 className="font-black tracking-tight text-sm uppercase italic">
                      {alert.isLate ? 'Crítico: Cio Atrasado' : 'Atenção: Cio Próximo'}
                    </h4>
                    <p className="text-xs sm:text-base font-bold mt-1 opacity-80">
                      Matriz <span className="text-slate-900 font-black">#{alert.sowId}</span> {isGlobal && `(${alert.producerName})`}
                      {alert.isLate
                        ? ' ultrapassou o período ideal.'
                        : ` entrará em ciclo em ${alert.days} dia${alert.days !== 1 ? 's' : ''}.`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className="flex bg-white/80 px-4 py-2 rounded-xl border border-white items-center justify-center gap-2 self-end sm:self-auto shadow-sm">
                    <Clock size={14} className="opacity-50" />
                    <span className="font-black uppercase tracking-widest text-[11px]">
                      {alert.date.toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                  {alert.isLate && (
                    <span className="text-[9px] font-black bg-rose-600 text-white px-2 py-0.5 rounded-md uppercase tracking-tighter">Prioridade Alta</span>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {alerts.length > 2 && (
            <button
              onClick={() => setShowAllAlerts(!showAllAlerts)}
              className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-600 hover:tracking-[0.3em] transition-all py-2 flex items-center gap-2 self-center"
            >
              {showAllAlerts ? 'Ocultar Detalhes' : `Ver Mais ${alerts.length - 2} Pendências`}
              <ArrowRight size={12} className={showAllAlerts ? '-rotate-90' : 'rotate-90'} />
            </button>
          )}
        </div>
      )}

      {/* Grid de Estatísticas Premium */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-6">
        <PremiumStatCard
          icon={<Baby />}
          label="Leitões/Parto"
          value={currentStats.avgPigletsPerFarrowing.toFixed(1)}
          color="text-blue-600"
          trend={currentStats.avgPigletsPerFarrowing >= 12 ? 'up' : 'down'}
        />
        <PremiumStatCard
          icon={<Activity />}
          label="Mortalidade"
          value={`${currentStats.mortalityRate.toFixed(1)}%`}
          color="text-rose-600"
          trend={currentStats.mortalityRate <= 10 ? 'up' : 'down'}
          inverseTrend
        />
        <PremiumStatCard
          icon={<Award />}
          label="Taxa Natalidade"
          value={`${currentStats.birthRate.toFixed(1)}%`}
          color="text-emerald-500"
          trend={currentStats.birthRate >= 85 ? 'up' : 'down'}
        />
        <PremiumStatCard
          icon={<Target />}
          label="Peso Médio"
          value={`${currentStats.avgBirthWeight.toFixed(2)}kg`}
          color="text-cyan-600"
        />
        <PremiumStatCard
          icon={<Calendar />}
          label="Ciclos Ativos"
          value={currentStats.activeCyclesCount}
          color="text-amber-600"
        />
        <PremiumStatCard
          icon={<Users />}
          label="Total Matrizes"
          value={currentStats.totalSowsCount}
          color="text-violet-600"
        />
        <PremiumStatCard
          icon={<Zap />}
          label="Prev. Insem."
          value={currentStats.predictedInseminations}
          color="text-orange-600"
        />
      </div>

      {/* Área de Gráficos Fluida */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel p-8 rounded-[2.5rem] shadow-sm border border-white/60 group"
        >
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                <BarChart3 size={20} />
              </div>
              <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic">Volume de Ciclos</h3>
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Últimos Meses</p>
          </div>

          <div className="h-72 w-full min-h-[288px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={currentStats.cyclesByMonth} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={1} />
                    <stop offset="100%" stopColor="#60a5fa" stopOpacity={0.8} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 700 }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '24px',
                    border: 'none',
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                    padding: '12px 16px'
                  }}
                  cursor={{ fill: '#f8fafc', radius: 12 }}
                />
                <Bar
                  dataKey="value"
                  fill="url(#barGradient)"
                  radius={[8, 8, 4, 4]}
                  barSize={45}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel p-8 rounded-[2.5rem] shadow-sm border border-white/60"
        >
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-violet-50 rounded-xl flex items-center justify-center text-violet-600">
                <PieChartIcon size={20} />
              </div>
              <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic">Distribuição Bio</h3>
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Matrizes por Categoria</p>
          </div>

          <div className="h-72 w-full flex flex-col md:flex-row items-center justify-center min-h-[288px] gap-8">
            <div className="w-full h-full max-w-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <defs>
                    {COLORS.map((color, i) => (
                      <linearGradient key={`grad-${i}`} id={`grad-${i}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={color} stopOpacity={1} />
                        <stop offset="100%" stopColor={color} stopOpacity={0.7} />
                      </linearGradient>
                    ))}
                  </defs>
                  <Pie
                    data={currentStats.categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={95}
                    paddingAngle={8}
                    dataKey="value"
                    stroke="none"
                  >
                    {currentStats.categoryData.map((_entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={`url(#grad-${index % COLORS.length})`} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 gap-4 w-full md:w-auto">
              {currentStats.categoryData.map((entry: { name: string, value: number }, index: number) => (
                <div key={entry.name} className="flex items-center justify-between gap-4 p-3 bg-white/40 rounded-2xl border border-white/60">
                  <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                    <span className="text-xs font-black text-slate-600 uppercase tracking-tighter">{entry.name}</span>
                  </div>
                  <span className="text-sm font-black text-slate-900">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Gráfico de Demanda por Raça de Macho (Sémen) */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel p-8 rounded-[2.5rem] shadow-sm border border-white/60"
      >
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
              <Zap size={20} />
            </div>
            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic">Demanda por Raça de Macho (Sémen)</h3>
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total de Inseminações</p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={currentStats.boarBreedData}
              margin={{ top: 5, right: 30, left: 40, bottom: 20 }}
            >
              <defs>
                <linearGradient id="usageBarGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.8} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={1} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
              <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 700 }} />
              <YAxis
                type="category"
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#475569', fontWeight: 800 }}
                width={100}
              />
              <Tooltip
                contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                cursor={{ fill: '#f8fafc', radius: 10 }}
                formatter={(value: any) => [`${value} inseminações`, 'Uso Real']}
              />
              <Bar name="Demanda de Sémen" dataKey="value" fill="url(#usageBarGrad)" radius={[0, 10, 10, 0]} barSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex items-center gap-6 mt-4 ml-10">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-500 rounded-full shadow-sm" />
            <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Doses de Sémen Aplicadas (IA)</span>
          </div>
        </div>
      </motion.div>

      {/* Tabela de Dados Exatos: Demanda por Raça */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel p-8 rounded-[2.5rem] shadow-sm border border-white/60"
      >
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
            <Target size={20} />
          </div>
          <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic">Relatório de Precisão: Uso de Raças (Sémen)</h3>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white/50">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/80 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                <th className="py-4 px-6">Raça do Macho (Sémen)</th>
                <th className="py-4 px-6 text-center">Frequência de Uso</th>
                <th className="py-4 px-6 text-right">Percentual de Participação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {currentStats.boarBreedData.map((item: any, index: number) => {
                const totalUsage = currentStats.boarBreedData.reduce((acc: number, cur: any) => acc + cur.value, 0);
                const percentage = totalUsage > 0 ? (item.value / totalUsage) * 100 : 0;
                
                return (
                  <tr key={index} className="hover:bg-blue-50/30 transition-colors group">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                        <span className="font-bold text-slate-700">{item.name}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center justify-center px-3 py-1 bg-blue-50 text-blue-600 rounded-full font-black text-sm border border-blue-100/50">
                        {item.value} <span className="ml-1 text-[10px] opacity-60">IA</span>
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <div className="flex items-center justify-end gap-3 text-xs font-black text-slate-400">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${percentage}%` }}
                            className="h-full bg-blue-500 rounded-full"
                          />
                        </div>
                        <span className="w-10">{percentage.toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {currentStats.boarBreedData.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-slate-400 font-bold italic">
                    Nenhum registro de inseminação encontrado para este período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Tabela de Produtores Modernizada (Somente Global) */}
      {isGlobal && currentStats.producerBreakdown && currentStats.producerBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-[3rem] shadow-sm border border-white/60 overflow-hidden"
        >
          <header className="p-10 border-b border-slate-100/50 flex items-center justify-between bg-white/20">
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                <Users size={28} />
              </div>
              <div>
                <h3 className="text-2xl font-black text-slate-800 tracking-tight italic uppercase">Ranking de Eficiência</h3>
                <p className="text-slate-500 text-sm font-bold uppercase tracking-widest mt-1 opacity-60">Matriz de Performance por Produtor</p>
              </div>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] border-b border-slate-100">
                  <th className="py-6 px-10">Identificação</th>
                  <th className="py-6 px-10">Ciclos</th>
                  <th className="py-6 px-10">Produtividade</th>
                  <th className="py-6 px-10">Saúde (Mort.)</th>
                  <th className="py-6 px-10">Score Progene</th>
                  <th className="py-6 px-10 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50/50">
                {currentStats.producerBreakdown.map((prod) => (
                  <tr key={prod.id} className="hover:bg-blue-50/20 transition-all group/row">
                    <td className="py-6 px-10">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 group-hover/row:bg-blue-600 group-hover/row:text-white group-hover/row:border-blue-600 transition-all shadow-sm">
                          <Users size={22} />
                        </div>
                        <div>
                          <p className="font-black text-slate-800 text-base leading-none mb-1.5 group-hover/row:text-blue-700 transition-colors">{prod.name}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{prod.farmName || 'Sem Fazenda'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-6 px-10">
                      <div className="flex flex-col">
                        <span className="font-black text-slate-700 text-lg">{prod.cyclesCount}</span>
                        <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest">Total Registros</span>
                      </div>
                    </td>
                    <td className="py-6 px-10">
                      <div className="flex items-center gap-3">
                        <div className={`px-3 py-1.5 rounded-xl font-black text-sm ${prod.avgPiglets >= 12 ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-blue-50 text-blue-600 border border-blue-100'}`}>
                          {prod.avgPiglets.toFixed(1)} <span className="text-[10px] opacity-70">méd.</span>
                        </div>
                        {prod.avgPiglets >= 12 ? <ArrowUpRight size={16} className="text-emerald-500" /> : <ArrowRight size={16} className="text-blue-400 opacity-50" />}
                      </div>
                    </td>
                    <td className="py-6 px-10">
                      <div className="flex items-center gap-2">
                        <span className={`font-black text-base ${prod.mortalityRate > 10 ? 'text-rose-600' : 'text-emerald-600'}`}>
                          {prod.mortalityRate.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td className="py-6 px-10">
                      <div className="flex flex-col gap-2 w-32">
                        <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest text-slate-400">
                          <span>Aproveitamento</span>
                          <span className="text-slate-900">{Math.round(Math.min((prod.avgPiglets / 15) * 100, 100))}%</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-white shadow-inner">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((prod.avgPiglets / 15) * 100, 100)}%` }}
                            className={`h-full rounded-full ${prod.avgPiglets >= 12 ? 'bg-gradient-to-r from-emerald-400 to-teal-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]' : 'bg-gradient-to-r from-blue-400 to-indigo-500 shadow-[0_0_10px_rgba(59,130,246,0.3)]'}`}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-6 px-10 text-right">
                      <button
                        onClick={() => onSelectProducer?.(prod.id)}
                        className="w-12 h-12 bg-white text-slate-400 rounded-2xl hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center border border-slate-100 hover:border-blue-600 shadow-sm group/btn active:scale-90"
                        title="Ver Painel Individual"
                      >
                        <ArrowRight size={20} className="group-hover/btn:translate-x-1 transition-transform" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
});

export default StatsDashboard;
