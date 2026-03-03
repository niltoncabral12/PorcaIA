import React, { useState, useMemo, useEffect } from 'react';
import { AppState, Producer, SowData, ReproductiveCycle, BoarData } from '../types';
import { getCyclesByProducer } from '../services/storage';
const CycleForm = React.lazy(() => import('./CycleForm'));
import {
  Users,
  Plus,
  UserPlus,
  Trash2,
  Edit3,
  PiggyBank,
  User,
  Phone,
  MapPin,
  X,
  Search,
  ArrowRight,
  Mail,
  FileText,
  Calendar,
  CalendarDays,
  LayoutDashboard,
  RefreshCcw,
  Check,
  Activity,
  Award,
  TrendingUp,
  Clock,
  AlertCircle,
  Baby,
  Thermometer
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { differenceInDays, addDays, parseISO, isAfter, isBefore } from 'date-fns';
import { formatDate } from '../utils/dateHelpers';
import { generateSowReport } from '../services/pdfService';
import { ILHAS_CABO_VERDE, CABO_VERDE_GEOGRAPHY } from '../utils/geoData';

const getMetricColor = (val: number, good: number, warn: number) => {
  if (val === 0) return 'text-slate-400';
  if (val >= good) return 'text-emerald-400';
  if (val >= warn) return 'text-amber-400';
  return 'text-rose-400';
};

const getInverseMetricColor = (val: number, good: number, warn: number) => {
  if (val === 0) return 'text-slate-400';
  if (val <= good) return 'text-emerald-400';
  if (val <= warn) return 'text-amber-400';
  return 'text-rose-400';
};

const getSowStatusInfo = (sow: SowData, cycles: ReproductiveCycle[], settings: any) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sowActiveCycles = cycles
    .filter(c => c.sows.some(s => s.id === sow.id))
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
  const activeCycle = sowActiveCycles[0];

  if (activeCycle) {
    const startDate = new Date(activeCycle.startDate);
    startDate.setHours(0, 0, 0, 0);
    const insDate = new Date(activeCycle.inseminationDate);
    insDate.setHours(0, 0, 0, 0);
    const dueDate = new Date(activeCycle.dueDate);
    dueDate.setHours(0, 0, 0, 0);

    const daysToParto = differenceInDays(dueDate, today);
    const daysToInsemination = differenceInDays(insDate, today);
    const daysSinceStart = differenceInDays(today, startDate);

    if (daysToParto < 0) {
      const latestSowData = activeCycle.sows.find(s => s.id === sow.id);
      if (latestSowData?.farrowing?.weaningDate) {
        return { label: 'Desmamada', dotColor: 'bg-amber-500', textColor: 'text-amber-600', dateLabel: 'Ciclo concluído' };
      }
      if (latestSowData?.farrowing?.outcome === 'Nascimento') {
        return { label: 'Lactante', dotColor: 'bg-blue-500', textColor: 'text-blue-600', dateLabel: 'Amamentando' };
      }
      return { label: 'Ciclo Concluído', dotColor: 'bg-slate-400', textColor: 'text-slate-500', dateLabel: 'Concluído' };
    }

    if (daysToParto <= 3 && daysToParto >= 0) {
      return {
        label: daysToParto === 0 ? 'Dia do Parto!' : 'Parto Próximo',
        dotColor: 'bg-rose-500 animate-bounce',
        textColor: 'text-rose-600',
        dateLabel: daysToParto === 0 ? 'HOJE' : `Em ${daysToParto} dias (${formatDate(dueDate)})`
      };
    }

    if (daysToInsemination < 0) {
      return {
        label: 'Em Gestação',
        dotColor: 'bg-emerald-500',
        textColor: 'text-emerald-600',
        dateLabel: `Em gestação • Parto em ${daysToParto} dias`
      };
    }

    if (daysToInsemination === 0) {
      return {
        label: 'Dia da Inseminação!',
        dotColor: 'bg-amber-500 animate-bounce',
        textColor: 'text-amber-700',
        dateLabel: 'HOJE'
      };
    }

    if (daysToInsemination <= 5 && daysToInsemination > 0) {
      return {
        label: 'Preparo p/ Inseminação',
        dotColor: 'bg-amber-500',
        textColor: 'text-amber-600',
        dateLabel: `IA em ${daysToInsemination} dias (${formatDate(insDate)})`
      };
    }

    if (daysSinceStart >= 0 && daysToInsemination > 5) {
      const daysOfHormone = Math.min(18, daysSinceStart + 1);
      return {
        label: `Hormônio (Dia ${daysOfHormone})`,
        dotColor: 'bg-indigo-600',
        textColor: 'text-indigo-700',
        dateLabel: `IA em ${daysToInsemination} dias`
      };
    }

    return {
      label: 'Aguardando Início',
      dotColor: 'bg-emerald-500',
      textColor: 'text-emerald-600',
      dateLabel: `Início em ${Math.abs(daysSinceStart)} dias`
    };
  }

  if (sow.status === 'Lactante') {
    return { label: 'Lactante', dotColor: 'bg-blue-500', textColor: 'text-blue-600', dateLabel: 'Amamentando' };
  }

  let baseDate: Date | null = null;
  let type: 'desmame' | 'estral' = 'estral';

  if (sow.lastWeaningDate) {
    baseDate = parseISO(sow.lastWeaningDate);
    type = 'desmame';
  } else if (sow.lastHeatDate) {
    baseDate = parseISO(sow.lastHeatDate);
  } else if (sow.farrowing?.actualDate) {
    baseDate = parseISO(sow.farrowing.actualDate);
  }

  if (!baseDate) return { label: 'Vazia', dotColor: 'bg-slate-300', textColor: 'text-slate-400', dateLabel: 'Inicie um Ciclo' };

  const nextHeat = type === 'desmame'
    ? addDays(baseDate, (settings.heatIntervalMin + settings.heatIntervalMax) / 2)
    : addDays(baseDate, settings.estrousCycleDays);

  const diff = differenceInDays(nextHeat, today);
  const isLate = diff < 0;

  return {
    label: isLate ? 'Cio Atrasado' : 'Previsão de Cio',
    dotColor: isLate ? 'bg-rose-500 animate-bounce' : diff <= 2 ? 'bg-amber-500' : 'bg-blue-500',
    textColor: isLate ? 'text-rose-600' : diff <= 2 ? 'text-amber-600' : 'text-blue-600',
    dateLabel: isLate ? `${Math.abs(diff)} dias de atraso` : diff === 0 ? 'HOJE' : `Em ${diff} dias (${formatDate(nextHeat)})`
  };
};

interface ProducerModuleProps {
  state: AppState;
  onUpdateState: (newState: Partial<AppState>) => void;
  setActiveTab: (tab: 'dashboard' | 'history' | 'schedule' | 'settings' | 'piglets' | 'indicators' | 'producers') => void;
  initialIsAdding?: boolean;
  onAddHandled?: () => void;
  onSaveCycle: (cycle: ReproductiveCycle) => void;
  editingCycle: ReproductiveCycle | null;
  setEditingCycle: (cycle: ReproductiveCycle | null) => void;
  technicianName?: string;
}

const ProducerModule: React.FC<ProducerModuleProps> = React.memo(({
  state,
  onUpdateState,
  setActiveTab,
  initialIsAdding,
  onAddHandled,
  onSaveCycle,
  editingCycle,
  setEditingCycle,
  technicianName
}) => {
  const [isAddingProducer, setIsAddingProducer] = useState(false);
  const [showChoiceModal, setShowChoiceModal] = useState(false);
  const [selectedProducerId, setSelectedProducerId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPhase, setFilterPhase] = useState<'Todos' | 'Inscrição' | 'Ativo'>('Todos');

  const [isAddingCycle, setIsAddingCycle] = useState(false);
  const [preSelectedSows, setPreSelectedSows] = useState<SowData[]>([]);
  const [selectedSowIds, setSelectedSowIds] = useState<string[]>([]);
  const [selectedSowForDetails, setSelectedSowForDetails] = useState<SowData | null>(null);
  const [editingProducer, setEditingProducer] = useState<Producer | null>(null);
  const [editingSow, setEditingSow] = useState<SowData | null>(null);
  const [editingBoar, setEditingBoar] = useState<any | null>(null);

  useEffect(() => {
    if (initialIsAdding) {
      setShowChoiceModal(true);
      onAddHandled?.();
    }
  }, [initialIsAdding, onAddHandled]);

  useEffect(() => {
    if (editingCycle) {
      setSelectedProducerId(editingCycle.producerId);
      setIsAddingCycle(true);
    }
  }, [editingCycle]);

  const filteredProducers = useMemo(() =>
    state.producers.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.farmName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.location.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPhase = filterPhase === 'Todos' || p.registrationPhase === filterPhase;
      return matchesSearch && matchesPhase;
    }),
    [state.producers, searchTerm, filterPhase]
  );

  const selectedProducer = useMemo(() =>
    state.producers.find(p => p.id === selectedProducerId),
    [state.producers, selectedProducerId]
  );

  const [newProducer, setNewProducer] = useState<Partial<Producer>>({
    name: '',
    farmName: '',
    contact: '',
    email: '',
    location: '',
    island: '',
    municipality: '',
    coordinates: '',
    productionSystem: 'Intensivo',
    installedCapacity: 0,
    technicalNotes: ''
  });

  const [newSow, setNewSow] = useState<Partial<SowData>>({
    id: '',
    breed: state.settings.sowBreeds[0] || '',
    category: 'Nulípara',
    boarBreed: state.settings.boarBreeds[0] || '',
    parity: 1
  });

  const [newBoar, setNewBoar] = useState<Partial<BoarData>>({
    id: '',
    breed: state.settings.boarBreeds[0] || '',
    companyName: '',
    batch: '',
    collectionDate: '',
    utilityDate: ''
  });

  const [producerTab, setProducerTab] = useState<'dashboard' | 'matrizes' | 'reprodutores'>('dashboard');

  const handleAddProducer = () => {
    if (!newProducer.name?.trim()) return;

    if (editingProducer) {
      // Editar produtor existente
      const updatedProducers = state.producers.map(p =>
        p.id === editingProducer.id ? { ...p, ...newProducer } : p
      );
      onUpdateState({ producers: updatedProducers });
      setEditingProducer(null);
    } else {
      // Criar novo produtor
      const producer: Producer = {
        id: `PROD-${Date.now().toString().slice(-6)}`,
        name: newProducer.name,
        farmName: newProducer.farmName,
        contact: newProducer.contact || '',
        email: newProducer.email,
        location: newProducer.location || '',
        island: newProducer.island,
        municipality: newProducer.municipality,
        coordinates: newProducer.coordinates,
        productionSystem: (newProducer.productionSystem as 'Intensivo' | 'Semi-intensivo' | 'Extensivo') || 'Intensivo',
        installedCapacity: newProducer.installedCapacity,
        technicalNotes: newProducer.technicalNotes,
        registrationPhase: 'Inscrição',
        technicianName: technicianName || 'Técnico Externo',
        sows: [],
        boars: []
      };
      onUpdateState({
        producers: [...state.producers, producer],
        activeProducerId: state.activeProducerId || producer.id
      });
    }

    setIsAddingProducer(false);
    setNewProducer({
      name: '',
      farmName: '',
      contact: '',
      email: '',
      location: '',
      island: '',
      municipality: '',
      coordinates: '',
      productionSystem: 'Intensivo',
      installedCapacity: 0,
      technicalNotes: ''
    });
  };

  const handleEditProducer = (producer: Producer) => {
    setEditingProducer(producer);
    setNewProducer({
      name: producer.name,
      farmName: producer.farmName || '',
      contact: producer.contact,
      email: producer.email || '',
      location: producer.location,
      coordinates: producer.coordinates || '',
      productionSystem: producer.productionSystem,
      installedCapacity: producer.installedCapacity,
      technicalNotes: producer.technicalNotes || '',
      island: producer.island || '',
      municipality: producer.municipality || ''
    });
    setIsAddingProducer(true);
  };

  const handleDeleteProducer = (id: string) => {
    if (window.confirm('Tem certeza que deseja excluir permanentemente este produtor e todos os seus dados? Esta ação não pode ser desfeita.')) {
      onUpdateState({
        producers: state.producers.filter(p => p.id !== id),
        cycles: state.cycles.filter(c => c.producerId !== id),
        activeProducerId: state.activeProducerId === id ? null : state.activeProducerId
      });
      if (selectedProducerId === id) setSelectedProducerId(null);
    }
  };

  const handleDeleteCycle = (id: string) => {
    if (window.confirm('Excluir permanentemente este ciclo de produção?')) {
      onUpdateState({
        cycles: state.cycles.filter(c => c.id !== id)
      });
    }
  };

  const handleAddSowToProducer = (producerId: string, startCycle: boolean = false) => {
    if (!newSow.id?.trim()) return;

    const producers = state.producers.map(p => {
      if (p.id === producerId) {
        if (editingSow) {
          // Editar matriz existente
          return {
            ...p,
            sows: p.sows.map(s => s.id === editingSow.id ? { ...s, ...newSow, id: newSow.id as string } : s)
          };
        } else {
          // Adicionar nova matriz
          if (p.sows.some(s => s.id === newSow.id)) {
            alert('Esta porca já está cadastrada para este produtor.');
            return p;
          }
          const addedSow = { ...newSow, earTag: newSow.id, producerId } as SowData;
          return {
            ...p,
            sows: [...p.sows, addedSow]
          };
        }
      }
      return p;
    });

    onUpdateState({ producers });
    setEditingSow(null);
    setNewSow({
      id: '',
      earTag: '',
      breed: state.settings.sowBreeds[0] || '',
      category: 'Nulípara',
      boarBreed: state.settings.boarBreeds[0] || '',
      parity: 1
    });

    if (startCycle && !editingSow) {
      const addedSow = (newSow as SowData);
      setPreSelectedSows([addedSow]);
      setIsAddingCycle(true);
    }
  };

  const handleEditSow = (sow: SowData) => {
    setEditingSow(sow);
    setNewSow({
      id: sow.id,
      breed: sow.breed,
      category: sow.category,
      boarBreed: sow.boarBreed || state.settings.boarBreeds[0],
      parity: sow.parity || 1
    });
    // Rolar para o formulário de cadastro de matrizes
    const anchor = document.getElementById('sow-form-anchor');
    if (anchor) anchor.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRemoveSowFromProducer = (producerId: string, sowId: string) => {
    if (window.confirm('Remover esta porca do cadastro do produtor?')) {
      const producers = state.producers.map(p => {
        if (p.id === producerId) {
          return {
            ...p,
            sows: p.sows.filter(s => s.id !== sowId)
          };
        }
        return p;
      });
      onUpdateState({ producers });
    }
  };

  const handleAddBoarToProducer = (producerId: string) => {
    if (!newBoar.id?.trim()) return;

    const producers = state.producers.map(p => {
      if (p.id === producerId) {
        const currentBoars = p.boars || [];
        if (editingBoar) {
          // Editar reprodutor existente
          return {
            ...p,
            boars: currentBoars.map(b => b.id === editingBoar.id ? { ...b, ...newBoar } : b)
          };
        } else {
          // Adicionar novo reprodutor
          if (currentBoars.some(b => b.id === newBoar.id)) {
            alert('Este reprodutor já está cadastrada para este produtor.');
            return p;
          }
          return {
            ...p,
            boars: [...currentBoars, { ...newBoar, producerId }]
          };
        }
      }
      return p;
    });

    onUpdateState({ producers });
    setEditingBoar(null);
    setNewBoar({
      id: '',
      breed: state.settings.boarBreeds[0] || '',
      companyName: '',
      batch: '',
      collectionDate: '',
      utilityDate: ''
    });
  };

  const handleEditBoar = (boar: any) => {
    setEditingBoar(boar);
    setNewBoar({
      id: boar.id,
      breed: boar.breed,
      companyName: boar.companyName || '',
      batch: boar.batch || '',
      collectionDate: boar.collectionDate || '',
      utilityDate: boar.utilityDate || ''
    });
    // Rolar para o formulário de cadastro de reprodutores
    const anchor = document.getElementById('boar-form-anchor');
    if (anchor) anchor.scrollIntoView({ behavior: 'smooth' });
  };

  const handleRemoveBoarFromProducer = (producerId: string, boarId: string) => {
    if (window.confirm('Remover este reprodutor do cadastro do produtor?')) {
      const producers = state.producers.map(p => {
        if (p.id === producerId) {
          return {
            ...p,
            boars: (p.boars || []).filter(b => b.id !== boarId)
          };
        }
        return p;
      });

      onUpdateState({ producers });
    }
  };

  const producerCycles = React.useMemo(() => {
    if (!selectedProducerId) return [];
    if (selectedProducerId === state.activeProducerId) return state.cycles;
    return getCyclesByProducer(selectedProducerId);
  }, [selectedProducerId, state.activeProducerId, state.cycles]);

  const calculateProducerStats = (producer: Producer, cycles: ReproductiveCycle[]) => {
    const totalSows = producer.sows.length;
    const totalBoars = producer.boars?.length || 0;

    let totalPiglets = 0;
    let totalBornAlive = 0;
    let totalWeaned = 0;
    let totalDeaths = 0;
    let totalBirths = 0;

    cycles.forEach(c => {
      c.sows.forEach(s => {
        if (s.farrowing) {
          totalBirths++;
          const bornAlive = s.farrowing.bornAlive || 0;
          totalBornAlive += bornAlive;
          totalPiglets += bornAlive;
          if (s.farrowing.weanedCount) {
            totalWeaned += s.farrowing.weanedCount;
          }
          // Assuming mortality is bornAlive - weanedCount if weaned
          if (s.farrowing.weanedCount !== undefined) {
            totalDeaths += (bornAlive - s.farrowing.weanedCount);
          }
        }
      });
    });

    const birthRate = totalBirths > 0 ? (totalBirths / (totalSows || 1)) * 100 : 0;
    const mortalityRate = totalBornAlive > 0 ? (totalDeaths / totalBornAlive) * 100 : 0;

    return {
      totalSows,
      totalBoars,
      totalPiglets,
      totalBornAlive,
      totalWeaned,
      birthRate,
      mortalityRate
    };
  };

  const handleConfirmRegistration = (producerId: string) => {
    if (window.confirm('Confirmar conclusão da inscrição e pagamento? Isso permitirá o cadastro de animais para este produtor.')) {
      const producers = state.producers.map(p => {
        if (p.id === producerId) {
          return {
            ...p,
            registrationPhase: 'Ativo' as const
          };
        }
        return p;
      });
      onUpdateState({ producers });
      setProducerTab('matrizes');
    }
  };

  const handleSelectProducer = (id: string) => {
    onUpdateState({ activeProducerId: id });
    setActiveTab('dashboard');
  };

  const stats = selectedProducer ? calculateProducerStats(selectedProducer, producerCycles) : {
    totalSows: 0,
    totalBoars: 0,
    totalPiglets: 0,
    totalBornAlive: 0,
    totalWeaned: 0,
    birthRate: 0,
    mortalityRate: 0
  };

  const getSowSummary = (sow: SowData): SowData => {
    // Busca dados históricos e recentes da matriz em todos os ciclos
    const sowCycles = state.cycles.filter(c => c.sows.some(s => s.id === sow.id));

    // Encontrar o ciclo mais recente (ativo ou completado)
    const sortedCycles = [...sowCycles].sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
    const latestCycle = sortedCycles[0];
    const latestSowDataFromCycle = latestCycle?.sows.find(s => s.id === sow.id);

    const allFarrowings = sortedCycles
      .map(c => c.sows.find(s => s.id === sow.id)?.farrowing)
      .filter((f): f is any => !!f);

    // Determinar Status Bio
    let determinedStatus: SowData['status'] = 'Vazia';
    if (latestCycle) {
      if (latestCycle.status === 'active') {
        const insDate = latestCycle.inseminationDate ? new Date(latestCycle.inseminationDate) : null;
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (insDate && today >= insDate) {
          determinedStatus = 'Gestante';
        } else {
          determinedStatus = 'Vazia';
        }
      }
      if (latestSowDataFromCycle?.farrowing?.outcome === 'Nascimento') {
        determinedStatus = 'Lactante';
        if (latestSowDataFromCycle.farrowing.weaningDate) {
          determinedStatus = 'Desmamada';
        }
      }
    }

    return {
      ...sow,
      status: determinedStatus,
      farrowing: latestSowDataFromCycle?.farrowing, // Último farrowing
      history: allFarrowings,
      lastWeaningDate: latestSowDataFromCycle?.farrowing?.weaningDate
    };
  };

  return (
    <div className="space-y-8 animate-fade-in relative z-10" >
      {!selectedProducer ? (
        <div className="space-y-10">
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 glass-card p-8 rounded-[2rem]">
            <div>
              <h2 className="text-4xl font-black tracking-tight italic uppercase text-gradient-primary">Selecione o Produtor</h2>
              <p className="text-slate-500 font-medium mt-2">Escolha uma pasta digital para acessar o dashboard exclusivo.</p>
            </div>
            <button
              onClick={() => setShowChoiceModal(true)}
              className="bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white px-8 py-4 rounded-2xl flex items-center gap-2 transition-all shadow-lg shadow-blue-500/30 hover:shadow-cyan-500/40 font-black uppercase tracking-widest text-xs hover:scale-105 active:scale-95"
            >
              <Plus size={20} /> Novo Produtor
            </button>
          </header>

          <div className="relative max-w-2xl">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={24} />
            <input
              type="text"
              placeholder="Pesquisar por nome, granja ou ID..."
              className="w-full pl-16 pr-6 py-6 bg-white border border-slate-100 rounded-[2rem] font-bold text-xl text-slate-700 outline-none focus:ring-4 focus:ring-blue-600/10 shadow-sm transition-all"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
            {(['Todos', 'Inscrição', 'Ativo'] as const).map(phase => (
              <button
                key={phase}
                onClick={() => setFilterPhase(phase)}
                className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${filterPhase === phase
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                  : 'bg-white text-slate-400 border border-slate-100 hover:bg-slate-50'
                  }`}
              >
                {phase}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 content-visibility-auto optimize-gpu">
            {filteredProducers.map(producer => (
              <motion.button
                key={producer.id}
                whileHover={{ y: -5, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setSelectedProducerId(producer.id)}
                className="glass-card p-8 rounded-[2.5rem] border border-white/60 text-left transition-all hover-glow group relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-6 opacity-[0.03] group-hover:opacity-10 transition-opacity">
                  <Users size={80} />
                </div>

                <div className="flex flex-col h-full justify-between gap-8">
                  <div className="space-y-4">
                    <div className="w-14 h-14 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-2xl flex items-center justify-center text-blue-600 group-hover:bg-gradient-to-br group-hover:from-blue-600 group-hover:to-cyan-500 group-hover:text-white transition-all shadow-sm">
                      <FileText size={28} />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-slate-800 tracking-tight group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-blue-600 group-hover:to-cyan-500 transition-all">{producer.name}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                          {producer.farmName || 'Granja não informada'}
                        </p>
                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-tighter shadow-sm ${producer.registrationPhase === 'Ativo' ? 'bg-gradient-to-r from-emerald-100 to-teal-100 text-teal-700 border border-emerald-200/50' : 'bg-gradient-to-r from-amber-100 to-orange-100 text-orange-700 border border-amber-200/50'
                          }`}>
                          {producer.registrationPhase}
                        </span>
                      </div>
                      {producer.technicianName && (
                        <p className="text-[9px] font-black text-blue-500/60 uppercase tracking-widest mt-1">
                          Cadastrado por: {producer.technicianName}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-6 border-t border-slate-200/50">
                    <div className="flex gap-4">
                      <div className="text-center">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Matrizes</p>
                        <p className="font-black text-slate-700 text-lg">{producer.sows.length}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Local</p>
                        <p className="font-black text-slate-700 text-lg truncate max-w-[100px]">{producer.island || '---'}</p>
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all shadow-sm group-hover:shadow-md">
                      <ArrowRight size={20} />
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}

            <motion.button
              whileHover={{ y: -5, scale: 1.02 }}
              onClick={() => setIsAddingProducer(true)}
              className="p-8 rounded-[2.5rem] border-2 border-dashed border-blue-200/50 flex flex-col items-center justify-center gap-4 text-slate-400 hover:border-blue-400 hover:text-blue-500 transition-all bg-white/40 backdrop-blur-sm"
            >
              <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center shadow-md text-blue-400 hover:text-blue-600 transition-colors animate-pulse-soft">
                <Plus size={32} />
              </div>
              <p className="font-black uppercase tracking-widest text-xs">Novo Produtor</p>
            </motion.button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          <button
            onClick={() => setSelectedProducerId(null)}
            className="flex items-center gap-2 text-slate-400 hover:text-slate-800 font-black uppercase tracking-widest text-[10px] transition-colors"
          >
            <ArrowRight size={14} className="rotate-180" /> Voltar para Lista
          </button>

          <div className="grid grid-cols-1 gap-8">
            <motion.div
              key={selectedProducer.id}
              initial={{ opacity: 0, scale: 0.98, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="space-y-8"
            >
              {/* Producer Info Card */}
              <div className="glass-panel p-10 rounded-[3rem] shadow-xl border border-white/60">
                <div className="flex flex-col md:flex-row justify-between items-start gap-6 mb-10">
                  <div className="flex items-center gap-6">
                    <div className="w-20 h-20 bg-blue-50 rounded-[2rem] flex items-center justify-center text-blue-600">
                      <User size={40} />
                    </div>
                    <div>
                      <div className="flex items-center gap-3">
                        <h3 className="text-3xl font-black text-slate-800 tracking-tight">{selectedProducer.name}</h3>
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${selectedProducer.registrationPhase === 'Ativo' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                          {selectedProducer.registrationPhase}
                        </span>
                        {selectedProducer.registrationPhase === 'Ativo' && (
                          <button
                            onClick={() => handleSelectProducer(selectedProducer.id)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all shadow-lg shadow-blue-500/20"
                          >
                            Abrir Dashboard <LayoutDashboard size={14} />
                          </button>
                        )}
                      </div>
                      {selectedProducer.farmName && (
                        <p className="text-sm font-bold text-blue-600 uppercase tracking-widest mt-1">{selectedProducer.farmName}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
                          <Phone size={14} /> {selectedProducer.contact}
                        </span>
                        {selectedProducer.email && (
                          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
                            <Mail size={14} /> {selectedProducer.email}
                          </span>
                        )}
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
                          <MapPin size={14} /> {selectedProducer.location}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => handleEditProducer(selectedProducer)}
                      className="p-4 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-2xl transition-all border border-slate-100"
                    >
                      <Edit3 size={20} />
                    </button>
                    <button
                      onClick={() => handleDeleteProducer(selectedProducer.id)}
                      className="p-4 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all border border-slate-100"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>

                {selectedProducer.registrationPhase === 'Inscrição' ? (
                  <div className="mt-10 p-10 bg-amber-50 rounded-[2.5rem] border border-amber-100 flex flex-col items-center text-center space-y-6">
                    <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center text-amber-600">
                      <FileText size={40} />
                    </div>
                    <div className="max-w-md">
                      <h4 className="text-xl font-black text-slate-800 mb-2">Inscrição Pendente</h4>
                      <p className="text-sm text-slate-500 font-medium leading-relaxed">
                        Este produtor está na fase inicial de inscrição. Confirme o pagamento e a conclusão do registro para liberar o cadastro de matrizes e reprodutores.
                      </p>
                    </div>
                    <button
                      onClick={() => handleConfirmRegistration(selectedProducer.id)}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-10 py-5 rounded-[2rem] font-black uppercase tracking-widest text-xs transition-all shadow-xl shadow-blue-500/20 flex items-center gap-3"
                    >
                      <Check size={20} /> Concluir Inscrição e Confirmar Pagamento
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-4 border-b border-slate-100 mb-8">
                      <button
                        onClick={() => setProducerTab('dashboard')}
                        className={`pb-4 px-2 text-sm font-black uppercase tracking-widest transition-all border-b-2 ${producerTab === 'dashboard' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                          }`}
                      >
                        Dashboard
                      </button>
                      <button
                        onClick={() => setProducerTab('matrizes')}
                        className={`pb-4 px-2 text-sm font-black uppercase tracking-widest transition-all border-b-2 ${producerTab === 'matrizes' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                          }`}
                      >
                        Matrizes ({selectedProducer.sows.length})
                      </button>
                      <button
                        onClick={() => setProducerTab('reprodutores')}
                        className={`pb-4 px-2 text-sm font-black uppercase tracking-widest transition-all border-b-2 ${producerTab === 'reprodutores' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400 hover:text-slate-600'
                          }`}
                      >
                        Reprodutores ({selectedProducer.boars?.length || 0})
                      </button>
                    </div>

                    {producerTab === 'dashboard' ? (
                      <div className="space-y-10">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-black uppercase tracking-widest text-slate-400">Ações Rápidas</h4>
                        </div>
                        {/* 📊 DASHBOARD INDIVIDUAL STATS */}
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                          <div className="p-6 glass-card rounded-3xl relative overflow-hidden group">
                            <div className="absolute -right-4 -top-4 w-16 h-16 bg-blue-500/10 rounded-full blur-xl group-hover:bg-blue-500/20 transition-all" />
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 relative z-10">Matrizes</p>
                            <p className="text-3xl font-black text-slate-800 relative z-10">{stats.totalSows}</p>
                          </div>
                          <div className="p-6 glass-card rounded-3xl relative overflow-hidden group">
                            <div className="absolute -right-4 -top-4 w-16 h-16 bg-violet-500/10 rounded-full blur-xl group-hover:bg-violet-500/20 transition-all" />
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 relative z-10">Reprodutores</p>
                            <p className="text-3xl font-black text-slate-800 relative z-10">{stats.totalBoars}</p>
                          </div>
                          <div className="p-6 glass-card border-blue-200/50 bg-blue-50/30 rounded-3xl relative overflow-hidden group">
                            <div className="absolute -right-4 -top-4 w-16 h-16 bg-blue-400/20 rounded-full blur-xl group-hover:bg-blue-400/30 transition-all" />
                            <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-2 relative z-10">Leitões</p>
                            <p className="text-3xl font-black text-gradient-primary relative z-10">{stats.totalPiglets}</p>
                          </div>
                          <div className="p-6 glass-card border-emerald-200/50 bg-emerald-50/30 rounded-3xl relative overflow-hidden group">
                            <div className="absolute -right-4 -top-4 w-16 h-16 bg-emerald-400/20 rounded-full blur-xl group-hover:bg-emerald-400/30 transition-all" />
                            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-2 relative z-10">Natalidade</p>
                            <p className="text-3xl font-black text-emerald-700 relative z-10">{stats.birthRate.toFixed(1)}%</p>
                          </div>
                          <div className="p-6 glass-card border-rose-200/50 bg-rose-50/30 rounded-3xl relative overflow-hidden group">
                            <div className="absolute -right-4 -top-4 w-16 h-16 bg-rose-400/20 rounded-full blur-xl group-hover:bg-rose-400/30 transition-all" />
                            <p className="text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2 relative z-10">Mortalidade</p>
                            <p className="text-3xl font-black text-rose-700 relative z-10">{stats.mortalityRate.toFixed(1)}%</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-50">
                          <div className="p-6 bg-slate-50 rounded-3xl">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Sistema</p>
                            <p className="text-xl font-black text-slate-800">{selectedProducer.productionSystem}</p>
                          </div>
                          <div className="p-6 bg-slate-50 rounded-3xl">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Capacidade</p>
                            <p className="text-xl font-black text-slate-800">{selectedProducer.installedCapacity || 0} Matrizes</p>
                          </div>
                          <div className="p-6 bg-slate-50 rounded-3xl">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Ilha / Município</p>
                            <p className="text-xl font-black text-slate-800">{selectedProducer.island || '---'} / {selectedProducer.municipality || '---'}</p>
                          </div>
                          <div className="p-6 bg-slate-50 rounded-3xl">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ID Produtor</p>
                            <p className="text-xl font-black text-blue-600">{selectedProducer.id}</p>
                          </div>
                        </div>

                        {selectedProducer.technicalNotes && (
                          <div className="p-6 bg-blue-50/50 rounded-3xl border border-blue-100">
                            <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-2">Observações Técnicas</p>
                            <p className="text-sm text-slate-600 font-medium leading-relaxed">{selectedProducer.technicalNotes}</p>
                          </div>
                        )}

                        {/* 📋 HISTÓRICO REPRODUTIVO */}
                        <div className="pt-8 border-t border-slate-50">
                          <h4 className="text-xl font-black text-slate-800 uppercase tracking-tight italic mb-6">Histórico Reprodutivo</h4>
                          {producerCycles.length > 0 ? (
                            <div className="space-y-4 content-visibility-auto optimize-gpu">
                              {producerCycles.map(cycle => (
                                <div key={cycle.id} className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 flex items-center justify-between">
                                  <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-blue-600 shadow-sm">
                                      <Calendar size={24} />
                                    </div>
                                    <div>
                                      <p className="font-black text-slate-800">Ciclo iniciado em {new Date(cycle.startDate).toLocaleDateString()}</p>
                                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        {cycle.sows.length} Matrizes • {cycle.inseminationType}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest ${cycle.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                                      {cycle.status}
                                    </span>
                                    <button
                                      onClick={() => {
                                        setEditingCycle(cycle);
                                        setIsAddingCycle(true);
                                      }}
                                      className="p-2 text-slate-300 hover:text-blue-600 transition-colors"
                                      title="Editar Ciclo"
                                    >
                                      <Edit3 size={18} />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCycle(cycle.id)}
                                      className="p-2 text-slate-300 hover:text-rose-600 transition-colors"
                                      title="Excluir Ciclo"
                                    >
                                      <Trash2 size={18} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="p-12 text-center bg-slate-50 rounded-[2rem] border border-dashed border-slate-200">
                              <p className="text-slate-400 font-bold">Nenhum histórico reprodutivo registrado.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : producerTab === 'matrizes' ? (
                      <div className="space-y-8">
                        {/* Sow Management */}
                        <div className="glass-card rounded-[2.5rem] overflow-hidden shadow-lg shadow-slate-200/20 border border-white/60 relative" id="sow-form-anchor">
                          <header className="p-8 border-b border-slate-200/50 flex flex-col md:flex-row md:items-center justify-between bg-white/40 backdrop-blur-md gap-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/30">
                                <PiggyBank size={24} />
                              </div>
                              <div>
                                <h3 className="text-2xl font-black uppercase tracking-tight italic text-slate-800">Matrizes Oficiais</h3>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Gerencie e selecione animais para novos ciclos</p>
                              </div>
                            </div>

                            <AnimatePresence>
                              {selectedSowIds.length > 0 && (
                                <motion.button
                                  initial={{ opacity: 0, scale: 0.9, x: 20 }}
                                  animate={{ opacity: 1, scale: 1, x: 0 }}
                                  exit={{ opacity: 0, scale: 0.9, x: 20 }}
                                  onClick={() => {
                                    const batchSows = selectedProducer.sows.filter(s => selectedSowIds.includes(s.id));
                                    setPreSelectedSows(batchSows);
                                    setIsAddingCycle(true);
                                    setSelectedSowIds([]); // Limpa a seleção após iniciar
                                  }}
                                  className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center gap-3 transition-all shadow-xl shadow-blue-500/30 ring-4 ring-blue-500/10"
                                >
                                  <RefreshCcw size={18} className="animate-spin-slow" /> Iniciar Ciclo em Lote ({selectedSowIds.length})
                                </motion.button>
                              )}
                            </AnimatePresence>
                          </header>

                          <div className="p-8 bg-slate-50/50 backdrop-blur-sm border-b border-slate-200/50">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">BRINCO (ID)</label>
                                <input
                                  type="text"
                                  className="w-full px-5 py-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                                  placeholder="Ex: P-101"
                                  value={newSow.id}
                                  onChange={e => setNewSow({ ...newSow, id: e.target.value })}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Raça</label>
                                <select
                                  className="w-full px-5 py-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none"
                                  value={newSow.breed}
                                  onChange={e => setNewSow({ ...newSow, breed: e.target.value })}
                                >
                                  {state.settings.sowBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                                </select>
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Categoria</label>
                                <select
                                  className="w-full px-5 py-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none"
                                  value={newSow.category}
                                  onChange={e => {
                                    const newCat = e.target.value as 'Nulípara' | 'Multípara';
                                    setNewSow({
                                      ...newSow,
                                      category: newCat,
                                      parity: newCat === 'Nulípara' ? 1 : 2
                                    });
                                  }}
                                >
                                  <option value="Nulípara">Nulípara</option>
                                  <option value="Multípara">Multípara</option>
                                </select>
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Ordem Parto</label>
                                {newSow.category === 'Nulípara' ? (
                                  <input
                                    type="text"
                                    className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-400 outline-none cursor-not-allowed"
                                    value="1º Parto"
                                    readOnly
                                  />
                                ) : (
                                  <select
                                    className="w-full px-5 py-3 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                                    value={newSow.parity}
                                    onChange={e => setNewSow({ ...newSow, parity: parseInt(e.target.value) || 2 })}
                                  >
                                    {[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                      <option key={n} value={n}>{n}º Parto</option>
                                    ))}
                                  </select>
                                )}
                              </div>
                              <div className="flex items-end gap-2 md:col-span-2 lg:col-span-1">
                                <button
                                  onClick={() => handleAddSowToProducer(selectedProducer.id)}
                                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
                                >
                                  <Plus size={20} /> {editingSow ? 'Salvar Alterações' : 'Cadastrar'}
                                </button>
                                <button
                                  onClick={() => handleAddSowToProducer(selectedProducer.id, true)}
                                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-black py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
                                  title="Cadastrar e Iniciar Ciclo"
                                >
                                  <RefreshCcw size={20} />
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="overflow-x-auto bg-white/30 backdrop-blur-md content-visibility-auto optimize-gpu">
                            <table className="w-full text-left">
                              <thead>
                                <tr className="bg-slate-100/50 backdrop-blur-md text-[11px] font-black text-slate-500 uppercase tracking-[0.2em] border-y border-slate-200/50">
                                  <th className="py-6 px-10 w-10">
                                    <input
                                      type="checkbox"
                                      className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                                      checked={selectedSowIds.length === (selectedProducer?.sows?.length || 0) && (selectedProducer?.sows?.length || 0) > 0}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setSelectedSowIds(selectedProducer?.sows.map(s => s.id) || []);
                                        } else {
                                          setSelectedSowIds([]);
                                        }
                                      }}
                                    />
                                  </th>
                                  <th className="py-6 px-10">BRINCO</th>
                                  <th className="py-6 px-10">Raça & Categoria</th>
                                  <th className="py-6 px-10">Status Biológico</th>
                                  <th className="py-6 px-10 text-right">Ações</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200/50">
                                {selectedProducer.sows.map(sow => {
                                  const sowFull = getSowSummary(sow);
                                  const statusInfo = getSowStatusInfo(sowFull, state.cycles, state.settings);
                                  const isSelected = (selectedSowIds || []).includes(sow.id);
                                  return (
                                    <tr key={sow.id} className={`hover:bg-white/60 transition-colors group ${isSelected ? 'bg-blue-50/50' : ''}`}>
                                      <td className="py-6 px-10">
                                        <input
                                          type="checkbox"
                                          className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 transition-all cursor-pointer"
                                          checked={isSelected}
                                          onChange={() => {
                                            if (isSelected) {
                                              setSelectedSowIds(selectedSowIds.filter(id => id !== sow.id));
                                            } else {
                                              setSelectedSowIds([...selectedSowIds, sow.id]);
                                            }
                                          }}
                                        />
                                      </td>
                                      <td className="py-6 px-10">
                                        <button
                                          onClick={() => setSelectedSowForDetails(getSowSummary(sowFull))}
                                          className="font-black text-blue-600 hover:text-blue-800 transition-all flex items-center gap-4 group/btn p-2 -ml-2 rounded-2xl hover:bg-white shadow-sm hover:shadow-md border border-transparent hover:border-blue-100"
                                        >
                                          <div className="w-12 h-12 bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200/50 rounded-2xl flex items-center justify-center group-hover/btn:from-blue-600 group-hover/btn:to-cyan-500 group-hover/btn:text-white group-hover/btn:border-transparent transition-all shadow-sm group-hover/btn:shadow-lg group-hover/btn:shadow-blue-500/30">
                                            <PiggyBank size={24} />
                                          </div>
                                          <div className="flex flex-col items-start translate-y-[-1px]">
                                            <span className="text-xl tracking-tighter leading-none mb-1 text-slate-800 group-hover/btn:text-blue-700">{sow.id}</span>
                                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest whitespace-nowrap group-hover/btn:text-blue-500">Dossiê Técnico <ArrowRight size={10} className="inline ml-1 opacity-0 group-hover/btn:opacity-100 group-hover/btn:translate-x-1 transition-all" /></span>
                                          </div>
                                        </button>
                                      </td>
                                      <td className="py-6 px-10">
                                        <div className="flex flex-col">
                                          <span className="font-bold text-slate-600">{sow.breed}</span>
                                          <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">{sow.category}</span>
                                        </div>
                                      </td>
                                      <td className="py-6 px-10">
                                        <div className="flex items-center gap-3">
                                          <div className={`w-2 h-2 rounded-full animate-pulse ${statusInfo.dotColor}`} />
                                          <div className="flex flex-col">
                                            <span className={`text-[10px] font-black uppercase tracking-widest ${statusInfo.textColor}`}>
                                              {statusInfo.label}
                                            </span>
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                                              {statusInfo.dateLabel}
                                            </span>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-6 px-10 text-right flex items-center justify-end gap-2">
                                        <button
                                          onClick={() => {
                                            // Tenta encontrar um ciclo ativo vinculado a esta matriz
                                            const activeCycle = state.cycles.find(c =>
                                              c.status === 'active' &&
                                              c.sows.some(s => s.id === sow.id)
                                            );

                                            if (activeCycle) {
                                              // Se já tem ciclo ativo, abre para editar
                                              setEditingCycle(activeCycle);
                                            } else {
                                              // Senão, inicia um novo ciclo
                                              setPreSelectedSows([sowFull]);
                                              setIsAddingCycle(true);
                                            }
                                          }}
                                          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition-all"
                                          title={statusInfo.label.includes('Inicie') ? 'Iniciar Ciclo' : 'Ver/Editar Ciclo Ativo'}
                                        >
                                          <RefreshCcw size={18} className={!statusInfo.label.includes('Inicie') ? 'text-indigo-500' : ''} />
                                        </button>
                                        <button
                                          onClick={() => handleEditSow(sow)}
                                          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:bg-blue-50 hover:text-blue-600 transition-all"
                                          title="Editar"
                                        >
                                          <Edit3 size={18} />
                                        </button>
                                        <button
                                          onClick={() => handleRemoveSowFromProducer(selectedProducer.id, sow.id)}
                                          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-300 hover:bg-rose-50 hover:text-rose-600 transition-all"
                                          title="Remover"
                                        >
                                          <Trash2 size={18} />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    ) : producerTab === 'reprodutores' ? (
                      <div className="space-y-8">
                        {/* Boar Management */}
                        <div className="bg-slate-50/50 rounded-[2rem] border border-slate-100 overflow-hidden" id="boar-form-anchor">
                          <header className="p-8 border-b border-slate-100 flex items-center justify-between bg-white">
                            <div className="flex items-center gap-4">
                              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600">
                                <User size={20} />
                              </div>
                              <h3 className="text-lg font-black uppercase tracking-tight italic text-slate-800">Novo Reprodutor</h3>
                            </div>
                          </header>

                          <div className="p-8 bg-white/50">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">ID Reprodutor / Brinco</label>
                                <input
                                  type="text"
                                  className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                                  placeholder="Ex: B-01"
                                  value={newBoar.id}
                                  onChange={e => setNewBoar({ ...newBoar, id: e.target.value })}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Raça do Reprodutor</label>
                                <select
                                  className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                                  value={newBoar.breed}
                                  onChange={e => setNewBoar({ ...newBoar, breed: e.target.value })}
                                >
                                  {state.settings.boarBreeds.map(b => <option key={b} value={b}>{b}</option>)}
                                </select>
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Empresa Fornecedora</label>
                                <input
                                  type="text"
                                  className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                                  placeholder="Ex: Topigs Norsvin"
                                  value={newBoar.companyName}
                                  onChange={e => setNewBoar({ ...newBoar, companyName: e.target.value })}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Lote de Sémen</label>
                                <input
                                  type="text"
                                  className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                                  placeholder="Ex: L-2024-X"
                                  value={newBoar.batch}
                                  onChange={e => setNewBoar({ ...newBoar, batch: e.target.value })}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Data de Recolha</label>
                                <input
                                  type="date"
                                  className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                                  value={newBoar.collectionDate}
                                  onChange={e => setNewBoar({ ...newBoar, collectionDate: e.target.value })}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Data de Utilidade</label>
                                <input
                                  type="date"
                                  className="w-full px-5 py-4 bg-white border border-slate-200 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                                  value={newBoar.utilityDate}
                                  onChange={e => setNewBoar({ ...newBoar, utilityDate: e.target.value })}
                                />
                              </div>
                            </div>
                            <div className="mt-8 flex justify-end">
                              <button
                                onClick={() => handleAddBoarToProducer(selectedProducer.id)}
                                className="w-full md:w-auto px-12 py-5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-2xl transition-all flex items-center justify-center gap-3 shadow-xl shadow-blue-500/20 uppercase tracking-widest text-xs"
                              >
                                <Plus size={20} /> {editingBoar ? 'Atualizar Reprodutor' : 'Salvar Reprodutor Oficial'}
                              </button>
                            </div>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left">
                              <thead>
                                <tr className="bg-slate-50 text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] border-b border-slate-100">
                                  <th className="py-6 px-10">Reprodutor</th>
                                  <th className="py-6 px-10">Raça</th>
                                  <th className="py-6 px-10 text-right">Ação</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-50 bg-white">
                                {(selectedProducer.boars || []).map(boar => (
                                  <tr key={boar.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="py-6 px-10">
                                      <span className="font-black text-slate-800">#{boar.id}</span>
                                    </td>
                                    <td className="py-6 px-10">
                                      <span className="font-bold text-slate-600">{boar.breed}</span>
                                    </td>
                                    <td className="py-6 px-10 text-right">
                                      <button
                                        onClick={() => handleEditBoar(boar)}
                                        className="p-2 text-slate-300 hover:text-blue-600 transition-colors"
                                        title="Editar"
                                      >
                                        <Edit3 size={18} />
                                      </button>
                                      <button
                                        onClick={() => handleRemoveBoarFromProducer(selectedProducer.id, boar.id)}
                                        className="p-2 text-slate-300 hover:text-rose-600 transition-colors"
                                        title="Remover"
                                      >
                                        <Trash2 size={18} />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                                {(selectedProducer.boars || []).length === 0 && (
                                  <tr>
                                    <td colSpan={3} className="py-20 text-center">
                                      <div className="flex flex-col items-center gap-4 opacity-20">
                                        <User size={64} />
                                        <p className="text-lg font-black uppercase tracking-widest">Nenhum reprodutor cadastrado</p>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-8">
                        {/* Placeholder for other tabs */}
                      </div>
                    )}

                    <div className="flex items-center justify-center mt-10 pt-10 border-t border-slate-50">
                      <button
                        onClick={() => onUpdateState({ activeProducerId: selectedProducer.id })}
                        className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center min-w-[300px] ${state.activeProducerId === selectedProducer.id
                          ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20'
                          : 'bg-white border-slate-100 text-slate-400 hover:border-blue-200'
                          }`}
                      >
                        <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${state.activeProducerId === selectedProducer.id ? 'text-white/60' : 'text-slate-400'}`}>Produtor Atual</p>
                        <p className="text-xl font-black">{state.activeProducerId === selectedProducer.id ? 'Selecionado' : 'Selecionar'}</p>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}

      {/* Add Producer Modal */}
      {/* Modal de Escolha de Produtor */}
      <AnimatePresence>
        {showChoiceModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[2.5rem] p-10 max-w-2xl w-full shadow-2xl border border-slate-100"
            >
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h3 className="text-3xl font-black text-slate-800 tracking-tight italic uppercase">Novo Produtor</h3>
                  <p className="text-slate-500 font-medium">Como deseja prosseguir com o registro?</p>
                </div>
                <button onClick={() => setShowChoiceModal(false)} className="p-3 hover:bg-slate-50 rounded-2xl text-slate-400 transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <button
                  onClick={() => setShowChoiceModal(false)}
                  className="group p-8 rounded-[2rem] border-2 border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all text-left"
                >
                  <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all mb-6">
                    <Users size={28} />
                  </div>
                  <h4 className="text-xl font-black text-slate-800 mb-2 group-hover:text-blue-700">Já Cadastrado</h4>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">O produtor já possui registro. Selecione-o na lista para acessar seus dados.</p>
                </button>

                <button
                  onClick={() => {
                    setShowChoiceModal(false);
                    setIsAddingProducer(true);
                  }}
                  className="group p-8 rounded-[2rem] border-2 border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all text-left"
                >
                  <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all mb-6">
                    <UserPlus size={28} />
                  </div>
                  <h4 className="text-xl font-black text-slate-800 mb-2 group-hover:text-blue-700">Novo Cadastro</h4>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">Registrar um novo produtor no sistema para iniciar o controle reprodutivo.</p>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence >

      <AnimatePresence>
        {isAddingProducer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[3rem] w-full max-w-lg shadow-2xl overflow-hidden"
            >
              <header className="p-8 bg-[#0f172a] text-white flex justify-between items-center">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-500/20 rounded-2xl flex items-center justify-center">
                    {editingProducer ? <Edit3 className="text-blue-400" size={24} /> : <Plus className="text-blue-400" size={24} />}
                  </div>
                  <h3 className="text-xl font-black tracking-tight italic uppercase">{editingProducer ? 'Editar Produtor' : 'Novo Produtor'}</h3>
                </div>
                <button
                  onClick={() => {
                    setIsAddingProducer(false);
                    setEditingProducer(null);
                  }}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  <X size={24} />
                </button>
              </header>

              <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Nome Completo do Produtor *</label>
                    <input
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="Ex: João da Silva"
                      value={newProducer.name}
                      onChange={e => setNewProducer({ ...newProducer, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Nome da Exploração / Granja</label>
                    <input
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="Ex: Fazenda Esperança"
                      value={newProducer.farmName}
                      onChange={e => setNewProducer({ ...newProducer, farmName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Telefone *</label>
                    <input
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="Ex: 3564551"
                      value={newProducer.contact}
                      onChange={e => setNewProducer({ ...newProducer, contact: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Email</label>
                    <input
                      type="email"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="Ex: joao@email.com"
                      value={newProducer.email}
                      onChange={e => setNewProducer({ ...newProducer, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Ilha</label>
                    <select
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer"
                      value={newProducer.island || ''}
                      onChange={e => setNewProducer({ ...newProducer, island: e.target.value, municipality: '' })}
                    >
                      <option value="">Selecione a Ilha...</option>
                      {ILHAS_CABO_VERDE.map(ilha => (
                        <option key={ilha} value={ilha}>{ilha}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Município</label>
                    <select
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none cursor-pointer disabled:opacity-50"
                      value={newProducer.municipality || ''}
                      onChange={e => setNewProducer({ ...newProducer, municipality: e.target.value })}
                      disabled={!newProducer.island}
                    >
                      <option value="">{newProducer.island ? 'Selecione o Município...' : 'Selecione a Ilha primeiro'}</option>
                      {newProducer.island && CABO_VERDE_GEOGRAPHY[newProducer.island]?.map(mun => (
                        <option key={mun} value={mun}>{mun}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Localização Detalhada / Endereço *</label>
                    <input
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="Ex: Fazenda Bela Vista, Setor Rural"
                      value={newProducer.location}
                      onChange={e => setNewProducer({ ...newProducer, location: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Coordenadas (Opcional)</label>
                    <input
                      type="text"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="Ex: 14.9177, -23.5092"
                      value={newProducer.coordinates}
                      onChange={e => setNewProducer({ ...newProducer, coordinates: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Sistema de Produção</label>
                    <select
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 appearance-none"
                      value={newProducer.productionSystem}
                      onChange={e => setNewProducer({ ...newProducer, productionSystem: e.target.value as 'Intensivo' | 'Semi-intensivo' | 'Extensivo' })}
                    >
                      <option value="Intensivo">Intensivo</option>
                      <option value="Semi-intensivo">Semi-intensivo</option>
                      <option value="Extensivo">Extensivo</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Capacidade Instalada (Nº Matrizes)</label>
                    <input
                      type="number"
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      value={newProducer.installedCapacity}
                      onChange={e => setNewProducer({ ...newProducer, installedCapacity: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2">Observações Técnicas</label>
                    <textarea
                      className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 min-h-[100px]"
                      placeholder="Notas sobre a infraestrutura, sanidade, etc."
                      value={newProducer.technicalNotes}
                      onChange={e => setNewProducer({ ...newProducer, technicalNotes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <footer className="p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
                <button
                  onClick={() => {
                    setIsAddingProducer(false);
                    setEditingProducer(null);
                  }}
                  className="flex-1 py-4 font-black uppercase tracking-widest text-xs text-slate-400 hover:text-slate-600 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleAddProducer}
                  disabled={!newProducer.name?.trim() || !newProducer.contact?.trim() || !newProducer.location?.trim()}
                  className="flex-[2] bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs shadow-lg shadow-blue-500/20 disabled:opacity-50"
                >
                  Salvar Produtor
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        <React.Suspense fallback={<div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[100] flex items-center justify-center"><div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div></div>}>
          {isAddingCycle && selectedProducer && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[60] flex items-center justify-center p-4 overflow-y-auto"
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="bg-white rounded-[3rem] w-full max-w-4xl shadow-2xl my-8 overflow-hidden"
              >
                <div className="p-8 max-h-[90vh] overflow-y-auto custom-scrollbar optimize-gpu">
                  <CycleForm
                    onSave={(cycle) => {
                      onSaveCycle(cycle);
                      setIsAddingCycle(false);
                      setEditingCycle(null);
                      setPreSelectedSows([]);
                    }}
                    onCancel={() => {
                      setIsAddingCycle(false);
                      setEditingCycle(null);
                      setPreSelectedSows([]);
                    }}
                    property={{
                      ownerName: selectedProducer.name,
                      contact: selectedProducer.contact,
                      location: selectedProducer.location
                    }}
                    initialData={editingCycle || (preSelectedSows.length > 0 ? {
                      id: `CYC-${Date.now()}`,
                      producerId: selectedProducer.id,
                      startDate: new Date().toISOString().split('T')[0],
                      hormoneType: state.settings.availableHormones[0] || '',
                      inseminationType: 'IA Cervical',
                      sows: preSelectedSows,
                      inseminationDate: '',
                      dueDate: '',
                      property: {
                        ownerName: selectedProducer.name,
                        contact: selectedProducer.contact,
                        location: selectedProducer.location
                      },
                      status: 'active'
                    } : undefined)}
                    producers={state.producers}
                    existingCycles={state.cycles}
                    producerId={selectedProducer.id}
                    settings={state.settings}
                  />
                </div>
              </motion.div>
            </motion.div>
          )}
        </React.Suspense>
      </AnimatePresence>

      <AnimatePresence>
        {selectedSowForDetails && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <SowPerformanceCard
              sow={selectedSowForDetails}
              onClose={() => setSelectedSowForDetails(null)}
              settings={state.settings}
              cycles={state.cycles}
              onStartCycle={(s) => {
                setSelectedSowForDetails(null);
                setPreSelectedSows([s]);
                setIsAddingCycle(true);
              }}
            />
          </div>
        )}
      </AnimatePresence>

    </div >
  );

});

const SowPerformanceCard = ({ sow, onClose, settings, onStartCycle, cycles }: { sow: SowData, onClose: () => void, settings: any, onStartCycle: (s: SowData) => void, cycles: ReproductiveCycle[] }) => {
  const lastFarrowing = sow.farrowing;
  const history = sow.history || [];
  const statusInfo = getSowStatusInfo(sow, cycles, settings);
  const sowCycles = cycles.filter(c => c.sows.some(s => s.id === sow.id))
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());

  // Cálculo de Previsão de Cio Automatizado
  const getPrevCio = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // REGRA 3: Se está gestante -> Não calcular cio até o parto
    if (statusInfo.label.includes('Gestação') || statusInfo.label.includes('Parto')) {
      return { label: 'Gestante (Cio Bloqueado)', color: 'text-violet-500' };
    }

    if (sow.status === 'Lactante' && sow.farrowing?.actualDate) {
      return { label: 'Amamentando (Cio Bloqueado)', color: 'text-blue-500' };
    }

    let baseDate: Date | null = null;
    let type: 'desmame' | 'cio' = 'cio';

    // REGRA 1: Se houve desmame -> Data desmame + intervalo (médio) configurado
    if (sow.lastWeaningDate) {
      baseDate = parseISO(sow.lastWeaningDate);
      type = 'desmame';
    }
    // REGRA 2: Se não houve gestação -> Último cio (ou aborto/vazia falecimento gestacional) + 21 dias
    else if (sow.lastHeatDate) {
      baseDate = parseISO(sow.lastHeatDate);
      type = 'cio';
    } else if (lastFarrowing?.actualDate && lastFarrowing.outcome !== 'Nascimento') {
      baseDate = parseISO(lastFarrowing.actualDate);
      type = 'cio';
    }

    if (!baseDate) return { label: 'Sem dados para cálculo', color: 'text-slate-400' };

    let prevDate: Date;
    if (type === 'desmame') {
      // 4 a 7 dias configurado nos settings (média de 5-6)
      const intevaloMedio = Math.round((settings.heatIntervalMin + settings.heatIntervalMax) / 2);
      prevDate = addDays(baseDate, intevaloMedio);
    } else {
      // Ciclo estral médio de 21 dias configurado
      prevDate = addDays(baseDate, settings.estrousCycleDays);
    }

    const diff = differenceInDays(prevDate, today);
    const isLate = diff < 0;

    // Margem de alerta: configurável (ex: 2 dias antes)
    const alertDays = settings.alertDaysAdvance || 2;
    const isAlert = diff <= alertDays && diff >= 0;

    let finalColor = 'text-emerald-500';
    if (isLate) finalColor = 'text-rose-500'; // Vermelho se passou
    else if (isAlert) finalColor = 'text-amber-500'; // Laranja se estiver na margem de alerta 

    return {
      date: prevDate,
      days: Math.abs(diff),
      isLate,
      label: isLate ? 'Cio Atrasado' : isAlert ? 'Atenção: Cio Próximo' : 'Próximo Cio',
      color: finalColor
    };
  };

  const cioInfo = getPrevCio();
  const participatedCyclesCount = cycles?.filter(c => c.sows.some(s => s.id === sow.id)).length || 0;

  // Métricas
  const totalBorn = history.reduce((acc, f) => acc + (f.totalBorn || 0), 0);
  const totalAlive = history.reduce((acc, f) => acc + (f.bornAlive || 0), 0);
  const totalFarrowings = history.length;

  // 1. Prolificidade Média = Total nascidos vivos ÷ nº partos
  const avgAlive = totalFarrowings > 0 ? totalAlive / totalFarrowings : 0;

  const totalWeaned = history.reduce((acc, f) => acc + (f.weanedCount || 0), 0);
  const mortality = totalAlive > 0 ? ((totalAlive - totalWeaned) / totalAlive) * 100 : 0;

  const failedCycles = participatedCyclesCount - totalFarrowings;
  const repetitionRate = participatedCyclesCount > 0 ? (Math.max(0, failedCycles) / participatedCyclesCount) * 100 : 0;

  // 4. Taxa de fertilidade = Partos confirmados ÷ inseminações
  const fertilityRate = participatedCyclesCount > 0 ? (totalFarrowings / participatedCyclesCount) * 100 : 0;

  // 3. Intervalo entre partos (IEP) = Diferença média entre datas de parto
  let iep = 0;
  let pigletsPerYear = 0;

  if (totalFarrowings > 0) {
    const dates = history.map(h => new Date(h.actualDate)).sort((a, b) => a.getTime() - b.getTime());

    // Calcula IEP
    if (dates.length > 1) {
      const first = dates[0];
      const last = dates[dates.length - 1];
      iep = differenceInDays(last, first) / (dates.length - 1);
    }

    // 2. Leitões desmamados / porca / ano = Total desmamados ÷ tempo produtivo
    // Tempo produtivo = Diferença entre primeira gestação (primeiro parto - 114 dias) até hoje.
    const firstFarrowing = dates[0];
    const startOfProductiveLife = addDays(firstFarrowing, -114); // 114 dias de gestação
    const daysProductive = Math.max(1, differenceInDays(new Date(), startOfProductiveLife));
    const productiveYears = daysProductive / 365.25;

    pigletsPerYear = productiveYears > 0 ? totalWeaned / productiveYears : 0;
  } else if (sow.parity && sow.parity > 0) {
    // Fallback caso não haja histórico salvo completo
    pigletsPerYear = (totalWeaned / sow.parity) * 2.4;
  }

  return (
    <motion.div
      initial={{ scale: 0.9, y: 30, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      className="glass-panel rounded-[3rem] w-full max-w-4xl shadow-2xl shadow-slate-900/10 overflow-hidden flex flex-col max-h-[90vh] ring-1 ring-white/60"
    >
      <header className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-8 text-white relative">
        <div className="absolute inset-0 opacity-10 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] mix-blend-overlay"></div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute top-6 right-6 p-2 hover:bg-white/20 rounded-xl transition-all z-[100] backdrop-blur-md cursor-pointer group"
          title="Fechar Dossiê"
        >
          <X size={20} className="text-white group-hover:scale-110 transition-transform" />
        </button>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-6">
            <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-[2rem] flex items-center justify-center shadow-2xl shadow-blue-500/40 border border-blue-400/30">
              <PiggyBank size={40} className="text-white drop-shadow-md" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-3xl font-black italic uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-blue-100">Dossiê Técnico</h3>
                <span className="px-3 py-1 bg-blue-500/20 border border-blue-400/30 rounded-full text-[10px] font-black uppercase tracking-widest text-cyan-200 shadow-inner">
                  {sow.category}
                </span>
              </div>
              <p className="text-blue-200 mt-2 text-xl font-bold tracking-tight">BRINCO <span className="text-white">#{sow.id}</span></p>
              <p className="text-white/60 font-bold mt-1 uppercase tracking-widest text-[10px]">{sow.breed} • Ordem de Parto: {sow.parity || 0} • Estágio: {statusInfo.label}</p>
              <div className="mt-3 flex items-center gap-2">
                <span className="px-3 py-1.5 bg-cyan-900/40 border border-cyan-400/20 rounded-xl text-xs font-black text-cyan-200">
                  Ciclos Inscritos: {participatedCyclesCount}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto mt-6 sm:mt-0">
            <button
              onClick={() => generateSowReport(sow)}
              className="flex items-center justify-center gap-2 px-8 py-4 bg-white/10 hover:bg-white/20 rounded-2xl transition-all text-xs font-black uppercase tracking-widest border border-white/20 shadow-lg backdrop-blur-sm sm:w-auto w-full group"
            >
              <FileText size={18} className="text-cyan-300 group-hover:text-cyan-200" /> <span className="text-cyan-50">Exportar PDF</span>
            </button>
          </div>
        </div>
      </header>

      <div className="p-8 overflow-y-auto space-y-8 custom-scrollbar bg-slate-50/50">

        {/* TABELA: MATRIZES - AGORA NO TOPO */}
        <section className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm">
          <h4 className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-4 flex items-center gap-2">
            <PiggyBank size={14} /> Dados Vitais da Matriz
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <DadoItem label="BRINCO / ID" value={sow.id} />
            <DadoItem label="Raça" value={sow.breed} />
            <DadoItem label="Categoria" value={sow.category} />
            <DadoItem label="Nascimento" value={sow.birthDate ? formatDate(sow.birthDate) : '---'} />
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex flex-col justify-between">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Status Atual</p>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${statusInfo.dotColor}`} />
                <p className={`text-sm font-bold truncate ${statusInfo.textColor}`}>{statusInfo.label}</p>
              </div>
            </div>
            <DadoItem label="Data Últ. Parto" value={sow.lastFarrowingDate ? formatDate(sow.lastFarrowingDate) : '---'} />
            <DadoItem label="Data Últ. Desmame" value={sow.lastWeaningDate ? formatDate(sow.lastWeaningDate) : '---'} />
            <DadoItem label="Data Últ. Cio" value={sow.lastHeatDate ? formatDate(sow.lastHeatDate) : '---'} />
          </div>
        </section>

        {/* PAINEL INTELIGENTE DA MATRIZ */}
        <section className="bg-gradient-to-br from-blue-900 to-slate-900 rounded-[2.5rem] p-8 shadow-xl relative overflow-hidden text-white border border-blue-800">
          <div className="absolute -right-10 -top-10 opacity-10">
            <Activity size={200} />
          </div>

          <h4 className="text-sm font-black text-blue-300 uppercase tracking-widest mb-6 flex items-center gap-3">
            <Activity size={18} /> Painel Inteligente de Previsões e Desempenho
          </h4>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 relative z-10">
            {/* Previsão de Cio */}
            <div className="col-span-2 md:col-span-2 bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/10 flex flex-col justify-center">
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">{cioInfo.label}</p>
              <div className="flex items-end gap-4">
                <p className={`text-3xl font-black tracking-tight ${cioInfo.color.replace('text-', 'text-')}`}>
                  {cioInfo.date ? formatDate(cioInfo.date) : '---'}
                </p>
                {cioInfo.date && (
                  <div className="flex items-center gap-1.5 mb-1 px-3 py-1 bg-black/20 rounded-lg">
                    <Clock size={12} className={cioInfo.color} />
                    <span className={`text-[11px] font-black uppercase tracking-wider ${cioInfo.color}`}>{cioInfo.days} Dias Restantes</span>
                  </div>
                )}
              </div>
            </div>

            {/* Status Atual Sincronizado */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/10">
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">Status & Alerta (Agenda)</p>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full animate-pulse ${statusInfo.dotColor}`} />
                <p className={`text-xl font-black uppercase tracking-tighter ${statusInfo.textColor.replace('text-', 'text-')}`}>{statusInfo.label}</p>
              </div>
              <p className="text-[10px] font-bold text-white/60 mt-1 uppercase tracking-widest">{statusInfo.dateLabel}</p>
            </div>

            {/* Taxa de Fertilidade */}
            <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-5 border transition-colors duration-300 ring-1 ring-inset border-white/10 ${getMetricColor(fertilityRate, 85, 75).replace('text-', 'ring-').replace('400', '400/30')}`}>
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">Taxa de Fertilidade</p>
              <p className={`text-xl font-black ${getMetricColor(fertilityRate, 85, 75)}`}>{fertilityRate.toFixed(1)}%</p>
            </div>

            {/* Histórico Métricas */}
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-5 border border-white/10">
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">Total de Partos</p>
              <p className="text-xl font-black text-white">{history.length || sow.parity || 0}</p>
            </div>
            <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-5 border transition-colors duration-300 ring-1 ring-inset border-white/10 ${getMetricColor(avgAlive, 12, 10).replace('text-', 'ring-').replace('400', '400/30')}`}>
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">Prolificidade Média</p>
              <p className={`text-xl font-black ${getMetricColor(avgAlive, 12, 10)}`}>{avgAlive.toFixed(1)} <span className="text-xs font-bold opacity-60">vivos/parto</span></p>
            </div>
            <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-5 border transition-colors duration-300 ring-1 ring-inset border-white/10 ${getMetricColor(pigletsPerYear, 28, 24).replace('text-', 'ring-').replace('400', '400/30')}`}>
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">Leitões Desm. / Ano</p>
              <p className={`text-xl font-black ${getMetricColor(pigletsPerYear, 28, 24)}`}>{pigletsPerYear.toFixed(1)} <span className="text-xs font-bold opacity-60">L/P/A</span></p>
            </div>
            <div className={`bg-white/10 backdrop-blur-md rounded-2xl p-5 border transition-colors duration-300 ring-1 ring-inset border-white/10 ${getInverseMetricColor(iep, 150, 160).replace('text-', 'ring-').replace('400', '400/30')}`}>
              <p className="text-[10px] font-black text-blue-200 uppercase tracking-widest mb-1">Intervalo Partos (IEP)</p>
              <p className={`text-xl font-black ${getInverseMetricColor(iep, 150, 160)}`}>{iep > 0 ? `${iep.toFixed(0)} dias` : '---'}</p>
            </div>
          </div>
        </section>

        {/* TABELA: CICLOS REPRODUTIVOS */}
        <section className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm">
          <h4 className="text-[10px] font-black text-violet-500 uppercase tracking-widest mb-4 flex items-center gap-2">
            <CalendarDays size={14} /> Histórico de Ciclos & Genética do Sêmen
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest border-y border-slate-100">
                  <th className="py-3 px-4">ID Ciclo</th>
                  <th className="py-3 px-4">Genética do Sêmen (Macho)</th>
                  <th className="py-3 px-4">ID Varrasco / Lote</th>
                  <th className="py-3 px-4">Data Insem.</th>
                  <th className="py-3 px-4">Resultado</th>
                  <th className="py-3 px-4">Vivos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {sowCycles.length > 0 ? sowCycles.map((c, i) => {
                  const sowInCycle = c.sows.find(s => s.id === sow.id);
                  const breed = sowInCycle?.boarBreed || 'Geral';
                  const trace = c.semenTraceabilityMap?.[breed] || c.semenTraceability;

                  return (
                    <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-4 px-4 text-xs font-bold text-slate-600">{c.id.replace('CYC-LOG-', 'REF-')}</td>
                      <td className="py-4 px-4">
                        <div className="flex flex-col">
                          <span className="text-xs font-black text-slate-800 uppercase">{breed}</span>
                          <span className="text-[9px] font-bold text-slate-400">{trace?.companyName || 'Empresa não ref.'}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black text-blue-600">ID: {trace?.boarId || '---'}</span>
                          <span className="text-[9px] font-bold text-slate-400">Lote: {trace?.batch || '---'}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-500 font-medium">{formatDate(c.inseminationDate)}</td>
                      <td className="py-4 px-4">
                        <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase ${sowInCycle?.farrowing ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
                          }`}>
                          {sowInCycle?.farrowing?.outcome || (c.status === 'active' ? 'Em Gestação' : 'Concluído')}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-xs font-black text-slate-600">{sowInCycle?.farrowing?.bornAlive || 0}</td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={6} className="text-center py-6 text-slate-400 text-xs italic font-medium">Nenhum ciclo reprodutivo registrado.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* TABELA: LEITÕES (LEITEGADAS) */}
        <section className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm">
          <h4 className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-4 flex items-center gap-2">
            <Baby size={14} /> Leitões (Leitegadas)
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50 text-[9px] font-black text-slate-400 uppercase tracking-widest border-y border-slate-100">
                  <th className="py-3 px-4">ID Leitegada</th>
                  <th className="py-3 px-4">Data Parto</th>
                  <th className="py-3 px-4">Total Nascidos</th>
                  <th className="py-3 px-4">Total Desmamados</th>
                  <th className="py-3 px-4">Peso Méd. Desmame</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {history.filter(f => f.outcome === 'Nascimento').length > 0 ? history.filter(f => f.outcome === 'Nascimento').map((f, i) => (
                  <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4 text-xs font-bold text-slate-600">{f.litterId || `LT-${history.length - i}-${sow.id}`}</td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-700">{formatDate(f.actualDate)}</td>
                    <td className="py-3 px-4 text-xs font-black text-emerald-600">{f.totalBorn || 0}</td>
                    <td className="py-3 px-4 text-xs font-black text-blue-600">{f.weanedCount || 0}</td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-600">{f.avgWeaningWeight ? `${f.avgWeaningWeight} kg` : '---'}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={5} className="text-center py-6 text-slate-400 text-xs italic font-medium">Nenhuma leitegada registrada.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div >
    </motion.div >
  );
};

const DadoItem = ({ label, value }: { label: string, value: string }) => (
  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
    <p className="text-sm font-bold text-slate-700 truncate">{value}</p>
  </div>
);

export default ProducerModule;
