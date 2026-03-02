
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
import { Users, Calendar, Target, Activity, Baby, ArrowUpRight, ArrowDownRight, ArrowRight, AlertTriangle, Clock } from 'lucide-react';
import { differenceInDays, addDays, parseISO } from 'date-fns';

import { useProducerData } from '../hooks/useProducerData';

interface StatsDashboardProps {
  state: AppState;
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
      if (sow.status === 'Gestante' || sow.status === 'Lactante') return;

      let baseDate: Date | null = null;
      let type: 'desmame' | 'cio' = 'cio';

      if (sow.lastWeaningDate) {
        baseDate = parseISO(sow.lastWeaningDate);
        type = 'desmame';
      } else if (sow.lastHeatDate) {
        baseDate = parseISO(sow.lastHeatDate);
        type = 'cio';
      } else if (sow.lastFarrowingDate) {
        baseDate = parseISO(sow.lastFarrowingDate);
        type = 'cio';
      }

      if (!baseDate) return;

      let prevDate: Date;
      if (type === 'desmame') {
        const intevaloMedio = Math.round((state.settings.heatIntervalMin + state.settings.heatIntervalMax) / 2);
        prevDate = addDays(baseDate, intevaloMedio);
      } else {
        prevDate = addDays(baseDate, state.settings.estrousCycleDays);
      }

      const diff = differenceInDays(prevDate, today);
      const isLate = diff < 0;
      const alertDays = state.settings.alertDaysAdvance || 2;
      const isAlert = diff <= alertDays && diff >= 0;

      if (isLate || isAlert) {
        alerts.push({
          sowId: sow.id,
          producerName: producer.name,
          days: Math.abs(diff),
          isLate,
          date: prevDate
        });
      }
    });
  });

  return alerts.sort((a, b) => a.date.getTime() - b.date.getTime());
};

const StatsDashboard: React.FC<StatsDashboardProps> = React.memo(({ state, onSelectProducer }) => {
  const { stats, globalStats } = useProducerData(state);
  const isGlobal = !state.activeProducerId;
  const currentStats = isGlobal ? globalStats : stats;
  const alerts = React.useMemo(() => getSowAlerts(state, isGlobal), [state, isGlobal]);
  const [showAllAlerts, setShowAllAlerts] = React.useState(false);
  const displayAlerts = showAllAlerts ? alerts : alerts.slice(0, 2);

  return (
    <div className="space-y-8">
      {alerts.length > 0 && (
        <div className="flex flex-col gap-3">
          <AnimatePresence>
            {displayAlerts.map((alert, index) => (
              <motion.div
                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                animate={{ opacity: 1, height: 'auto', marginBottom: 12 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.3 }}
                key={`${alert.sowId}-${index}`}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between shadow-sm gap-4 ${alert.isLate
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
              >
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${alert.isLate ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
                    }`}>
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h4 className="font-black tracking-tight text-sm uppercase">
                      {alert.isLate ? '⚠ Cio Atrasado' : 'Atenção: Cio Próximo'}
                    </h4>
                    <p className="text-xs sm:text-sm font-medium mt-0.5">
                      Matriz <span className="font-bold">#{alert.sowId}</span> {isGlobal && `(${alert.producerName})`}
                      {alert.isLate
                        ? ' está atrasada para o cio.'
                        : ` em ${alert.days} dia${alert.days !== 1 ? 's' : ''}.`}
                    </p>
                  </div>
                </div>
                <div className="flex bg-white/50 px-3 py-1.5 rounded-lg border border-white/20 items-center justify-center gap-2 self-end sm:self-auto">
                  <Clock size={14} className="opacity-50" />
                  <span className="font-black uppercase tracking-widest text-[10px]">
                    {alert.date.toLocaleDateString('pt-BR')}
                  </span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {alerts.length > 2 && (
            <button
              onClick={() => setShowAllAlerts(!showAllAlerts)}
              className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 hover:text-blue-600 transition-colors py-2 flex items-center justify-center gap-2"
            >
              {showAllAlerts ? 'Ver Menos Alertas' : `Ver Mais ${alerts.length - 2} Alertas`}
              <motion.div animate={{ rotate: showAllAlerts ? 180 : 0 }}>
                <ArrowRight size={12} className="rotate-90" />
              </motion.div>
            </button>
          )}
        </div>
      )}
      <header className="flex items-center gap-3 mb-2">
        <div className={`w-2 h-8 rounded-full ${isGlobal ? 'bg-slate-800' : 'bg-blue-600'}`} />
        <div>
          <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight italic">
            Estatísticas {isGlobal ? 'Gerais do Sistema' : 'do Produtor Ativo'}
          </h3>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">
            {isGlobal ? 'Dados consolidados de todos os registros' : 'Análise técnica individualizada'}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          icon={<Baby className="text-blue-600" />}
          label="Média Leitões/Parto"
          value={currentStats.avgPigletsPerFarrowing.toFixed(1)}
          color="bg-blue-50"
        />
        <StatCard
          icon={<Activity className="text-rose-600" />}
          label="Taxa Mortalidade"
          value={`${currentStats.mortalityRate.toFixed(1)}%`}
          color="bg-rose-50"
        />
        <StatCard
          icon={<Target className="text-emerald-600" />}
          label="Peso Médio Nasc."
          value={`${currentStats.avgBirthWeight.toFixed(2)}kg`}
          color="bg-emerald-50"
        />
        <StatCard
          icon={<Calendar className="text-amber-600" />}
          label="Ciclos Ativos"
          value={currentStats.activeCyclesCount}
          color="bg-amber-50"
        />
        <StatCard
          icon={<Users className="text-violet-600" />}
          label="Matrizes em Ciclo"
          value={isGlobal ? currentStats.totalSowsCount : currentStats.totalSowsCount} // O calculateStats usa producers passados
          color="bg-violet-50"
        />
        <StatCard
          icon={<Activity className="text-orange-600" />}
          label="Prev. Inseminação"
          value={currentStats.predictedInseminations}
          color="bg-orange-50"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100"
        >
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-6">Volume de Ciclos (Últimos Meses)</h3>
          <div className="h-64 w-full min-h-[256px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={currentStats.cyclesByMonth}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  cursor={{ fill: '#f8fafc' }}
                />
                <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100"
        >
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-6">Distribuição por Categoria</h3>
          <div className="h-64 w-full flex items-center justify-center min-h-[256px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={currentStats.categoryData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {currentStats.categoryData.map((_entry: { name: string, value: number }, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 ml-4">
              {currentStats.categoryData.map((entry: { name: string, value: number }, index: number) => (
                <div key={entry.name} className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <span className="text-xs font-medium text-slate-600">{entry.name}: {entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100"
      >
        <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-6">Demanda por Raça de Macho (Sémen)</h3>
        <div className="h-64 w-full min-h-[256px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={currentStats.boarBreedData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                cursor={{ fill: '#f8fafc' }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40}>
                {stats.boarBreedData.map((_entry: { name: string, value: number }, index: number) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {!state.activeProducerId && currentStats.producerBreakdown && currentStats.producerBreakdown.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden"
        >
          <header className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600">
                <Users size={24} />
              </div>
              <div>
                <h3 className="text-xl font-black text-slate-800 tracking-tight italic uppercase">Desempenho por Produtor</h3>
                <p className="text-slate-500 text-sm font-medium">Comparativo de produtividade e eficiência.</p>
              </div>
            </div>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                  <th className="py-6 px-10">Produtor / Fazenda</th>
                  <th className="py-6 px-10">Ciclos</th>
                  <th className="py-6 px-10">Total Nascidos</th>
                  <th className="py-6 px-10">Média Leitões</th>
                  <th className="py-6 px-10">Taxa Mortalidade</th>
                  <th className="py-6 px-10">Eficiência</th>
                  <th className="py-6 px-10 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {currentStats.producerBreakdown.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-6 px-10">
                      <p className="font-black text-slate-800">{prod.name}</p>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{prod.farmName || 'Sem Fazenda'}</p>
                    </td>
                    <td className="py-6 px-10">
                      <span className="font-bold text-slate-600">{prod.cyclesCount}</span>
                    </td>
                    <td className="py-6 px-10">
                      <span className="font-black text-slate-800">{prod.totalBorn}</span>
                    </td>
                    <td className="py-6 px-10">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-blue-600">{prod.avgPiglets.toFixed(1)}</span>
                        {prod.avgPiglets >= 12 ? <ArrowUpRight size={14} className="text-emerald-500" /> : <ArrowDownRight size={14} className="text-rose-500" />}
                      </div>
                    </td>
                    <td className="py-6 px-10">
                      <span className={`font-bold ${prod.mortalityRate > 10 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {prod.mortalityRate.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-6 px-10">
                      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${prod.avgPiglets >= 12 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                          style={{ width: `${Math.min((prod.avgPiglets / 15) * 100, 100)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-6 px-10 text-right">
                      <button
                        onClick={() => onSelectProducer?.(prod.id)}
                        className="p-2 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all"
                        title="Ver Painel Individual"
                      >
                        <ArrowRight size={18} />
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

const StatCard = ({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: string | number, color: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    whileHover={{ y: -4 }}
    className="bg-white p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-3 sm:gap-4 overflow-hidden relative group"
  >
    <div className={`p-2.5 sm:p-3 rounded-xl transition-colors ${color} group-hover:bg-blue-600 group-hover:text-white`}>
      {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<{ size?: number }>, { size: 20 }) : icon}
    </div>
    <div className="min-w-0">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{label}</p>
      <p className="text-lg sm:text-xl font-black text-slate-800 tracking-tighter">{value}</p>
    </div>
    <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-white/0 to-slate-50/50 -mr-8 -mt-8 rounded-full group-hover:scale-150 transition-transform duration-500" />
  </motion.div>
);

export default StatsDashboard;
