
import React, { useState, useMemo } from 'react';
import { AppState, ReproductiveCycle, FarrowingRecord, GestationOutcome } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Baby,
  Calendar,
  Dna,
  Activity,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Save,
  Plus,
  History,
  Skull,
  RotateCcw,
  ZapOff,
  Stethoscope,
  Clock,
  Trash2,
  UserPlus,
  FileText,
  TrendingUp,
  MapPin,
  Edit3
} from 'lucide-react';
import { PigletRecord } from '../types';

import { useApp } from '../context/AppContext';
import { generateReproductiveReport } from '../services/pdfService';

interface PigletModuleProps { }

const PigletModule: React.FC<PigletModuleProps> = React.memo(() => {
  const { state, updateCycleInState } = useApp();
  const onUpdateCycle = updateCycleInState;
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const [selectedSowId, setSelectedSowId] = useState<string | null>(null);
  const [selectedPigletId, setSelectedPigletId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingStep, setRecordingStep] = useState<'selection' | 'form'>('selection');

  const [formData, setFormData] = useState<FarrowingRecord>({
    outcome: 'Nascimento',
    actualDate: new Date().toISOString().split('T')[0],
    totalBorn: 0,
    bornAlive: 0,
    stillborn: 0,
    mummified: 0,
    avgWeight: 0,
    observations: ''
  });

  const selectedCycle = useMemo(() =>
    state.cycles.find(c => c.id === selectedCycleId),
    [state.cycles, selectedCycleId]
  );

  const selectedSow = useMemo(() =>
    selectedCycle?.sows.find(s => s.id === selectedSowId),
    [selectedCycle, selectedSowId]
  );

  const handleStartRecording = (cycleId: string, sowId: string) => {
    const cycle = state.cycles.find(c => c.id === cycleId);
    const sow = cycle?.sows.find(s => s.id === sowId);

    setSelectedCycleId(cycleId);
    setSelectedSowId(sowId);

    if (sow?.farrowing) {
      setFormData(sow.farrowing);
      setRecordingStep('form');
    } else {
      setFormData({
        outcome: 'Nascimento',
        actualDate: new Date().toISOString().split('T')[0],
        totalBorn: 0,
        bornAlive: 0,
        stillborn: 0,
        mummified: 0,
        avgWeight: 0,
        cycleId: cycleId,
        sowId: sowId,
        observations: ''
      });
      setRecordingStep('selection');
    }
    setIsRecording(true);
  };

  const updateFormData = (updates: Partial<FarrowingRecord>) => {
    setFormData(prev => {
      const next = { ...prev, ...updates };

      if (next.outcome === 'Nascimento' && next.piglets && next.piglets.length > 0) {
        const piglets = next.piglets;
        next.totalBorn = piglets.length;
        next.bornAlive = piglets.filter(p => p.condition === 'Vivo' || p.condition === 'Fraco').length;
        next.stillborn = piglets.filter(p => p.condition === 'Natimorto').length;
        next.mummified = piglets.filter(p => p.condition === 'Mumificado').length;
        next.crushed = piglets.filter(p => p.condition === 'Esmagamento').length;
        const totalWeight = piglets.reduce((acc, p) => acc + (p.birthWeight || 0), 0);
        next.avgWeight = parseFloat((next.totalBorn > 0 ? totalWeight / next.totalBorn : 0).toFixed(2));
      }

      if (updates.actualDate && next.piglets) {
        next.piglets = next.piglets.map(p => ({ ...p, birthDate: updates.actualDate! }));
      }

      return next;
    });
  };

  const handleSave = () => {
    if (!selectedCycle || !selectedSow) return;

    let finalFormData = { ...formData };

    // 1. Criar automaticamente vínculo na tabela Leitões
    if (finalFormData.outcome === 'Nascimento' && finalFormData.totalBorn! > 0 && (!finalFormData.piglets || finalFormData.piglets.length === 0)) {
      const generatedPiglets: PigletRecord[] = [];
      const total = finalFormData.totalBorn!;
      for (let i = 0; i < total; i++) {
        generatedPiglets.push({
          id: `internal-${Date.now()}-${i + 1}`,
          producerId: selectedCycle.producerId,
          cycleId: selectedCycle.id,
          sowId: selectedSow.id,
          boarId: selectedSow.boarBreed || '',
          birthDate: finalFormData.actualDate,
          pigletId: `L-${(i + 1).toString().padStart(3, '0')}`,
          sex: 'F',
          birthWeight: parseFloat((finalFormData.avgWeight || 0).toFixed(2)),
          condition: 'Vivo',
          birthOrder: i + 1,
          type: 'Cruzado',
          observations: ''
        });
      }
      finalFormData.piglets = generatedPiglets;
      finalFormData.bornAlive = generatedPiglets.length;
    }

    const updatedSows = selectedCycle.sows.map(s =>
      s.id === selectedSowId ? { ...s, farrowing: finalFormData } : s
    );

    const updatedCycle: ReproductiveCycle = {
      ...selectedCycle,
      sows: updatedSows
    };

    onUpdateCycle(updatedCycle);
    setIsRecording(false);
    setSelectedSowId(null);
  };


  // Get sows near farrowing or farrowed without data
  const allSowsWithContext = useMemo(() => {
    const today = new Date();
    const nearPartoThreshold = new Date();
    nearPartoThreshold.setDate(today.getDate() + 15); // 15 dias de antecedência

    return state.cycles
      .flatMap(cycle => {
        const producer = state.producers.find(p => p.id === cycle.producerId);
        return cycle.sows.map(sow => ({
          cycle,
          sow,
          producerName: producer?.name || cycle.property.ownerName
        }));
      })
      .filter(item => {
        const isFarrowed = !!item.sow.farrowing;
        const dueDate = new Date(item.cycle.dueDate);

        // Regra: Sows perto do parto ou atrasadas
        const isNearOrOverdue = !isFarrowed && dueDate <= nearPartoThreshold;

        // Regra: Já pariram mas não registraram leitões individuais ou bornAlive está zerado
        const isFarrowedNoData = isFarrowed &&
          item.sow.farrowing?.outcome === 'Nascimento' &&
          (!item.sow.farrowing.piglets || item.sow.farrowing.piglets.length === 0);

        return isNearOrOverdue || isFarrowedNoData;
      })
      .sort((a, b) => new Date(a.cycle.dueDate).getTime() - new Date(b.cycle.dueDate).getTime());
  }, [state.cycles, state.producers]);

  // All born piglets for the "Other place" global registry
  const allRegisteredPiglets = useMemo(() =>
    state.cycles.flatMap(c =>
      c.sows.flatMap(s => s.farrowing?.piglets || [])
    ).sort((a, b) => new Date(b.birthDate).getTime() - new Date(a.birthDate).getTime()),
    [state.cycles]
  );

  const [bulkCount, setBulkCount] = useState(1);

  const addPiglet = () => {
    if (formData.outcome !== 'Nascimento') return;

    const newPiglets: PigletRecord[] = [];
    const currentCount = formData.piglets?.length || 0;

    for (let i = 0; i < bulkCount; i++) {
      const nextOrder = currentCount + i + 1;
      newPiglets.push({
        id: `internal-${Date.now()}-${nextOrder}-${i}`,
        producerId: selectedCycle?.producerId || '',
        cycleId: selectedCycle?.id || '',
        sowId: selectedSow?.id || '',
        boarId: selectedSow?.boarBreed || '',
        birthDate: formData.actualDate,
        pigletId: `L-${nextOrder.toString().padStart(3, '0')}`,
        sex: 'F',
        birthWeight: 0,
        condition: 'Vivo',
        birthOrder: nextOrder,
        type: 'Cruzado',
        observations: ''
      });
    }

    updateFormData({
      piglets: [...(formData.piglets || []), ...newPiglets]
    });
    setBulkCount(1); // Reset
  };

  const removePiglet = (id: string) => {
    updateFormData({
      piglets: (formData.piglets || []).filter(p => p.id !== id)
    });
  };

  const updatePiglet = (id: string, updates: Partial<PigletRecord>) => {
    updateFormData({
      piglets: (formData.piglets || []).map(p => p.id === id ? { ...p, ...updates } : p)
    });
  };

  // Historical data for the selected sow
  const sowHistory = selectedSowId ? state.cycles.flatMap(c =>
    c.sows.filter(s => s.id === selectedSowId && s.farrowing?.outcome === 'Nascimento')
      .map(s => s.farrowing!)
  ) : [];

  const cumulativeBorn = sowHistory.reduce((acc, f) => acc + (f.totalBorn || 0), 0);
  const cumulativeAlive = sowHistory.reduce((acc, f) => acc + (f.bornAlive || 0), 0);
  const totalLitterWeight = formData.piglets?.reduce((acc, p) => acc + (p.birthWeight || 0), 0) || 0;
  const stillbirthRate = formData.totalBorn ? ((formData.stillborn || 0) / formData.totalBorn) * 100 : 0;

  const calculateGMD = (piglet: PigletRecord) => {
    if (!piglet.weaningWeight || !piglet.weaningDate || !formData.actualDate) return 0;
    const birthDate = new Date(formData.actualDate);
    const weaningDate = new Date(piglet.weaningDate);
    const days = Math.max(1, Math.floor((weaningDate.getTime() - birthDate.getTime()) / (1000 * 60 * 60 * 24)));
    return (piglet.weaningWeight - piglet.birthWeight) / days;
  };

  const selectedPiglet = formData.piglets?.find(p => p.id === selectedPigletId);

  if (isRecording && selectedSow && selectedCycle) {
    if (recordingStep === 'selection') {
      const outcomes: { id: GestationOutcome, label: string, icon: React.ReactNode, color: string }[] = [
        { id: 'Nascimento', label: 'Nascimento de Leitões', icon: <Baby />, color: 'bg-emerald-50 text-emerald-600 border-emerald-100' },
        { id: 'Aborto', label: 'Aborto', icon: <Skull />, color: 'bg-rose-50 text-rose-600 border-rose-100' },
        { id: 'Natimorto Total', label: 'Natimorto Total', icon: <ZapOff />, color: 'bg-slate-50 text-slate-600 border-slate-100' },
        { id: 'Reabsorção', label: 'Reabsorção Embrionária', icon: <Activity />, color: 'bg-amber-50 text-amber-600 border-amber-100' },
        { id: 'Falso Cio', label: 'Falso Cio', icon: <AlertCircle />, color: 'bg-blue-50 text-blue-600 border-blue-100' },
        { id: 'Retorno ao Cio', label: 'Retorno ao Cio', icon: <RotateCcw />, color: 'bg-violet-50 text-violet-600 border-violet-100' },
      ];

      return (
        <div className="space-y-8 max-w-4xl mx-auto">
          <button
            onClick={() => setIsRecording(false)}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 font-bold transition-colors"
          >
            <ArrowLeft size={20} /> Voltar para Lista
          </button>

          <header className="text-center space-y-2">
            <h2 className="text-3xl font-black text-slate-800 tracking-tight italic uppercase">Resultado da Gestação</h2>
            <p className="text-slate-500 font-medium tracking-wide">
              Proprietário: <span className="text-slate-800 font-bold">{state.producers.find(p => p.id === selectedCycle.producerId)?.name || selectedCycle.property.ownerName}</span> |
              Matriz: <span className="text-blue-600 font-bold">{selectedSow.id}</span>
            </p>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {outcomes.map((outcome) => (
              <motion.button
                key={outcome.id}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setFormData({ ...formData, outcome: outcome.id });
                  setRecordingStep('form');
                }}
                className={`p-6 rounded-[2rem] border-2 text-left transition-all flex flex-col gap-4 ${outcome.color} hover:shadow-xl hover:shadow-current/5`}
              >
                <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                  {React.isValidElement(outcome.icon) ? React.cloneElement(outcome.icon as React.ReactElement<{ size?: number }>, { size: 24 }) : outcome.icon}
                </div>
                <div>
                  <p className="font-black uppercase tracking-widest text-xs opacity-60">Opção</p>
                  <p className="text-lg font-black tracking-tight leading-tight">{outcome.label}</p>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-8 max-w-4xl mx-auto">
        <button
          onClick={() => setRecordingStep('selection')}
          className="flex items-center gap-2 text-slate-500 hover:text-slate-800 font-bold transition-colors"
        >
          <ArrowLeft size={20} /> Alterar Resultado
        </button>

        <header className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className={`w-16 h-16 rounded-3xl flex items-center justify-center ${formData.outcome === 'Aborto' ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'}`}>
              {formData.outcome === 'Aborto' ? <Skull size={32} /> : <Baby size={32} />}
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                {formData.outcome === 'Aborto' ? 'Registro de Aborto' : 'Registro de Parto'}
              </h2>
              <p className="text-slate-500 font-medium">
                {state.producers.find(p => p.id === selectedCycle.producerId)?.name || selectedCycle.property.ownerName} |
                Matriz: <span className="text-blue-600 font-bold">{selectedSow.id}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Resultado</p>
              <p className="text-sm font-bold text-blue-600">{formData.outcome}</p>
            </div>
            <div className="px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Raça Matriz</p>
              <p className="text-sm font-bold text-slate-700">{selectedSow.breed}</p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-8">
              {formData.outcome === 'Nascimento' ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Data Real do Parto</label>
                      <input
                        type="date"
                        className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={formData.actualDate}
                        onChange={e => updateFormData({ actualDate: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Total de Nascidos</label>
                      <input
                        type="number"
                        className={`w-full px-6 py-4 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 ${formData.piglets?.length ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                        value={formData.totalBorn === 0 ? '' : formData.totalBorn}
                        placeholder="0"
                        readOnly={!!formData.piglets?.length}
                        onChange={e => {
                          const val = parseInt(e.target.value) || 0;
                          updateFormData({ totalBorn: val });
                        }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Nascidos Vivos</label>
                      <input
                        type="number"
                        className={`w-full px-6 py-4 border border-emerald-100 rounded-2xl font-bold text-emerald-700 outline-none focus:ring-2 focus:ring-emerald-600 ${formData.piglets?.length ? 'bg-slate-100 cursor-not-allowed' : 'bg-emerald-50'}`}
                        value={formData.bornAlive === 0 ? '' : formData.bornAlive}
                        placeholder="0"
                        readOnly={!!formData.piglets?.length}
                        onChange={e => {
                          const val = parseInt(e.target.value) || 0;
                          updateFormData({ bornAlive: val });
                          if (!formData.piglets?.length) {
                            setBulkCount(val > 0 ? val : 1);
                          }
                        }}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Natimortos</label>
                      <input
                        type="number"
                        className={`w-full px-6 py-4 border border-amber-100 rounded-2xl font-bold text-amber-700 outline-none focus:ring-2 focus:ring-amber-600 ${formData.piglets?.length ? 'bg-slate-100 cursor-not-allowed' : 'bg-amber-50'}`}
                        value={formData.stillborn === 0 ? '' : formData.stillborn}
                        placeholder="0"
                        readOnly={!!formData.piglets?.length}
                        onChange={e => updateFormData({ stillborn: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Mumificados</label>
                      <input
                        type="number"
                        className={`w-full px-6 py-4 border border-rose-100 rounded-2xl font-bold text-rose-700 outline-none focus:ring-2 focus:ring-rose-600 ${formData.piglets?.length ? 'bg-slate-100 cursor-not-allowed' : 'bg-rose-50'}`}
                        value={formData.mummified === 0 ? '' : formData.mummified}
                        placeholder="0"
                        readOnly={!!formData.piglets?.length}
                        onChange={e => updateFormData({ mummified: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Esmagados</label>
                      <input
                        type="number"
                        className={`w-full px-6 py-4 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-slate-600 ${formData.piglets?.length ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                        value={formData.crushed === 0 ? '' : formData.crushed}
                        placeholder="0"
                        readOnly={!!formData.piglets?.length}
                        onChange={e => updateFormData({ crushed: parseInt(e.target.value) || 0 })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Peso Médio da Leitegada (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      className={`w-full px-6 py-4 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 ${formData.piglets?.length ? 'bg-slate-100 cursor-not-allowed' : 'bg-slate-50'}`}
                      value={formData.avgWeight === 0 ? '' : formData.avgWeight}
                      placeholder="0.00"
                      readOnly={!!formData.piglets?.length}
                      onChange={e => updateFormData({ avgWeight: parseFloat(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="pt-8 border-t border-slate-100 space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic flex items-center gap-3">
                        <Baby className="text-blue-600" size={20} /> Cadastro Individual de Leitões
                      </h3>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center bg-slate-100 rounded-xl px-3 py-1 border border-slate-200">
                          <span className="text-[10px] font-black text-slate-400 uppercase mr-2">Qtd:</span>
                          <input
                            type="number"
                            min="1"
                            max="30"
                            className="w-12 bg-transparent border-none focus:ring-0 font-bold text-slate-700 text-sm"
                            value={bulkCount}
                            onChange={e => setBulkCount(Math.max(1, parseInt(e.target.value) || 1))}
                          />
                        </div>
                        <button
                          onClick={addPiglet}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-xs hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20"
                        >
                          <UserPlus size={16} /> {bulkCount > 1 ? `Adicionar ${bulkCount} Leitões` : 'Adicionar Leitão'}
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto border border-slate-100 rounded-3xl">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                            <th className="py-4 px-6">Ordem</th>
                            <th className="py-4 px-6">ID Leitão</th>
                            <th className="py-4 px-6">Brinco</th>
                            <th className="py-4 px-6">Sexo</th>
                            <th className="py-4 px-6">Peso (kg)</th>
                            <th className="py-4 px-6">Condição</th>
                            <th className="py-4 px-6">Tipo</th>
                            <th className="py-4 px-6">Obs</th>
                            <th className="py-4 px-6 text-right">Ação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {formData.piglets?.map((piglet) => (
                            <tr key={piglet.id} className="hover:bg-slate-50/50 transition-colors">
                              <td className="py-3 px-6">
                                <span className="text-xs font-black text-slate-400">#{piglet.birthOrder}</span>
                              </td>
                              <td className="py-3 px-6">
                                <input
                                  type="text"
                                  className="w-24 bg-transparent border-none focus:ring-0 font-bold text-slate-700 text-sm"
                                  value={piglet.pigletId}
                                  onChange={e => updatePiglet(piglet.id, { pigletId: e.target.value })}
                                />
                              </td>
                              <td className="py-3 px-6">
                                <input
                                  type="text"
                                  className="w-24 bg-transparent border-none focus:ring-0 font-bold text-slate-700 text-sm"
                                  value={piglet.earTag || ''}
                                  placeholder="---"
                                  onChange={e => updatePiglet(piglet.id, { earTag: e.target.value })}
                                />
                              </td>
                              <td className="py-3 px-6">
                                <select
                                  className="bg-transparent border-none focus:ring-0 font-bold text-slate-600 text-sm cursor-pointer"
                                  value={piglet.sex}
                                  onChange={e => updatePiglet(piglet.id, { sex: e.target.value as 'M' | 'F' })}
                                >
                                  <option value="M">M</option>
                                  <option value="F">F</option>
                                </select>
                              </td>
                              <td className="py-3 px-6">
                                <input
                                  type="number"
                                  step="0.01"
                                  className="w-20 bg-transparent border-none focus:ring-0 font-bold text-slate-700 text-sm"
                                  value={piglet.birthWeight === 0 ? '' : piglet.birthWeight}
                                  placeholder="0.00"
                                  onChange={e => updatePiglet(piglet.id, { birthWeight: parseFloat(e.target.value) || 0 })}
                                />
                              </td>
                              <td className="py-3 px-6">
                                <select
                                  className={`bg-transparent border-none focus:ring-0 font-bold text-sm cursor-pointer ${piglet.condition === 'Vivo' ? 'text-emerald-600' :
                                    piglet.condition === 'Fraco' ? 'text-amber-600' : 'text-rose-600'
                                    }`}
                                  value={piglet.condition}
                                  onChange={e => updatePiglet(piglet.id, { condition: e.target.value as 'Vivo' | 'Natimorto' | 'Mumificado' | 'Fraco' | 'Esmagamento' })}
                                >
                                  <option value="Vivo">Vivo</option>
                                  <option value="Natimorto">Natimorto</option>
                                  <option value="Mumificado">Mumificado</option>
                                  <option value="Fraco">Fraco</option>
                                  <option value="Esmagamento">Esmagamento</option>
                                </select>
                              </td>
                              <td className="py-3 px-6">
                                <select
                                  className="bg-transparent border-none focus:ring-0 font-bold text-slate-600 text-sm cursor-pointer"
                                  value={piglet.type}
                                  onChange={e => updatePiglet(piglet.id, { type: e.target.value as 'Puro' | 'Cruzado' })}
                                >
                                  <option value="Cruzado">Cruzado</option>
                                  <option value="Puro">Puro</option>
                                </select>
                              </td>
                              <td className="py-3 px-6">
                                <input
                                  type="text"
                                  className="w-full bg-transparent border-none focus:ring-0 font-medium text-slate-500 text-xs"
                                  value={piglet.observations || ''}
                                  placeholder="..."
                                  onChange={e => updatePiglet(piglet.id, { observations: e.target.value })}
                                />
                              </td>
                              <td className="py-3 px-6 text-right flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedPigletId(piglet.id)}
                                  className="p-2 text-blue-400 hover:text-blue-600 transition-colors"
                                  title="Ficha Individual"
                                >
                                  <FileText size={16} />
                                </button>
                                <button
                                  onClick={() => removePiglet(piglet.id)}
                                  className="p-2 text-slate-300 hover:text-rose-600 transition-colors"
                                >
                                  <Trash2 size={16} />
                                </button>
                              </td>
                            </tr>
                          ))}
                          {(!formData.piglets || formData.piglets.length === 0) && (
                            <tr>
                              <td colSpan={9} className="py-10 text-center text-slate-400 font-medium text-sm italic">
                                Nenhum leitão registrado individualmente.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : formData.outcome === 'Aborto' ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Data do Aborto</label>
                      <div className="relative">
                        <Calendar className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                        <input
                          type="date"
                          className="w-full pl-14 pr-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-rose-600"
                          value={formData.actualDate}
                          onChange={e => updateFormData({ actualDate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Idade Gestacional (Dias)</label>
                      <div className="relative">
                        <Clock className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                        <input
                          type="number"
                          className="w-full pl-14 pr-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-rose-600"
                          value={formData.gestationalAge || 0}
                          onChange={e => updateFormData({ gestationalAge: parseInt(e.target.value) || 0 })}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Possível Causa</label>
                    <div className="relative">
                      <Stethoscope className="absolute left-6 top-6 text-slate-400" size={20} />
                      <textarea
                        className="w-full pl-14 pr-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-rose-600 min-h-[100px]"
                        placeholder="Descreva a possível causa do aborto..."
                        value={formData.possibleCause || ''}
                        onChange={e => updateFormData({ possibleCause: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Observações Sanitárias</label>
                    <textarea
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-rose-600 min-h-[100px]"
                      placeholder="Notas sobre o estado de saúde da matriz..."
                      value={formData.sanitaryObservations || ''}
                      onChange={e => updateFormData({ sanitaryObservations: e.target.value })}
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-6">
                  <div className="p-6 bg-slate-50 rounded-3xl border border-slate-200 flex items-center gap-4">
                    <AlertCircle className="text-slate-400" size={32} />
                    <div>
                      <h4 className="font-black text-slate-800 uppercase tracking-wider">Registro Simplificado</h4>
                      <p className="text-sm text-slate-500 font-medium">Para este resultado, apenas a data e observações são necessárias.</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Data da Ocorrência</label>
                    <input
                      type="date"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      value={formData.actualDate}
                      onChange={e => updateFormData({ actualDate: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Observações Gerais</label>
                <textarea
                  className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 min-h-[100px]"
                  placeholder="Notas adicionais..."
                  value={formData.observations || ''}
                  onChange={e => updateFormData({ observations: e.target.value })}
                />
              </div>

              <button
                onClick={handleSave}
                className={`w-full py-5 rounded-2xl font-black uppercase tracking-widest flex items-center justify-center gap-3 shadow-lg transition-all active:scale-[0.98] ${formData.outcome === 'Aborto'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-500/20'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20'
                  }`}
              >
                <Save size={20} /> Salvar Registro
              </button>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-[#0f172a] p-8 rounded-[2.5rem] text-white space-y-6">
              <h3 className="text-lg font-black uppercase tracking-widest flex items-center gap-3">
                <Dna className="text-blue-400" size={20} /> Genealogia
              </h3>

              <div className="space-y-4">
                <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                  <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">Mãe (Matriz)</p>
                  <p className="font-bold text-white">{selectedSow.id} - {selectedSow.breed}</p>
                  <p className="text-xs text-white/60">Categoria: {selectedSow.category} | Ordem: {selectedSow.parity || '0'}</p>
                </div>

                <div className="flex justify-center">
                  <div className="w-px h-4 bg-white/20"></div>
                </div>

                <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
                  <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">Pai (Reprodutor)</p>
                  <p className="font-bold text-white">{selectedSow.boarBreed}</p>
                  <p className="text-xs text-white/60">Linha: {selectedCycle.receipt?.boarBreedObs || 'N/A'}</p>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-white/40 uppercase font-black">Tipo Insem.</span>
                  <span className="font-bold">{selectedCycle.inseminationType}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/40 uppercase font-black">Inseminação</span>
                  <span className="font-bold">{formatDate(selectedCycle.inseminationDate)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/40 uppercase font-black">Previsão Parto</span>
                  <span className="font-bold">{formatDate(selectedCycle.dueDate)}</span>
                </div>
              </div>
            </div>

            <div className="bg-blue-50 p-6 rounded-[2rem] border border-blue-100">
              <div className="flex items-start gap-3">
                <Activity className="text-blue-600 mt-1" size={20} />
                <div className="w-full">
                  <h4 className="font-black text-blue-900 text-sm uppercase tracking-wider mb-3">Indicadores Zootécnicos</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-blue-700/60 font-bold uppercase">Peso Total Leitegada</span>
                      <span className="font-black text-blue-900">{totalLitterWeight.toFixed(2)} kg</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-blue-700/60 font-bold uppercase">Taxa Natimortalidade</span>
                      <span className="font-black text-blue-900">{stillbirthRate.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-blue-700/60 font-bold uppercase">Prolificidade Atual</span>
                      <span className="font-black text-blue-900">{formData.totalBorn || 0}</span>
                    </div>
                    <div className="pt-2 border-t border-blue-200 mt-2">
                      <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Histórico Acumulado Matriz</p>
                      <div className="flex justify-between text-xs">
                        <span className="text-blue-700/60 font-bold uppercase">Total Nascidos</span>
                        <span className="font-black text-blue-900">{cumulativeBorn}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-blue-700/60 font-bold uppercase">Total Vivos</span>
                        <span className="font-black text-blue-900">{cumulativeAlive}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <AnimatePresence>
        {selectedPiglet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <header className="bg-[#0f172a] p-8 text-white flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center">
                    <FileText className="text-blue-400" size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black tracking-tight italic uppercase">Ficha do Leitão</h3>
                    <p className="text-blue-400 font-bold text-sm">{selectedPiglet.pigletId}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedPigletId(null)}
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                >
                  <Plus className="rotate-45" size={20} />
                </button>
              </header>

              <div className="p-8 overflow-y-auto space-y-8">
                {/* Dados Automáticos */}
                <section className="space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                    <Activity size={14} /> Dados de Origem
                  </h4>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">ID Mãe</p>
                      <p className="font-bold text-slate-700">{selectedPiglet.sowId}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Raça Mãe</p>
                      <p className="font-bold text-slate-700">{selectedSow?.breed || '---'}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">ID Pai</p>
                      <p className="font-bold text-slate-700">{selectedPiglet.boarId}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Nascimento</p>
                      <p className="font-bold text-slate-700">{formatDate(selectedPiglet.birthDate)}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Ordem Parto</p>
                      <p className="font-bold text-slate-700">{selectedSow?.parity || 0}</p>
                    </div>
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Tamanho Leitegada</p>
                      <p className="font-bold text-slate-700">{formData.totalBorn || 0}</p>
                    </div>
                  </div>
                </section>

                {/* Acompanhamento de Peso */}
                <section className="space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                    <TrendingUp size={14} /> Acompanhamento de Peso
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Peso 7º Dia (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={selectedPiglet.weight7Days || ''}
                        onChange={e => updatePiglet(selectedPiglet.id, { weight7Days: parseFloat(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Peso 21º Dia (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={selectedPiglet.weight21Days || ''}
                        onChange={e => updatePiglet(selectedPiglet.id, { weight21Days: parseFloat(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Peso Desmame (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={selectedPiglet.weaningWeight || ''}
                        onChange={e => updatePiglet(selectedPiglet.id, { weaningWeight: parseFloat(e.target.value) || 0 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Data Desmame</label>
                      <input
                        type="date"
                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={selectedPiglet.weaningDate || ''}
                        onChange={e => updatePiglet(selectedPiglet.id, { weaningDate: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex justify-between items-center">
                    <span className="text-xs font-black text-emerald-600 uppercase tracking-widest">Ganho Médio Diário (GMD)</span>
                    <span className="text-lg font-black text-emerald-700">{calculateGMD(selectedPiglet).toFixed(3)} kg/dia</span>
                  </div>
                </section>

                {/* Destino */}
                <section className="space-y-4">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                    <MapPin size={14} /> Destino e Status
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Destino Final</label>
                      <select
                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={selectedPiglet.destination || ''}
                        onChange={e => updatePiglet(selectedPiglet.id, { destination: e.target.value as 'Reposição' | 'Engorda' | 'Venda' | 'Óbito' })}
                      >
                        <option value="">Selecionar...</option>
                        <option value="Reposição">Reposição</option>
                        <option value="Engorda">Engorda</option>
                        <option value="Venda">Venda</option>
                        <option value="Óbito">Óbito</option>
                      </select>
                    </div>
                    {selectedPiglet.destination === 'Óbito' && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Motivo do Óbito</label>
                        <input
                          type="text"
                          className="w-full px-5 py-3 bg-rose-50 border border-rose-100 rounded-xl font-bold text-rose-700 outline-none focus:ring-2 focus:ring-rose-600"
                          value={selectedPiglet.deathReason || ''}
                          placeholder="Causa da morte..."
                          onChange={e => updatePiglet(selectedPiglet.id, { deathReason: e.target.value })}
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase ml-2">Conversão Alimentar (CA)</label>
                      <input
                        type="number"
                        step="0.01"
                        className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                        value={selectedPiglet.feedConversion || ''}
                        placeholder="0.00"
                        onChange={e => updatePiglet(selectedPiglet.id, { feedConversion: parseFloat(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                </section>
              </div>

              <footer className="p-8 bg-slate-50 border-t border-slate-100">
                <button
                  onClick={() => setSelectedPigletId(null)}
                  className="w-full bg-[#0f172a] text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all"
                >
                  Fechar Ficha
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight italic uppercase">Módulo de Leitões</h2>
          <p className="text-slate-500 font-medium">Gestão de partos, previsões e registro global.</p>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => generateReproductiveReport(state)}
            className="flex items-center gap-3 px-6 py-3 bg-[#0f172a] text-white rounded-[2rem] font-black uppercase tracking-[0.1em] hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20 group text-xs"
          >
            <FileText className="group-hover:scale-110 transition-transform" size={18} /> Exportar Relatório PDF
          </button>
          <div className="px-6 py-3 bg-white border border-slate-200 rounded-2xl shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
              <Activity size={20} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Nascidos</p>
              <p className="text-lg font-black text-slate-800">
                {state.cycles.reduce((acc, cycle) => acc + cycle.sows.reduce((sAcc, s) => sAcc + (s.farrowing?.outcome === 'Nascimento' ? (s.farrowing?.bornAlive || 0) : 0), 0), 0)}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="space-y-4">
        <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic flex items-center gap-2">
          <Clock className="text-blue-600" size={20} /> Partos Pendentes / Próximos
        </h3>
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                  <th className="py-6 px-8">Matriz / Ciclo</th>
                  <th className="py-6 px-8">Genealogia (Macho)</th>
                  <th className="py-6 px-8">Previsão Parto</th>
                  <th className="py-6 px-8">Status / Resultado</th>
                  <th className="py-6 px-8 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {allSowsWithContext.map((item) => {
                  const { cycle, sow, producerName } = item;
                  const isFarrowed = !!sow.farrowing;
                  const isOverdue = !isFarrowed && new Date(cycle.dueDate) < new Date();

                  return (
                    <tr key={`${cycle.id}-${sow.id}`} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-6 px-8">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isFarrowed
                            ? sow.farrowing?.outcome === 'Nascimento' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            : 'bg-blue-50 text-blue-600'
                            }`}>
                            {isFarrowed
                              ? sow.farrowing?.outcome === 'Nascimento' ? <CheckCircle2 size={24} /> : <Skull size={24} />
                              : <Baby size={24} />
                            }
                          </div>
                          <div>
                            <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-0.5">{item.producerName}</p>
                            <p className="font-black text-slate-800 tracking-tight">Brinco: {sow.id}</p>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{sow.breed} | OP: {sow.parity || 0}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-6 px-8">
                        <div className="flex items-center gap-2">
                          <Dna size={14} className="text-slate-300" />
                          <span className="text-sm font-bold text-slate-600">{sow.boarBreed}</span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium">Insem: {formatDate(cycle.inseminationDate)}</p>
                      </td>
                      <td className="py-6 px-8">
                        <div className="flex items-center gap-2">
                          <Calendar size={14} className="text-slate-300" />
                          <span className={`text-sm font-bold ${isOverdue ? 'text-rose-600' : 'text-slate-600'}`}>
                            {formatDate(cycle.dueDate)}
                          </span>
                        </div>
                        {isOverdue && <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Atrasado</span>}
                      </td>
                      <td className="py-6 px-8">
                        {isFarrowed ? (
                          <div className="flex items-center gap-4">
                            {sow.farrowing?.outcome === 'Nascimento' ? (
                              <>
                                <div className="text-center">
                                  <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Vivos</p>
                                  <p className="text-sm font-black text-emerald-600">{sow.farrowing?.bornAlive}</p>
                                </div>
                                <div className="w-px h-6 bg-slate-100"></div>
                                <div className="text-center">
                                  <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Peso</p>
                                  <p className="text-sm font-black text-blue-600">{sow.farrowing?.avgWeight}kg</p>
                                </div>
                              </>
                            ) : (
                              <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${sow.farrowing?.outcome === 'Aborto' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'
                                }`}>
                                {sow.farrowing?.outcome}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="px-3 py-1 bg-blue-50 text-blue-600 text-[10px] font-black uppercase tracking-widest rounded-full">
                            Aguardando
                          </span>
                        )}
                      </td>
                      <td className="py-6 px-8 text-right">
                        <button
                          onClick={() => handleStartRecording(cycle.id, sow.id)}
                          className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 ml-auto ${isFarrowed
                            ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-500/10'
                            }`}
                        >
                          {isFarrowed ? <History size={16} /> : <Plus size={16} />}
                          {isFarrowed ? 'Editar' : 'Registrar Parto'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {allSowsWithContext.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-4 opacity-20 text-slate-400">
                        <Baby size={64} />
                        <p className="font-black uppercase tracking-[0.2em]">Nenhum parto pendente</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight italic flex items-center gap-2">
          <History className="text-blue-600" size={20} /> Registro Global de Leitões (Nascidos)
        </h3>
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50/50 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                  <th className="py-6 px-8">ID Leitão</th>
                  <th className="py-6 px-8">Origem (Matriz)</th>
                  <th className="py-6 px-8">Data Nasc.</th>
                  <th className="py-6 px-8">Peso / Sexo</th>
                  <th className="py-6 px-8">Status</th>
                  <th className="py-6 px-8 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {allRegisteredPiglets.map((piglet) => (
                  <tr key={piglet.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-6 px-8">
                      <p className="font-black text-slate-800 uppercase">{piglet.pigletId}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Brinco: {piglet.earTag || '---'}</p>
                    </td>
                    <td className="py-6 px-8">
                      <p className="text-sm font-bold text-slate-600">Matriz: {piglet.sowId}</p>
                      <p className="text-[10px] text-blue-500 font-black uppercase tracking-widest">Ciclo: {piglet.cycleId.slice(-6).toUpperCase()}</p>
                    </td>
                    <td className="py-6 px-8">
                      <span className="text-sm font-bold text-slate-600">{formatDate(piglet.birthDate)}</span>
                    </td>
                    <td className="py-6 px-8">
                      <div className="flex items-center gap-4">
                        <span className="text-sm font-black text-blue-600">{piglet.birthWeight}kg</span>
                        <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${piglet.sex === 'F' ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-blue-600'}`}>
                          {piglet.sex}
                        </span>
                      </div>
                    </td>
                    <td className="py-6 px-8">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${piglet.condition === 'Vivo' ? 'bg-emerald-50 text-emerald-600' :
                        piglet.condition === 'Fraco' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'
                        }`}>
                        {piglet.condition}
                      </span>
                    </td>
                    <td className="py-6 px-8 text-right">
                      <button
                        onClick={() => {
                          const cycle = state.cycles.find(c => c.id === piglet.cycleId);
                          const sow = cycle?.sows.find(s => s.id === piglet.sowId);
                          if (cycle && sow) {
                            setSelectedCycleId(piglet.cycleId);
                            setSelectedSowId(piglet.sowId);
                            setSelectedPigletId(piglet.id);
                            if (sow.farrowing) {
                              setFormData(sow.farrowing);
                              setIsRecording(true);
                              setRecordingStep('form');
                            }
                          }
                        }}
                        className="text-blue-500 hover:text-blue-700 p-2"
                      >
                        <Edit3 size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
                {allRegisteredPiglets.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-20 text-center text-slate-400 font-medium italic">
                      Nenhum leitão registrado individualmente até o momento.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
});

export default PigletModule;
