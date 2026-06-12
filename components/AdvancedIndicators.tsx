
import React from 'react';
import { AppState } from '../types';
import {
  TrendingUp,
  Users,
  Activity,
  BarChart3,
  Award,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  Scale,
  FileDown
} from 'lucide-react';
import { generateReproductiveReport } from '../services/pdfService';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Cell
} from 'recharts';
import { motion } from 'framer-motion';

import { useApp } from '../context/AppContext';

interface AdvancedIndicatorsProps { }

const AdvancedIndicators: React.FC<AdvancedIndicatorsProps> = React.memo(() => {
  const { state } = useApp();
  // 1. Sow Metrics
  const sowStats = React.useMemo(() => {
    const stats: Record<string, {
      id: string,
      totalBorn: number,
      bornAlive: number,
      farrowings: number,
      history: { parto: number, born: number }[]
    }> = {};

    state.cycles.forEach(cycle => {
      cycle.sows.forEach(sow => {
        if (sow.farrowing?.outcome === 'Nascimento') {
          if (!stats[sow.id]) {
            stats[sow.id] = { id: sow.id, totalBorn: 0, bornAlive: 0, farrowings: 0, history: [] };
          }
          const s = stats[sow.id];
          s.totalBorn += sow.farrowing.totalBorn || 0;
          s.bornAlive += sow.farrowing.bornAlive || 0;
          s.farrowings += 1;
          s.history.push({ parto: s.farrowings, born: sow.farrowing.totalBorn || 0 });
        }
      });
    });

    return Object.values(stats).map(s => ({
      ...s,
      avgBorn: s.farrowings > 0 ? s.totalBorn / s.farrowings : 0,
      survivalRate: s.totalBorn > 0 ? (s.bornAlive / s.totalBorn) * 100 : 0,
      efficiency: s.farrowings > 0 ? (s.bornAlive / s.farrowings) : 0
    })).sort((a, b) => b.avgBorn - a.avgBorn);
  }, [state.cycles]);

  // 2. Boar Metrics
  const boarStats = React.useMemo(() => {
    const stats: Record<string, {
      breed: string,
      totalBorn: number,
      totalWeight: number,
      weightCount: number,
      stillborn: number
    }> = {};

    state.cycles.forEach(cycle => {
      cycle.sows.forEach(sow => {
        if (sow.farrowing?.outcome === 'Nascimento') {
          const breed = sow.boarBreed;
          if (!stats[breed]) {
            stats[breed] = { breed, totalBorn: 0, totalWeight: 0, weightCount: 0, stillborn: 0 };
          }
          const b = stats[breed];
          b.totalBorn += sow.farrowing.totalBorn || 0;
          b.stillborn += sow.farrowing.stillborn || 0;

          if (sow.farrowing.piglets) {
            sow.farrowing.piglets.forEach(p => {
              b.totalWeight += p.birthWeight;
              b.weightCount += 1;
            });
          } else if (sow.farrowing.avgWeight) {
            b.totalWeight += sow.farrowing.avgWeight * (sow.farrowing.totalBorn || 0);
            b.weightCount += (sow.farrowing.totalBorn || 0);
          }
        }
      });
    });

    return Object.values(stats).map(b => ({
      ...b,
      avgWeight: b.weightCount > 0 ? b.totalWeight / b.weightCount : 0,
      stillbornRate: b.totalBorn > 0 ? (b.stillborn / b.totalBorn) * 100 : 0
    })).sort((a, b) => b.totalBorn - a.totalBorn);
  }, [state.cycles]);

  // 3. Farm Metrics
  const farmStats = React.useMemo(() => {
    let totalSowsInseminated = 0;
    let totalFarrowings = 0;
    let totalBorn = 0;
    let bornAlive = 0;
    let totalWeaned = 0;
    const weaningWeights: number[] = [];

    state.cycles.forEach(cycle => {
      totalSowsInseminated += cycle.sows.length;
      cycle.sows.forEach(sow => {
        if (sow.farrowing?.outcome === 'Nascimento') {
          totalFarrowings++;
          totalBorn += sow.farrowing.totalBorn || 0;
          bornAlive += sow.farrowing.bornAlive || 0;
          totalWeaned += sow.farrowing.weanedCount || 0;

          if (sow.farrowing.piglets) {
            sow.farrowing.piglets.forEach(p => {
              if (p.weaningWeight) weaningWeights.push(p.weaningWeight);
            });
          } else if (sow.farrowing.avgWeaningWeight) {
            weaningWeights.push(sow.farrowing.avgWeaningWeight);
          }
        }
      });
    });

    const birthRate = totalSowsInseminated > 0 ? (totalFarrowings / totalSowsInseminated) * 100 : 0;
    const preWeaningMortality = bornAlive > 0 ? ((bornAlive - totalWeaned) / bornAlive) * 100 : 0;
    const avgWeaningWeight = weaningWeights.length > 0 ? weaningWeights.reduce((a, b) => a + b, 0) / weaningWeights.length : 0;

    return {
      birthRate,
      preWeaningMortality,
      avgWeaningWeight,
      efficiency: totalSowsInseminated > 0 ? (totalWeaned / totalSowsInseminated) : 0
    };
  }, [state.cycles]);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div className="space-y-12 pb-20">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-4xl font-black text-slate-800 tracking-tight italic uppercase">Super App: Indicadores Avançados</h2>
          <p className="text-slate-500 font-medium text-lg">Inteligência de dados para alta performance reprodutiva.</p>
        </div>
        <button
          onClick={() => generateReproductiveReport(state)}
          className="flex items-center gap-3 px-8 py-4 bg-[#0f172a] text-white rounded-[2rem] font-black uppercase tracking-[0.1em] hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20 group"
        >
          <FileDown className="group-hover:scale-110 transition-transform" size={20} /> Exportar Relatório PDF
        </button>
      </header>

      {/* Farm Overview */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center text-blue-600 mb-4">
            <TrendingUp size={24} />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Taxa de Natalidade</p>
          <p className="text-3xl font-black text-slate-800">{farmStats.birthRate.toFixed(1)}%</p>
          <div className="flex items-center gap-1 text-emerald-500 text-xs font-bold mt-2">
            <ArrowUpRight size={14} /> <span>Meta: 92%</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600 mb-4">
            <Activity size={24} />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Mortalidade Pré-Desmame</p>
          <p className="text-3xl font-black text-slate-800">{farmStats.preWeaningMortality.toFixed(1)}%</p>
          <div className="flex items-center gap-1 text-rose-500 text-xs font-bold mt-2">
            <ArrowDownRight size={14} /> <span>Meta: &lt; 8%</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mb-4">
            <Scale size={24} />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Peso Médio Desmame</p>
          <p className="text-3xl font-black text-slate-800">{farmStats.avgWeaningWeight.toFixed(2)} kg</p>
          <div className="flex items-center gap-1 text-emerald-500 text-xs font-bold mt-2">
            <ArrowUpRight size={14} /> <span>Meta: 6.5kg</span>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 mb-4">
            <Zap size={24} />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Eficiência Produtiva</p>
          <p className="text-3xl font-black text-slate-800">{farmStats.efficiency.toFixed(2)}</p>
          <p className="text-[10px] text-slate-400 font-medium mt-2">Leitões desmamados / Matriz / Ciclo</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Boar Ranking */}
        <section className="bg-[#0f172a] p-10 rounded-[3rem] text-white space-y-8">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center">
                <Award className="text-blue-400" size={24} />
              </div>
              <h3 className="text-xl font-black uppercase tracking-tight italic">Ranking Genético (Machos)</h3>
            </div>
          </header>

          <div className="space-y-6">
            {boarStats.slice(0, 5).map((boar, idx) => (
              <div key={boar.breed} className="flex items-center gap-6">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center font-black text-xs">
                  {idx + 1}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between mb-2">
                    <span className="font-bold text-sm tracking-wide">{boar.breed}</span>
                    <span className="text-xs font-black text-blue-400">{boar.totalBorn} Leitões</span>
                  </div>
                  <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(boar.totalBorn / (boarStats[0]?.totalBorn || 1)) * 100}%` }}
                      className="h-full bg-blue-500"
                    />
                  </div>
                  <div className="flex justify-between mt-2 text-[10px] font-black uppercase tracking-widest text-white/40">
                    <span>Peso Médio: {boar.avgWeight.toFixed(2)}kg</span>
                    <span>Natimortos: {boar.stillbornRate.toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Sow Performance Chart */}
        <section className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100 space-y-8">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center">
                <BarChart3 className="text-emerald-600" size={24} />
              </div>
              <h3 className="text-xl font-black uppercase tracking-tight italic text-slate-800">Top Matrizes (Média Parto)</h3>
            </div>
          </header>

          <div className="h-[300px] min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sowStats.slice(0, 6)}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="id" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                />
                <Bar dataKey="avgBorn" radius={[8, 8, 0, 0]}>
                  {sowStats.slice(0, 6).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Sow Detailed Table */}
      <section className="bg-white rounded-[3rem] shadow-sm border border-slate-100 overflow-hidden">
        <header className="p-10 border-b border-slate-50 flex items-center justify-between">
          <h3 className="text-xl font-black uppercase tracking-tight italic text-slate-800">Histórico Produtivo das Matrizes</h3>
          <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 rounded-xl text-[10px] font-black text-slate-400 uppercase tracking-widest">
            <Users size={14} /> {sowStats.length} Matrizes Analisadas
          </div>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                <th className="py-6 px-10">Matriz</th>
                <th className="py-6 px-10">Partos</th>
                <th className="py-6 px-10">Média Nascidos</th>
                <th className="py-6 px-10">Taxa Sobrevivência</th>
                <th className="py-6 px-10">Eficiência Reprodutiva</th>
                <th className="py-6 px-10">Tendência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {sowStats.map(sow => (
                <tr key={sow.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="py-6 px-10">
                    <span className="font-black text-slate-800">#{sow.id}</span>
                  </td>
                  <td className="py-6 px-10">
                    <span className="font-bold text-slate-600">{sow.farrowings}</span>
                  </td>
                  <td className="py-6 px-10">
                    <span className="font-black text-blue-600">{sow.avgBorn.toFixed(1)}</span>
                  </td>
                  <td className="py-6 px-10">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden w-20">
                        <div className="h-full bg-emerald-500" style={{ width: `${sow.survivalRate}%` }} />
                      </div>
                      <span className="text-xs font-bold text-slate-500">{sow.survivalRate.toFixed(1)}%</span>
                    </div>
                  </td>
                  <td className="py-6 px-10">
                    <span className="px-3 py-1 bg-violet-50 text-violet-600 rounded-full text-[10px] font-black uppercase tracking-widest">
                      {sow.efficiency.toFixed(2)}
                    </span>
                  </td>
                  <td className="py-6 px-10">
                    <div className="h-10 w-24 min-h-[40px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={sow.history}>
                          <Line type="monotone" dataKey="born" stroke="#3b82f6" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
});

export default AdvancedIndicators;
