
import React, { useState, useMemo, useEffect } from 'react';
import {
  ReproductiveCycle,
  PropertyInfo,
  SowData,
  Producer,
  SemenTraceability,
  AppSettings,
  BoarData
} from '../types';
import {
  calculateInseminationDate,
  calculateEndHormoneDate,
  calculateDueDate,
  formatDate,
  formatDateForInput
} from '../utils/dateHelpers';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Calendar, PiggyBank, Save, X, Tag, Check, AlertCircle, FileText, Users, RefreshCcw, ShieldAlert, Activity } from 'lucide-react';
import { parseISO, getDay } from 'date-fns';

import { useApp } from '../context/AppContext';

interface Props {
  onSave: (cycle: ReproductiveCycle) => void;
  onCancel: () => void;
  property: PropertyInfo;
  initialData?: ReproductiveCycle;
  producerId?: string;
}

const CATEGORIES: ('Nulípara' | 'Primípara' | 'Multípara')[] = ['Nulípara', 'Primípara', 'Multípara'];

const CycleForm: React.FC<Props> = React.memo(({ onSave, onCancel, property, initialData, producerId }) => {
  const { state } = useApp();
  const { producers = [], cycles: existingCycles = [], settings } = state;
  const [startDate, setStartDate] = useState(initialData ? initialData.startDate.split('T')[0] : formatDateForInput(new Date()));
  const [hormoneType, setHormoneType] = useState(initialData?.hormoneType || settings.availableHormones[0]);
  const [inseminationType, setInseminationType] = useState<ReproductiveCycle['inseminationType']>(initialData?.inseminationType || 'IA Cervical');
  const isExistingCycle = !!initialData?.id && !initialData.id.startsWith('CYC-'); // CYC- é usado para novos

  const [sows, setSows] = useState<SowData[]>(() => {
    // Se for pré-seleção do dossiê (1 porca), não colocamos na tabela ainda para ela aparecer no formulário
    if (initialData?.sows?.length === 1 && !isExistingCycle) {
      return [];
    }
    return initialData?.sows || [];
  });
  const [observations, setObservations] = useState(initialData?.observations || '');

  const [semenTraceabilityMap, setSemenTraceabilityMap] = useState<Record<string, SemenTraceability>>(() => {
    if (initialData?.semenTraceabilityMap) return initialData.semenTraceabilityMap;
    if (initialData?.semenTraceability) {
      const firstBreed = initialData.sows[0]?.boarBreed || 'Geral';
      return { [firstBreed]: initialData.semenTraceability };
    }
    return {};
  });



  const [inseminationDate, setInseminationDate] = useState(() => {
    if (initialData?.startDate) {
      const start = parseISO(initialData.startDate);
      const insDate = calculateInseminationDate(start);
      return formatDateForInput(insDate);
    } else if (initialData?.inseminationDate) {
      return initialData.inseminationDate;
    } else {
      const start = new Date();
      const insDate = calculateInseminationDate(start);
      return formatDateForInput(insDate);
    }
  });
  const [dueDate, setDueDate] = useState(() => {
    if (initialData?.startDate) {
      const start = parseISO(initialData.startDate);
      const insDate = calculateInseminationDate(start);
      const due = calculateDueDate(insDate, settings.gestationDays);
      return formatDateForInput(due);
    } else if (initialData?.dueDate) {
      return initialData.dueDate;
    } else {
      const start = new Date();
      const insDate = calculateInseminationDate(start);
      const due = calculateDueDate(insDate, settings.gestationDays);
      return formatDateForInput(due);
    }
  });

  const [batchCount, setBatchCount] = useState(1);
  const [batchBreed, setBatchBreed] = useState<string>(() => {
    if (initialData?.sows?.length === 1 && !isExistingCycle) return initialData.sows[0].breed;
    return settings.sowBreeds[0] || '';
  });
  const [batchCategory, setBatchCategory] = useState<'Nulípara' | 'Primípara' | 'Multípara'>(() => {
    if (initialData?.sows?.length === 1 && !isExistingCycle) return initialData.sows[0].category;
    return 'Nulípara';
  });
  const [batchBoarBreed, setBatchBoarBreed] = useState<string>(() => {
    if (initialData?.sows?.length === 1 && !isExistingCycle) return initialData.sows[0].boarBreed || settings.boarBreeds[0] || '';
    return settings.boarBreeds[0] || '';
  });
  const [singleSowId, setSingleSowId] = useState(() => {
    // Se temos exatamente uma porca pré-selecionada e não estamos editando um ciclo existente
    if (initialData?.sows?.length === 1 && !initialData.id.includes('CYC-LOG')) {
      return initialData.sows[0].id;
    }
    return '';
  });
  const [batchParity, setBatchParity] = useState<number>(() => {
    if (initialData?.sows?.length === 1 && !isExistingCycle) {
      const sow = initialData.sows[0];
      return sow.category === 'Nulípara' ? 1 : (sow.parity || 2);
    }
    return 1;
  });

  const activeBoarBreeds = useMemo(() => {
    const breeds = sows.map(s => s.boarBreed).filter(Boolean);
    // Se não houver porcas na tabela mas houver uma configuração de lote, usamos essa raça
    if (breeds.length === 0 && batchBoarBreed) {
      return [batchBoarBreed];
    }
    return Array.from(new Set(breeds));
  }, [sows, batchBoarBreed]);

  const [showBatchModal, setShowBatchModal] = useState(false);
  const [showProducerSowsModal, setShowProducerSowsModal] = useState(false);
  const [tempBatchData, setTempBatchData] = useState<{ id: string, breed: string, boarBreed: string, category: 'Nulípara' | 'Primípara' | 'Multípara' }[]>([]);

  const currentProducer = useMemo(() => {
    const id = producerId || initialData?.producerId;
    if (id) {
      return producers.find(p => p.id === id);
    }
    return producers.find(p => p.name === property.ownerName && p.location === property.location);
  }, [producers, property.ownerName, property.location, producerId, initialData?.producerId]);

  const updateDates = (startVal: string) => {
    setStartDate(startVal);
    if (startVal) {
      const start = parseISO(startVal);
      const insDate = calculateInseminationDate(start);
      const due = calculateDueDate(insDate, settings.gestationDays);

      setInseminationDate(formatDateForInput(insDate));
      setDueDate(formatDateForInput(due));
    }
  };

  const handleOpenBatchModal = () => {
    if (batchCount <= 1) {
      addSingleSow();
      return;
    }
    setTempBatchData(new Array(batchCount).fill(null).map(() => ({
      id: '',
      breed: batchBreed,
      boarBreed: batchBoarBreed,
      category: batchCategory
    })));
    setShowBatchModal(true);
  };

  // Efeito para vincular rastreabilidade ao selecionar raça/reprodutor para CADA raça ativa
  useEffect(() => {
    if (initialData) return; // Não auto-preencher ao editar ciclo existente, respeitar o que já foi salvo

    activeBoarBreeds.forEach(breed => {
      // Se já tiver dados para esta raça no mapa, não sobrescrever (a menos que seja a primeira vez)
      if (semenTraceabilityMap[breed] && semenTraceabilityMap[breed].companyName) return;

      // 1. Tentar encontrar nos reprodutores oficiais do produtor atual
      const producerBoar = currentProducer?.boars?.find(b => b.breed === breed || b.id === breed);

      if (producerBoar && (producerBoar.companyName || producerBoar.batch)) {
        setSemenTraceabilityMap(prev => ({
          ...prev,
          [breed]: {
            companyName: producerBoar.companyName || '',
            boarId: producerBoar.id || '',
            batch: producerBoar.batch || '',
            collectionDate: producerBoar.collectionDate || '',
            utilityDate: producerBoar.utilityDate || ''
          }
        }));
        return;
      }

      // 2. Fallback: Procurar no histórico global de ciclos por esta raça
      const lastCycle = [...existingCycles]
        .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
        .find(c => (c.sows.some(s => s.boarBreed === breed) || c.semenTraceability?.boarId === breed || (c.semenTraceabilityMap && c.semenTraceabilityMap[breed])) && (c.semenTraceability || c.semenTraceabilityMap?.[breed]));

      const traceabilityData = lastCycle?.semenTraceabilityMap?.[breed] || lastCycle?.semenTraceability;

      if (traceabilityData) {
        setSemenTraceabilityMap(prev => ({
          ...prev,
          [breed]: traceabilityData
        }));
      } else {
        // Inicializar com campos vazios se não encontrar nada
        setSemenTraceabilityMap(prev => ({
          ...prev,
          [breed]: prev[breed] || {
            companyName: '',
            boarId: '',
            batch: '',
            collectionDate: '',
            utilityDate: ''
          }
        }));
      }
    });
  }, [activeBoarBreeds, currentProducer, existingCycles, initialData]);

  const isIdInUse = (id: string, excludeCurrentFormIndex?: number) => {
    const trimmedId = id.trim();
    if (!trimmedId) return false;

    // Check in current form's sows list
    const alreadyInForm = sows.some((s, idx) =>
      idx !== excludeCurrentFormIndex && s.id === trimmedId
    );

    return alreadyInForm;
  };

  const addSingleSow = () => {
    const trimmedId = singleSowId.trim();
    if (!trimmedId) {
      alert('Por favor, selecione o Brinco da matriz.');
      return;
    }

    if (isIdInUse(trimmedId)) {
      alert(`Atenção: A Matriz #${trimmedId} JÁ ESTÁ na tabela abaixo neste planejamento! Você não precisa adicioná-la novamente.`);
      return;
    }

    const existingSow = currentProducer?.sows.find(s => s.id === trimmedId);

    setSows([...sows, {
      id: trimmedId,
      producerId: currentProducer?.id || '',
      breed: existingSow ? existingSow.breed : batchBreed,
      category: existingSow ? existingSow.category : batchCategory,
      parity: batchParity || (existingSow?.category === 'Nulípara' ? 1 : 2),
      boarBreed: batchBoarBreed
    }]);
    setSingleSowId('');
    setBatchParity(1);
  };

  const confirmBatchAddition = () => {
    const duplicates: string[] = [];

    tempBatchData.forEach((item, idx) => {
      const trimmedId = item.id.trim();
      if (!trimmedId) return;

      // Check against other items in the batch
      const inBatch = tempBatchData.some((other, oIdx) => oIdx < idx && other.id.trim() === trimmedId);

      // Check against sows already in the form
      const inForm = sows.some(s => s.id === trimmedId);

      if (inBatch || inForm) {
        duplicates.push(trimmedId);
      }
    });

    if (tempBatchData.some(item => !item.id.trim())) {
      alert('Por favor, preencha todos os IDs do registro.');
      return;
    }

    if (duplicates.length > 0) {
      alert(`Os seguintes brincos já estão em uso: ${duplicates.join(', ')}`);
      return;
    }

    const newSows: SowData[] = tempBatchData.map(item => {
      const existingSow = currentProducer?.sows.find(s => s.id === item.id.trim());
      return {
        id: item.id.trim(),
        producerId: currentProducer?.id || '',
        breed: existingSow ? existingSow.breed : item.breed,
        category: existingSow ? existingSow.category : item.category,
        boarBreed: item.boarBreed
      };
    });

    setSows([...sows, ...newSows]);
    setShowBatchModal(false);
    setTempBatchData([]);
    setBatchCount(1);
  };

  const removeSow = (index: number) => {
    setSows(sows.filter((_, i) => i !== index));
  };

  const applyBatchSettingsToAll = () => {
    if (sows.length === 0) return;
    const updated = sows.map(s => ({
      ...s,
      breed: batchBreed,
      category: batchCategory,
      boarBreed: batchBoarBreed,
      parity: batchParity || (batchCategory === 'Nulípara' ? 1 : (s.parity || 2))
    }));
    setSows(updated);
  };


  const handleSave = () => {
    if (!currentProducer) {
      alert('Produtor não encontrado. Por favor, selecione um produtor válido.');
      return;
    }

    if (sows.length === 0) {
      // Se não tem porcas na tabela, mas o ID único está preenchido, tenta adicionar automaticamente
      if (singleSowId) {
        const trimmedId = singleSowId.trim();
        const existingSow = currentProducer?.sows.find(s => s.id === trimmedId);
        const autoSow: SowData = {
          id: trimmedId,
          producerId: currentProducer?.id || '',
          breed: existingSow ? existingSow.breed : batchBreed,
          category: existingSow ? existingSow.category : batchCategory,
          parity: batchParity || (existingSow?.category === 'Nulípara' ? 1 : 2),
          boarBreed: batchBoarBreed
        };
        handleSaveWithSows([autoSow]);
        return;
      }
      alert('Adicione pelo menos uma porca ao ciclo.');
      return;
    }
    handleSaveWithSows(sows);
  };

  const handleSaveWithSows = (finalSows: SowData[]) => {
    const ids = finalSows.map(s => s.id.trim());
    const hasDuplicatesInForm = ids.some((id, index) => ids.indexOf(id) !== index);
    if (hasDuplicatesInForm) {
      alert('Existem porcas com IDs/Brincos duplicados neste ciclo. Por favor, corrija antes de salvar.');
      return;
    }

    const cycle: ReproductiveCycle = {
      id: initialData?.id || `CYC-LOG-${Date.now()}`,
      producerId: currentProducer?.id || '',
      startDate: startDate,
      hormoneType,
      inseminationType,
      sows: finalSows,
      inseminationDate,
      dueDate,
      property,
      observations: observations.trim() || undefined,
      semenTraceabilityMap: Object.keys(semenTraceabilityMap).length > 0 ? semenTraceabilityMap : undefined,
      // Fallback para versões anteriores que esperam um objeto único
      semenTraceability: activeBoarBreeds.length > 0 ? semenTraceabilityMap[activeBoarBreeds[0]] : undefined,
      status: initialData?.status || 'active'
    };

    onSave(cycle);
  };

  return (
    <div className="space-y-10">
      {/* 1. Protocolo */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100"
      >
        <h3 className="text-xl font-black text-slate-800 mb-8 flex items-center gap-3 italic uppercase tracking-tight">
          <Calendar className="text-blue-600" size={24} />
          Protocolo Hormonal
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-3">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Data Inicial da Aplicação</label>
            <div className="relative group">
              <input
                type="date"
                className={`w-full px-6 py-4 rounded-2xl border outline-none font-bold text-slate-700 transition-all ${getDay(parseISO(startDate)) === 3
                  ? 'border-emerald-200 bg-emerald-50 focus:ring-emerald-500'
                  : 'border-slate-200 bg-slate-50 focus:ring-blue-600'
                  }`}
                value={startDate}
                onChange={e => updateDates(e.target.value)}
              />
              <div className="mt-2 flex items-center gap-2">
                {getDay(parseISO(startDate)) === 3 ? (
                  <span className="text-[10px] font-black text-emerald-600 uppercase flex items-center gap-1">
                    <Check size={12} /> Dia Ideal Progene (Quarta)
                  </span>
                ) : (
                  <span className="text-[10px] font-black text-amber-500 uppercase flex items-center gap-1">
                    <AlertCircle size={12} /> Sugestão: Iniciar na Quarta
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Tipo de Hormônio</label>
            <select
              className="w-full px-6 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none font-bold text-slate-700 bg-slate-50 transition-all appearance-none cursor-pointer"
              value={hormoneType}
              onChange={e => setHormoneType(e.target.value)}
            >
              {settings.availableHormones.map(h => (
                <option key={h} value={h}>{h}</option>
              ))}
              <option value="Outro">Outro</option>
            </select>
          </div>
          <div className="space-y-3">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Tipo de Inseminação</label>
            <select
              className="w-full px-6 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none font-bold text-slate-700 bg-slate-50 transition-all appearance-none cursor-pointer"
              value={inseminationType}
              onChange={e => setInseminationType(e.target.value as 'IA Cervical' | 'IA Pós-Cervical' | 'Monta Natural')}
            >
              <option value="IA Cervical">IA Cervical</option>
              <option value="IA Pós-Cervical">IA Pós-Cervical</option>
              <option value="Monta Natural">Monta Natural</option>
            </select>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-blue-50 p-6 rounded-3xl border border-blue-100 relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 p-4 opacity-[0.03] group-hover:scale-110 transition-transform">
              <Calendar size={120} className="text-blue-900" />
            </div>
            <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
              <ShieldAlert size={12} /> Filtro Técnico Progene
            </p>
            <p className="text-2xl font-black text-[#0a2558] tracking-tight mb-1">{inseminationDate ? formatDate(inseminationDate) : '---'}</p>
            <p className="text-[10px] font-bold text-[#0a2558]/60 uppercase tracking-widest mb-3">Inseminação (Quinta-feira)</p>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/80 rounded-lg text-[9px] text-blue-600 font-black uppercase shadow-sm">
              <Check size={10} /> Protocolo 18+5 (23 dias) OK
            </div>
          </div>

          <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100 relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 p-4 opacity-[0.03] group-hover:scale-110 transition-transform">
              <Activity size={100} className="text-indigo-900" />
            </div>
            <p className="text-[10px] font-black text-indigo-600 uppercase tracking-[0.2em] mb-2">Fim da Aplicação</p>
            <p className="text-2xl font-black text-indigo-900 tracking-tight mb-1">
              {startDate ? formatDate(calculateEndHormoneDate(parseISO(startDate))) : '---'}
            </p>
            <p className="text-[10px] font-bold text-indigo-900/60 uppercase tracking-widest">Protocolo D18 Completo</p>
          </div>

          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-200 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform">
              <PiggyBank size={80} className="text-slate-900" />
            </div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Previsão de Parto</p>
            <p className="text-2xl font-black text-slate-800 tracking-tight">{dueDate ? formatDate(dueDate) : '---'}</p>
            <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase">
              <AlertCircle size={12} /> {settings.gestationDays} dias de gestação
            </div>
          </div>
        </div>
      </motion.section>

      {/* 2. Porcas */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100"
      >
        <h3 className="text-xl font-black text-slate-800 mb-8 flex items-center justify-between italic uppercase tracking-tight">
          <div className="flex items-center gap-3">
            <PiggyBank className="text-blue-600" size={24} />
            Identificação das Porcas
          </div>
          {currentProducer && currentProducer.sows.length > 0 && (
            <button
              type="button"
              onClick={() => setShowProducerSowsModal(true)}
              className="px-4 py-2 bg-blue-50 text-blue-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-100 transition-all flex items-center gap-2"
            >
              <Users size={14} /> Base de Dados do Produtor
            </button>
          )}
        </h3>

        {/* Configuração do Lote */}
        <div className="bg-slate-50/50 p-6 rounded-[2rem] border border-slate-100 mb-8 shadow-inner">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h4 className="font-black text-slate-800 uppercase tracking-tight italic text-sm">Configuração Rápida do Lote</h4>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Defina dados comuns e aplique a todas as matrizes selecionadas</p>
            </div>
            {sows.length > 0 && (
              <button
                type="button"
                onClick={applyBatchSettingsToAll}
                className="bg-blue-600 hover:bg-blue-700 text-white font-black px-6 py-3 rounded-xl transition-all flex items-center gap-2 text-[10px] uppercase tracking-widest shadow-lg shadow-blue-500/30"
              >
                <Check size={14} /> Aplicar a Todas ({sows.length})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Raça Porca (Lote)</label>
              <select
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                value={batchBreed}
                onChange={e => setBatchBreed(e.target.value)}
              >
                {settings.sowBreeds.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Categoria (Lote)</label>
              <select
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-black uppercase text-blue-600 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                value={batchCategory}
                onChange={e => {
                  const newCat = e.target.value as any;
                  setBatchCategory(newCat);
                  if (newCat === 'Nulípara') setBatchParity(1);
                  else if (batchParity <= 1) setBatchParity(2);
                }}
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Ordem Parto (Lote)</label>
              <input
                type="number"
                min={batchCategory === 'Nulípara' ? 1 : 2}
                max={10}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                value={batchParity}
                onChange={e => setBatchParity(parseInt(e.target.value) || (batchCategory === 'Nulípara' ? 1 : 2))}
                readOnly={batchCategory === 'Nulípara'}
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Raça Macho (Lote)</label>
              <select
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-800 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                value={batchBoarBreed}
                onChange={e => setBatchBoarBreed(e.target.value)}
              >
                {currentProducer?.boars && currentProducer.boars.length > 0 ? (
                  <>
                    <optgroup label="Reprodutores do Produtor">
                      {currentProducer.boars.map(b => (
                        <option key={b.id} value={b.breed}>#{b.id} - {b.breed}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Catálogo Geral">
                      {settings.boarBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                    </optgroup>
                  </>
                ) : (
                  settings.boarBreeds.map(b => <option key={b} value={b}>{b}</option>)
                )}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-slate-50/50 p-6 rounded-[2rem] border border-slate-100 mb-8 border-dashed">
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 block mb-3">Adicionar Matrizes individuais ou via Lote rápido</label>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div className="md:col-span-2 space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Brincos Disponíveis</label>
              <select
                className="w-full px-4 py-4 rounded-2xl border border-slate-200 bg-white font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                value={singleSowId}
                onChange={e => {
                  const sid = e.target.value;
                  setSingleSowId(sid);
                  const existingSow = currentProducer?.sows.find(s => s.id === sid);
                  if (existingSow) {
                    setBatchBreed(existingSow.breed);
                    setBatchCategory(existingSow.category);
                    setBatchParity(existingSow.category === 'Nulípara' ? 1 : (existingSow.parity || 2));
                  }
                }}
              >
                <option value="">Selecione o Brinco / ID...</option>
                {currentProducer?.sows
                  .filter(s => !sows.some(added => added.id === s.id))
                  .map(s => (
                    <option key={s.id} value={s.id}>#{s.id} - {s.breed}</option>
                  ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Qtd Lote</label>
              <input
                type="number"
                min="1"
                className="w-full px-4 py-4 rounded-2xl border border-slate-200 bg-white font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                value={batchCount}
                onChange={e => setBatchCount(parseInt(e.target.value) || 1)}
              />
            </div>
            <button
              type="button"
              onClick={batchCount > 1 ? handleOpenBatchModal : addSingleSow}
              disabled={!singleSowId && batchCount === 1}
              className="w-full bg-[#0f172a] hover:bg-slate-800 text-white font-black px-6 py-4 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
            >
              <Plus size={20} /> {batchCount > 1 ? 'Abrir Lote' : 'Adicionar'}
            </button>
          </div>

          <div className="overflow-hidden border border-slate-100 rounded-[2rem]">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">
                  <th className="py-5 px-8">Brinco / ID</th>
                  <th className="py-5 px-8">Raça Porca</th>
                  <th className="py-5 px-8">Categoria</th>
                  <th className="py-5 px-8">Ordem Parto</th>
                  <th className="py-5 px-8">Raça Macho</th>
                  <th className="py-5 px-8 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                <AnimatePresence>
                  {sows.map((sow, idx) => {
                    const isRegistered = currentProducer?.sows.some(ps => ps.id === sow.id);
                    return (
                      <motion.tr
                        key={idx}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        className="group hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="py-4 px-8">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 font-black">
                              <PiggyBank size={18} />
                            </div>
                            <span className="font-black text-slate-800 text-lg">#{sow.id}</span>
                          </div>
                        </td>
                        <td className="py-4 px-8">
                          <select
                            className={`bg-transparent border-none text-sm font-bold text-slate-600 focus:ring-0 ${isRegistered ? 'cursor-default' : 'cursor-pointer'}`}
                            value={sow.breed}
                            disabled={isRegistered}
                            onChange={e => {
                              const updated = [...sows];
                              updated[idx].breed = e.target.value;
                              setSows(updated);
                            }}
                          >
                            {settings.sowBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                          </select>
                        </td>
                        <td className="py-4 px-8">
                          <select
                            className={`bg-transparent border-none text-[10px] font-black uppercase focus:ring-0 text-blue-600 ${isRegistered ? 'cursor-default' : 'cursor-pointer'}`}
                            value={sow.category}
                            disabled={isRegistered}
                            onChange={e => {
                              const newCat = e.target.value as 'Nulípara' | 'Multípara';
                              const updated = [...sows];
                              updated[idx].category = newCat;
                              if (newCat === 'Nulípara') {
                                updated[idx].parity = 1;
                              } else if ((updated[idx].parity || 0) <= 1) {
                                updated[idx].parity = 2;
                              }
                              setSows(updated);
                            }}
                          >
                            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td className="py-4 px-8">
                          <input
                            type="number"
                            min={sow.category === 'Nulípara' ? 1 : 2}
                            max={10}
                            readOnly={sow.category === 'Nulípara'}
                            className={`bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-600 focus:bg-white px-3 py-1.5 rounded-lg w-16 font-black text-slate-800 outline-none transition-all ${sow.category === 'Nulípara' ? 'opacity-50' : ''}`}
                            value={sow.parity || (sow.category === 'Nulípara' ? 1 : 2)}
                            onChange={e => {
                              const val = parseInt(e.target.value);
                              const updated = [...sows];
                              // Limitar entre 2 e 10 para multíparas
                              if (sow.category === 'Multípara') {
                                updated[idx].parity = Math.max(2, Math.min(10, val || 2));
                              } else {
                                updated[idx].parity = 1;
                              }
                              setSows(updated);
                            }}
                          />
                        </td>
                        <td className="py-4 px-8">
                          <select
                            className="bg-transparent border-none text-sm font-black text-slate-800 focus:ring-0 cursor-pointer"
                            value={sow.boarBreed}
                            onChange={e => {
                              const updated = [...sows];
                              updated[idx].boarBreed = e.target.value;
                              setSows(updated);
                            }}
                          >
                            {currentProducer?.boars && currentProducer.boars.length > 0 ? (
                              <>
                                <optgroup label="Reprodutores do Produtor">
                                  {currentProducer.boars.map(b => (
                                    <option key={b.id} value={b.breed}>#{b.id} - {b.breed}</option>
                                  ))}
                                </optgroup>
                                <optgroup label="Catálogo Geral">
                                  {settings.boarBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                                </optgroup>
                              </>
                            ) : (
                              settings.boarBreeds.map(b => <option key={b} value={b}>{b}</option>)
                            )}
                          </select>
                        </td>
                        <td className="py-4 px-8 text-right">
                          <button
                            onClick={() => removeSow(idx)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:bg-rose-50 hover:text-rose-600 transition-all"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
                {sows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center">
                      <div className="flex flex-col items-center gap-2 opacity-20">
                        <PiggyBank size={48} />
                        <p className="text-sm font-black uppercase tracking-widest">Nenhum animal adicionado</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </motion.section>

      {/* 3. Rastreabilidade do Sémen (Dinâmica por Raça) */}
      <AnimatePresence>
        {activeBoarBreeds.map((breed, bIdx) => {
          const data = semenTraceabilityMap[breed] || { companyName: '', boarId: '', batch: '', collectionDate: '', utilityDate: '' };
          return (
            <motion.section
              key={breed}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100 mb-6 last:mb-0 overflow-hidden relative"
            >
              <div className="absolute right-0 top-0 w-32 h-32 bg-blue-50/30 rounded-full -mr-16 -mt-16 blur-3xl pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                    <RefreshCcw size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800 italic uppercase tracking-tight">Rastreabilidade do Sémen</h3>
                    <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mt-1">Vinculado à Raça: <span className="bg-blue-50 px-2 py-0.5 rounded-md">{breed}</span></p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative z-10">
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Nome da Empresa</label>
                  <input
                    type="text"
                    className="w-full px-6 py-4 rounded-2xl border border-slate-200 font-bold text-slate-700 focus:ring-2 focus:ring-blue-600 outline-none transition-all bg-slate-50 shadow-sm"
                    placeholder="Ex: Topigs Norsvin"
                    value={data.companyName}
                    onChange={e => setSemenTraceabilityMap({
                      ...semenTraceabilityMap,
                      [breed]: { ...data, companyName: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">ID do Varrasco</label>
                  <input
                    type="text"
                    className="w-full px-6 py-4 rounded-2xl border border-slate-200 font-bold text-slate-700 focus:ring-2 focus:ring-blue-600 outline-none transition-all bg-slate-50 shadow-sm"
                    placeholder="Ex: V-202"
                    value={data.boarId}
                    onChange={e => setSemenTraceabilityMap({
                      ...semenTraceabilityMap,
                      [breed]: { ...data, boarId: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Lote</label>
                  <input
                    type="text"
                    className="w-full px-6 py-4 rounded-2xl border border-slate-200 font-bold text-slate-700 focus:ring-2 focus:ring-blue-600 outline-none transition-all bg-slate-50 shadow-sm"
                    placeholder="Ex: L-2024-001"
                    value={data.batch}
                    onChange={e => setSemenTraceabilityMap({
                      ...semenTraceabilityMap,
                      [breed]: { ...data, batch: e.target.value }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Data de Recolha</label>
                  <div className="relative">
                    <Calendar className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input
                      type="date"
                      className="w-full pl-14 pr-6 py-4 rounded-2xl border border-slate-200 font-bold text-slate-700 focus:ring-2 focus:ring-blue-600 outline-none transition-all bg-slate-50 shadow-sm"
                      value={data.collectionDate}
                      onChange={e => setSemenTraceabilityMap({
                        ...semenTraceabilityMap,
                        [breed]: { ...data, collectionDate: e.target.value }
                      })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400 font-black uppercase tracking-widest ml-1">Data de Utilidade</label>
                  <div className="relative">
                    <Calendar className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input
                      type="date"
                      className="w-full pl-14 pr-6 py-4 rounded-2xl border border-slate-200 font-bold text-slate-700 focus:ring-2 focus:ring-blue-600 outline-none transition-all bg-slate-50 shadow-sm"
                      value={data.utilityDate}
                      onChange={e => setSemenTraceabilityMap({
                        ...semenTraceabilityMap,
                        [breed]: { ...data, utilityDate: e.target.value }
                      })}
                    />
                  </div>
                </div>
              </div>
            </motion.section>
          );
        })}
      </AnimatePresence>

      {/* 4. Observações */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100"
      >
        <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-3 italic uppercase tracking-tight">
          <FileText className="text-blue-600" size={24} />
          Observações Adicionais
        </h3>
        <textarea
          className="w-full px-8 py-6 rounded-3xl border border-slate-200 focus:ring-2 focus:ring-blue-600 outline-none min-h-[140px] transition-all font-medium text-slate-600 bg-slate-50"
          placeholder="Insira notas importantes sobre este registro ou ciclo..."
          value={observations}
          onChange={e => setObservations(e.target.value)}
        />
      </motion.section>

      <div className="flex flex-col sm:flex-row gap-6">
        <button
          onClick={handleSave}
          className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white font-black py-5 px-8 rounded-3xl flex items-center justify-center gap-3 transition-all shadow-xl shadow-blue-500/20 uppercase tracking-widest text-sm"
        >
          <Save size={22} />
          {initialData ? 'Atualizar Planejamento' : 'Salvar Planejamento'}
        </button>
        <button
          onClick={onCancel}
          className="flex-1 bg-white border border-slate-200 text-slate-500 font-black py-5 px-8 rounded-3xl flex items-center justify-center gap-3 transition-all hover:bg-slate-50 uppercase tracking-widest text-sm"
        >
          <X size={22} />
          Cancelar
        </button>
      </div>

      <AnimatePresence>
        {showProducerSowsModal && currentProducer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[3rem] w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <header className="p-8 bg-[#0f172a] text-white flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center">
                    <Users className="text-blue-400" size={24} />
                  </div>
                  <div>
                    <h4 className="font-black text-xl tracking-tight italic uppercase">Base de Dados: {currentProducer.name}</h4>
                    <p className="text-[10px] text-white/40 font-black uppercase tracking-widest mt-1">Selecione as matrizes para este ciclo</p>
                  </div>
                </div>
                <button onClick={() => setShowProducerSowsModal(false)} className="text-white/40 hover:text-white transition-colors">
                  <X size={28} />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {currentProducer.sows.map(sow => {
                    const isSelected = sows.some(s => s.id === sow.id);
                    return (
                      <button
                        key={sow.id}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setSows(sows.filter(s => s.id !== sow.id));
                          } else {
                            setSows([...sows, { ...sow, boarBreed: batchBoarBreed }]);
                          }
                        }}
                        className={`p-6 rounded-[2rem] border-2 text-left transition-all flex items-center justify-between group ${isSelected
                          ? 'bg-blue-50 border-blue-600'
                          : 'bg-white border-slate-100 hover:border-blue-200'
                          }`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-400'
                            }`}>
                            <PiggyBank size={24} />
                          </div>
                          <div>
                            <p className="font-black text-lg text-slate-800 tracking-tight">#{sow.id}</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                              {sow.breed} • {sow.category}
                            </p>
                          </div>
                        </div>
                        {isSelected && <Check className="text-blue-600" size={24} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <footer className="p-8 bg-slate-50 border-t border-slate-100">
                <button
                  onClick={() => setShowProducerSowsModal(false)}
                  className="w-full bg-[#0f172a] text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all"
                >
                  Concluir Seleção ({sows.length} selecionadas)
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal para inserção de IDs do Lote */}
      <AnimatePresence>
        {showBatchModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-[3rem] w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <header className="p-8 border-b border-slate-100 flex items-center justify-between bg-[#0f172a] text-white">
                <div className="flex items-center gap-4">
                  <div className="bg-blue-600 p-3 rounded-2xl shadow-lg shadow-blue-500/20">
                    <Tag className="text-white" size={24} />
                  </div>
                  <div>
                    <h4 className="font-black text-xl tracking-tight">Identificação em Lote Progene</h4>
                    <p className="text-[10px] text-white/40 font-black uppercase tracking-widest mt-1">Configurando {batchCount} porcas simultaneamente</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBatchModal(false)}
                  className="p-2 hover:bg-white/10 rounded-xl transition-colors"
                >
                  <X size={28} />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto p-8 space-y-6">
                <div className="grid grid-cols-1 gap-4">
                  <div className="grid grid-cols-12 gap-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    <div className="col-span-1">#</div>
                    <div className="col-span-3">Brinco / ID</div>
                    <div className="col-span-3">Raça Porca</div>
                    <div className="col-span-2">Categoria</div>
                    <div className="col-span-3">Raça Macho</div>
                  </div>
                  {tempBatchData.map((data, index) => (
                    <div key={index} className="grid grid-cols-12 items-center gap-4 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                      <span className="col-span-1 text-xs font-black text-slate-300 ml-2">{index + 1}</span>
                      <div className="col-span-3">
                        <select
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 focus:ring-2 focus:ring-blue-600 outline-none appearance-none cursor-pointer"
                          value={data.id}
                          onChange={e => {
                            const newBatch = [...tempBatchData];
                            const selectedId = e.target.value;
                            newBatch[index].id = selectedId;

                            if (currentProducer) {
                              const existing = currentProducer.sows.find(s => s.id === selectedId);
                              if (existing) {
                                newBatch[index].breed = existing.breed;
                                newBatch[index].category = existing.category;
                              }
                            }
                            setTempBatchData(newBatch);
                          }}
                        >
                          <option value="">Selecione a Matriz...</option>
                          {currentProducer?.sows.map(s => (
                            <option key={s.id} value={s.id}>#{s.id} - {s.breed}</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3">
                        <select
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600"
                          value={data.breed}
                          onChange={e => {
                            const newData = [...tempBatchData];
                            newData[index].breed = e.target.value;
                            setTempBatchData(newData);
                          }}
                        >
                          {settings.sowBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </div>
                      <div className="col-span-2">
                        <select
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-[10px] font-black uppercase text-blue-600"
                          value={data.category}
                          onChange={e => {
                            const newData = [...tempBatchData];
                            newData[index].category = e.target.value as 'Nulípara' | 'Primípara' | 'Multípara';
                            setTempBatchData(newData);
                          }}
                        >
                          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                      <div className="col-span-3">
                        <select
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-800"
                          value={data.boarBreed}
                          onChange={e => {
                            const newData = [...tempBatchData];
                            newData[index].boarBreed = e.target.value;
                            setTempBatchData(newData);
                          }}
                        >
                          {settings.boarBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <footer className="p-8 border-t border-slate-100 bg-slate-50 flex gap-4">
                <button
                  onClick={() => setShowBatchModal(false)}
                  className="flex-1 py-4 px-6 rounded-2xl border border-slate-200 text-slate-500 font-black hover:bg-white transition-all uppercase tracking-widest text-xs"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmBatchAddition}
                  disabled={tempBatchData.some(item => !item.id.trim())}
                  className="flex-[2] py-4 px-6 rounded-2xl bg-blue-600 text-white font-black hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 uppercase tracking-widest text-xs"
                >
                  <Check size={20} />
                  Confirmar Registro
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

export default CycleForm;
