
import React, { useState, useMemo, useEffect } from 'react';
import {
  Receipt,
  Plus,
  Trash2,
  Printer,
  Download,
  Users,
  Baby,
  Truck,
  Save,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  CreditCard,
  FileText,
  Search,
  ChevronRight,
  PiggyBank,
  X,
  Activity,
  ShieldAlert
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../context/AppContext';
import { ServiceItem, ServiceReceipt, Producer, PigletRecord, SowData } from '../types';
import { formatDate } from '../utils/dateHelpers';
import { generateServiceReceiptPDF } from '../services/pdfService';

const SERVICES = [
  { id: 'ferro', description: 'Aplicação de Ferro', price: 300, unit: 'animal', category: 'individual' },
  { id: 'desparasitacao', description: 'Desparasitação', price: 300, unit: 'animal', category: 'individual' },
  { id: 'castracao_leitao', description: 'Castração de Leitões', price: 400, unit: 'animal', category: 'individual' },
  { id: 'corte_rabo', description: 'Corte de Rabo', price: 150, unit: 'animal', category: 'individual' },
  { id: 'castracao_jovem', description: 'Castração de Varrasco Jovem', price: 2000, unit: 'animal', category: 'individual' },
  { id: 'castracao_adulto', description: 'Castração de Varrasco Adulto', price: 3000, unit: 'animal', category: 'individual' },
];

const PACKAGES = [
  { id: 'pacote_inicial', description: 'Pacote Inicial Manejo (Ferro + Corte Rabo)', price: 400, unit: 'leitão', category: 'pacote' },
  { id: 'pacote_completo', description: 'Pacote Manejo Completo (Ferro + Corte + Castração)', price: 750, unit: 'leitão', category: 'pacote' },
];

const PLANS = [
  { id: 'plano_10', description: 'Plano Produtor (Até 10 suínos)', price: 6000, unit: 'mês', category: 'plano' },
  { id: 'plano_20', description: 'Plano Produtor (11-20 suínos)', price: 8000, unit: 'mês', category: 'plano' },
  { id: 'plano_40', description: 'Plano Produtor (21-40 suínos)', price: 10000, unit: 'mês', category: 'plano' },
];

const BillingModule: React.FC = () => {
  const { state, saveServiceReceipt, deleteServiceReceipt } = useApp();
  const { producers, serviceReceipts = [], activeProducerId } = state;

  const [selectedProducerId, setSelectedProducerId] = useState<string>(activeProducerId || '');
  const [items, setItems] = useState<ServiceItem[]>([]);
  const [transportCost, setTransportCost] = useState<number>(0);
  const [notes, setNotes] = useState<string>('');
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [viewingReceipt, setViewingReceipt] = useState<ServiceReceipt | null>(null);

  // Novos estados para filtros e navegação
  const [activeTab, setActiveTab] = useState<'manejo' | 'individual' | 'pacotes' | 'planos'>('manejo');
  const [historySearch, setHistorySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'pendente' | 'pago'>('todos');

  // Novos estados para o fluxo de atendimento granular
  const [selectedSowIds, setSelectedSowIds] = useState<string[]>([]);
  const [selectedPigletIds, setSelectedPigletIds] = useState<string[]>([]);
  const [interventionCategory, setInterventionCategory] = useState<'individual' | 'pacote'>('individual');

  const selectedProducer = useMemo(() =>
    producers.find(p => p.id === selectedProducerId),
    [producers, selectedProducerId]);

  useEffect(() => {
    if (activeProducerId) setSelectedProducerId(activeProducerId);
  }, [activeProducerId]);

  const totalAmount = useMemo(() => {
    const itemsTotal = items.reduce((acc, item) => acc + item.total, 0);
    return itemsTotal + transportCost;
  }, [items, transportCost]);

  const addItem = (service: typeof SERVICES[0] | typeof PACKAGES[0] | typeof PLANS[0]) => {
    const existing = items.find(i => i.id === service.id);
    if (existing) {
      setItems(items.map(i => i.id === service.id
        ? { ...i, quantity: i.quantity + 1, total: (i.quantity + 1) * i.price }
        : i
      ));
    } else {
      setItems([...items, {
        id: service.id,
        description: service.description,
        price: service.price,
        quantity: 1,
        total: service.price,
        category: service.category as any
      }]);
    }
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
  };

  const updateQuantity = (id: string, qty: number) => {
    setItems(items.map(i => i.id === id
      ? { ...i, quantity: Math.max(1, qty), total: Math.max(1, qty) * i.price }
      : i
    ));
  };

  const importPiglets = () => {
    if (!selectedProducer) return;
    setShowImportModal(true);
  };

  const confirmImport = (litters: { sowId: string, count: number, breed: string }[]) => {
    const total = litters.reduce((acc, l) => acc + l.count, 0);
    if (total > 0) {
      const service = PACKAGES[1]; // Manejo Completo
      addItem({ ...service, quantity: total } as any);
      setNotes(prev => prev + (prev ? '\n' : '') + 'Importado: ' + litters.map(l => `Matriz #${l.sowId} (${l.count} leitões - ${l.breed})`).join(', '));
    }
    setShowImportModal(false);
  };

  const [showImportModal, setShowImportModal] = useState(false);

  const availableLitters = useMemo(() => {
    if (!selectedProducer) return [];

    // Coletar todos os partos registrados nos ciclos para este produtor
    const allCycleSowsInfo = state.cycles
      .filter(c => c.producerId === selectedProducer.id)
      .flatMap(c => c.sows.map(s => ({
        sowId: s.id,
        farrowing: s.farrowing,
        dueDate: c.dueDate
      })));

    const sowsData: { sowId: string, count: number, breed: string, date: string, category: string, piglets: any[] }[] = [];

    selectedProducer.sows.forEach(s => {
      // Encontrar o parto mais recente desta matriz nos ciclos
      const sowFarrowings = allCycleSowsInfo
        .filter(x => x.sowId === s.id && x.farrowing && x.farrowing.outcome === 'Nascimento')
        .sort((a, b) => new Date(b.farrowing!.actualDate).getTime() - new Date(a.farrowing!.actualDate).getTime());

      const farrowing = sowFarrowings.length > 0 ? sowFarrowings[0].farrowing : null;

      sowsData.push({
        sowId: s.id,
        count: farrowing?.bornAlive || 0,
        breed: s.breed || 'SRD',
        date: farrowing?.actualDate || '',
        category: s.category,
        piglets: farrowing?.piglets || (farrowing?.bornAlive ? Array.from({ length: farrowing?.bornAlive || 0 }, (_, i) => ({
          id: `P-${s.id}-${i + 1}`,
          pigletId: `${i + 1}`,
          sex: 'N/D' as const,
          condition: 'Vivo' as const
        })) : [])
      });
    });

    return sowsData;
  }, [selectedProducer, state.cycles, selectedProducerId]);

  // Cálculos de Estatísticas
  const stats = useMemo(() => {
    const receipts = serviceReceipts || [];
    const total = receipts.reduce((acc, r) => acc + r.totalAmount, 0);
    const paid = receipts.filter(r => r.status === 'pago').reduce((acc, r) => acc + r.totalAmount, 0);
    const pending = total - paid;
    const pendingCount = receipts.filter(r => r.status === 'pendente').length;

    return { total, paid, pending, pendingCount };
  }, [serviceReceipts]);

  const filteredHistory = useMemo(() => {
    let list = serviceReceipts || [];
    if (historySearch) {
      list = list.filter(r => r.producerName.toLowerCase().includes(historySearch.toLowerCase()));
    }
    if (statusFilter !== 'todos') {
      list = list.filter(r => r.status === statusFilter);
    }
    return list;
  }, [serviceReceipts, historySearch, statusFilter]);

  const toggleReceiptStatus = (receipt: ServiceReceipt) => {
    const updated = { ...receipt, status: receipt.status === 'pago' ? 'pendente' as const : 'pago' as const };
    saveServiceReceipt(updated);
    setViewingReceipt(updated);
  };

  const selectedSowsLitters = useMemo(() => {
    return availableLitters.filter(l => selectedSowIds.includes(l.sowId));
  }, [availableLitters, selectedSowIds]);

  const addIntervention = (service: typeof SERVICES[0]) => {
    if (selectedPigletIds.length === 0) {
      alert('Selecione pelo menos um leitão para aplicar a intervenção.');
      return;
    }

    const qty = selectedPigletIds.length;
    const existing = items.find(i => i.id === service.id);

    // Incrementamos o total de itens no carrinho
    if (existing) {
      setItems(items.map(i => i.id === service.id
        ? { ...i, quantity: i.quantity + qty, total: (i.quantity + qty) * i.price }
        : i
      ));
    } else {
      setItems([...items, {
        id: service.id,
        description: service.description,
        price: service.price,
        quantity: qty,
        total: service.price * qty,
        category: service.category as any
      }]);
    }

    // Opcional: Adicionar nota sobre quais leitões receberam o tratamento
    const sowInfo = selectedSowIds.length > 0 ? `Matrizes: ${selectedSowIds.join(', ')}` : 'Matriz N/A';
    setNotes(prev => prev + (prev ? '\n' : '') + `${service.description}: ${qty} leitões da ${sowInfo}`);

    alert(`${service.description} aplicado a ${qty} leitões.`);
  };

  const handleSaveReceipt = () => {
    if (!selectedProducer || items.length === 0) {
      alert('Selecione um produtor e adicione pelo menos um serviço.');
      return;
    }

    const receipt: ServiceReceipt = {
      id: `REC-${Date.now()}`,
      producerId: selectedProducer.id,
      producerName: selectedProducer.name,
      date: new Date().toISOString(),
      items,
      transportCost,
      totalAmount,
      notes,
      status: 'pendente'
    };

    saveServiceReceipt(receipt);
    alert('Recibo gerado com sucesso!');
    setViewingReceipt(receipt);
    setItems([]);
    setTransportCost(0);
    setNotes('');
  };

  const printReceipt = (receipt: ServiceReceipt) => {
    // Usar o gerador de PDF profissional em vez do print básico do navegador
    generateServiceReceiptPDF(receipt, producers);
  };

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-4xl font-black text-slate-800 tracking-tighter italic uppercase">Faturamento Progene</h2>
          <div className="flex items-center gap-3 mt-2">
            <p className="text-slate-500 font-bold text-sm">Gestão de serviços e emissão de recibos profissionais</p>
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-sm border-2 ${showHistory
              ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
              : 'bg-white border-slate-100 text-slate-700 hover:border-blue-600'
              }`}
          >
            {showHistory ? <Plus size={18} /> : <FileText size={18} />}
            {showHistory ? 'Novo Recibo' : 'Histórico'}
          </button>
        </div>
      </header>

      {/* Cards de Estatísticas */}
      {!showHistory && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-5"
          >
            <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
              <TrendingUp size={28} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Faturado</p>
              <p className="text-2xl font-black text-slate-800">{stats.total.toLocaleString()} <span className="text-sm font-bold opacity-40">CVE</span></p>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-5"
          >
            <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center">
              <AlertCircle size={28} />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">A Receber ({stats.pendingCount})</p>
              <p className="text-2xl font-black text-slate-800">{stats.pending.toLocaleString()} <span className="text-sm font-bold opacity-40">CVE</span></p>
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="bg-[#0f172a] p-6 rounded-[2rem] shadow-xl flex items-center gap-5 text-white"
          >
            <div className="w-14 h-14 bg-white/10 text-emerald-400 rounded-2xl flex items-center justify-center">
              <CheckCircle2 size={28} />
            </div>
            <div>
              <p className="text-[10px] font-black opacity-60 uppercase tracking-widest">Consolidado (Pago)</p>
              <p className="text-2xl font-black text-white">{stats.paid.toLocaleString()} <span className="text-sm font-bold opacity-40">CVE</span></p>
            </div>
          </motion.div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {showHistory ? (
          <motion.div
            key="history"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-4 rounded-[1.5rem] border border-slate-100 shadow-sm">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
                <input
                  type="text"
                  placeholder="Pesquisar por produtor..."
                  className="w-full pl-12 pr-6 py-3 bg-slate-50 border-2 border-transparent focus:border-blue-600 focus:bg-white rounded-xl outline-none font-bold text-slate-700 transition-all"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)} />
              </div>
              <div className="flex gap-2">
                {(['todos', 'pendente', 'pago'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${statusFilter === s ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                      }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {filteredHistory.length === 0 ? (
              <div className="bg-white rounded-[2.5rem] p-16 text-center border-2 border-dashed border-slate-100">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mx-auto mb-6">
                  <Receipt size={40} />
                </div>
                <h3 className="text-xl font-black text-slate-400 uppercase italic">Nenhum recibo encontrado</h3>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredHistory.map(receipt => (
                  <motion.div
                    key={receipt.id}
                    layoutId={receipt.id}
                    className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 hover:shadow-xl transition-all group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                        <Receipt size={24} />
                      </div>
                      <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${receipt.status === 'pago' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'
                        }`}>
                        {receipt.status}
                      </span>
                    </div>
                    <h4 className="font-black text-slate-800 text-lg leading-tight mb-1 truncate">{receipt.producerName}</h4>
                    <p className="text-xs font-bold text-slate-400 mb-4">{formatDate(receipt.date)}</p>

                    <div className="flex items-center justify-between py-4 border-t border-slate-50">
                      <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Valor Total</p>
                        <p className="text-xl font-black text-slate-800">{receipt.totalAmount.toLocaleString()} CVE</p>
                      </div>
                      <button
                        onClick={() => setViewingReceipt(receipt)}
                        className="p-3 bg-slate-50 text-slate-400 rounded-xl hover:bg-blue-600 hover:text-white transition-all"
                      >
                        <ChevronRight size={20} />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Esquerda: Catálogo de Serviços */}
            <div className="lg:col-span-8 space-y-8">
              <div className="space-y-6">
                <div className="flex items-center gap-2 bg-slate-100/50 p-2 rounded-2xl w-fit">
                  {(['manejo', 'individual', 'pacotes', 'planos'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                        }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                <AnimatePresence mode="wait">
                  {activeTab === 'manejo' ? (
                    <motion.div key="manejo" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                      <section className="bg-white rounded-[2.5rem] p-8 shadow-sm border border-slate-100">
                        <div className="flex items-center gap-3 mb-8">
                          <div className="p-3 bg-blue-600 text-white rounded-2xl">
                            <Users size={24} />
                          </div>
                          <h3 className="text-xl font-black text-slate-800 italic uppercase tracking-tight">Atendimento Direto</h3>
                        </div>

                        <div className="grid grid-cols-1 gap-8">
                          <div className="space-y-3">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">1. Selecionar Produtor</label>
                            <div className="relative group">
                              <select
                                className="w-full px-6 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50 outline-none font-bold text-slate-700 transition-all focus:border-blue-600 focus:bg-white appearance-none cursor-pointer"
                                value={selectedProducerId}
                                onChange={(e) => {
                                  setSelectedProducerId(e.target.value);
                                  setSelectedSowIds([]);
                                  setSelectedPigletIds([]);
                                }}
                              >
                                <option value="">Escolha um produtor...</option>
                                {producers.map(p => (
                                  <option key={p.id} value={p.id}>{p.name} - {p.farmName || 'Sem nome da fazenda'}</option>
                                ))}
                              </select>
                              <Search className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" size={20} />
                            </div>
                          </div>

                          {selectedProducer && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-slate-50">
                              <div className="space-y-4">
                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">2. Selecionar Matriz</label>
                                <div className="grid grid-cols-1 gap-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                  {availableLitters.length === 0 ? (
                                    <p className="text-xs font-bold text-slate-400 p-4 bg-slate-50 rounded-2xl">Nenhuma matriz encontrada no plantel.</p>
                                  ) : (
                                    availableLitters.map(sow => {
                                      const isSowSelected = selectedSowIds.includes(sow.sowId);
                                      return (
                                        <button
                                          key={sow.sowId}
                                          onClick={() => {
                                            if (isSowSelected) {
                                              setSelectedSowIds(selectedSowIds.filter(id => id !== sow.sowId));
                                              setSelectedPigletIds(selectedPigletIds.filter(pid => !sow.piglets.some(p => p.id === pid)));
                                            } else {
                                              setSelectedSowIds([...selectedSowIds, sow.sowId]);
                                              setSelectedPigletIds([...selectedPigletIds, ...sow.piglets.map(p => p.id)]);
                                            }
                                          }}
                                          className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left ${isSowSelected
                                            ? 'border-blue-600 bg-blue-50 focus:ring-2 focus:ring-blue-600'
                                            : 'border-slate-100 bg-white hover:border-blue-200'
                                            }`}
                                        >
                                          <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${isSowSelected ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-400'
                                              }`}>
                                              <PiggyBank size={18} />
                                            </div>
                                            <div>
                                              <p className="font-black text-slate-800 text-sm">#{sow.sowId}</p>
                                              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">
                                                {sow.breed} • {sow.category}
                                              </p>
                                              <p className="text-[8px] font-black text-blue-600 uppercase tracking-widest mt-1">
                                                Dossiê Técnico
                                              </p>
                                            </div>
                                          </div>
                                          <div className="text-right">
                                            <p className="text-[10px] font-black text-slate-700">{sow.count} Leitões</p>
                                            {sow.date && <p className="text-[8px] font-bold text-slate-400">{formatDate(sow.date)}</p>}
                                          </div>
                                        </button>
                                      );
                                    })
                                  )}
                                </div>
                              </div>

                              <div className="space-y-4">
                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">3. Selecionar Leitões</label>
                                {selectedSowsLitters.length > 0 ? (
                                  <div className="space-y-4">
                                    <div className="flex items-center justify-between px-2">
                                      <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">
                                        {selectedPigletIds.length} selecionados
                                      </span>
                                      <button
                                        onClick={() => {
                                          const allCurrentPiglets = selectedSowsLitters.flatMap(l => l.piglets.map(p => p.id));
                                          if (selectedPigletIds.length === allCurrentPiglets.length) {
                                            setSelectedPigletIds([]);
                                          } else {
                                            setSelectedPigletIds(allCurrentPiglets);
                                          }
                                        }}
                                        className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-blue-600"
                                      >
                                        {selectedPigletIds.length === selectedSowsLitters.flatMap(l => l.piglets).length ? 'Desmarcar Todos' : 'Selecionar Todos'}
                                      </button>
                                    </div>
                                    <div className="grid grid-cols-1 gap-6 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                                      {selectedSowsLitters.map(litter => (
                                        <div key={litter.sowId} className="space-y-2">
                                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">Matriz #{litter.sowId}</p>
                                          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                                            {litter.piglets.map((p, idx) => {
                                              const isSelected = selectedPigletIds.includes(p.id);
                                              return (
                                                <button
                                                  key={p.id}
                                                  onClick={() => {
                                                    if (isSelected) {
                                                      setSelectedPigletIds(selectedPigletIds.filter(id => id !== p.id));
                                                    } else {
                                                      setSelectedPigletIds([...selectedPigletIds, p.id]);
                                                    }
                                                  }}
                                                  className={`aspect-square flex flex-col items-center justify-center rounded-xl border-2 transition-all ${isSelected
                                                    ? 'border-blue-600 bg-blue-600 text-white shadow-lg shadow-blue-200'
                                                    : 'border-slate-100 bg-white hover:border-blue-200'
                                                    }`}
                                                >
                                                  <Baby size={16} className="mb-1" />
                                                  <span className="text-[10px] font-black">{idx + 1}</span>
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="h-[250px] flex flex-col items-center justify-center text-center p-8 bg-slate-50/50 rounded-3xl border-2 border-dashed border-slate-100 opacity-40">
                                    <Baby size={32} className="mb-3" />
                                    <p className="text-[10px] font-black uppercase tracking-widest">Selecione matrizes para ver os leitões</p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {selectedPigletIds.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="pt-8 border-t border-slate-50"
                            >
                              <div className="flex items-center justify-between mb-6">
                                <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">4. O que foi feito com {selectedPigletIds.length === selectedSowsLitters.flatMap(l => l.piglets).length ? 'todas as leitegadas' : `${selectedPigletIds.length} leitões`}?</label>
                                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                                  <button
                                    onClick={() => setInterventionCategory('individual')}
                                    className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${interventionCategory === 'individual' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                                      }`}
                                  >
                                    Individual
                                  </button>
                                  <button
                                    onClick={() => setInterventionCategory('pacote')}
                                    className={`px-4 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${interventionCategory === 'pacote' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
                                      }`}
                                  >
                                    Pacotes
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                {(interventionCategory === 'individual' ? SERVICES : PACKAGES).map(service => (
                                  <button
                                    key={service.id}
                                    onClick={() => addIntervention(service as any)}
                                    className="flex flex-col items-center gap-3 p-5 rounded-3xl bg-white border-2 border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all group relative overflow-hidden"
                                  >
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-all">
                                      {service.category === 'pacote' ? <CheckCircle2 size={20} /> : <Activity size={20} />}
                                    </div>
                                      <div className="text-center">
                                        <p className="text-[10px] font-black text-slate-800 uppercase leading-tight line-clamp-2 min-h-[20px]">{service.description}</p>
                                        <p className="text-[8px] font-bold text-slate-400 mt-2">
                                          {service.price} CVE/un • Total:
                                          <span className="text-blue-600 ml-1">{(service.price * selectedPigletIds.length).toLocaleString()} CVE</span>
                                        </p>
                                      </div>
                                  </button>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </div>
                      </section>
                    </motion.div>
                  ) : activeTab === 'individual' ? (
                    <motion.div key="individual" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {SERVICES.map(service => (
                        <button
                          key={service.id}
                          onClick={() => addItem(service)}
                          className="flex items-center justify-between p-5 rounded-3xl bg-white border border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all group"
                        >
                          <div>
                            <p className="font-black text-slate-800 text-sm">{service.description}</p>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{service.price} CVE / {service.unit}</p>
                          </div>
                          <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-300 group-hover:bg-blue-600 group-hover:text-white transition-all">
                            <Plus size={18} />
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  ) : activeTab === 'pacotes' ? (
                    <motion.div key="pacotes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {PACKAGES.map(pkg => (
                        <button
                          key={pkg.id}
                          onClick={() => addItem(pkg)}
                          className="p-6 rounded-[2rem] bg-gradient-to-br from-indigo-600 to-blue-700 text-white shadow-lg hover:scale-[1.02] transition-all text-left group"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
                              <CheckCircle2 size={24} />
                            </div>
                            <span className="text-[10px] font-black border border-white/20 px-3 py-1 rounded-full uppercase">Melhor Oferta</span>
                          </div>
                          <p className="font-black text-lg mb-1">{pkg.description}</p>
                          <p className="text-sm font-bold opacity-80">{pkg.price} CVE / {pkg.unit}</p>
                        </button>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div key="planos" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                      {PLANS.map(plano => (
                        <button
                          key={plano.id}
                          onClick={() => addItem(plano)}
                          className="w-full flex items-center justify-between p-6 rounded-3xl bg-white border-2 border-emerald-50 hover:border-emerald-500 hover:bg-emerald-50 transition-all group"
                        >
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-white transition-all">
                              <CreditCard size={24} />
                            </div>
                            <div className="text-left">
                              <p className="font-black text-slate-800 tracking-tight">{plano.description}</p>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Suporte Mensal Progene</p>
                            </div>
                          </div>
                          <p className="text-xl font-black text-emerald-600">{plano.price.toLocaleString()} CVE</p>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Direita: Resumo e Carrinho */}
            <div className="lg:col-span-4 space-y-6">
              <section className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 flex flex-col min-h-[500px] sticky top-8">
                <div className="flex items-center gap-3 mb-8">
                  <div className="p-3 bg-slate-100 text-slate-800 rounded-2xl">
                    <PiggyBank size={24} />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-800 italic uppercase tracking-tight">Calculadora</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Resumo automático do faturamento</p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-4 max-h-[300px] pr-2 custom-scrollbar">
                  {items.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center opacity-30">
                      <Receipt size={48} className="mb-4" />
                      <p className="text-xs font-black uppercase tracking-widest">Selecione serviços</p>
                    </div>
                  ) : (
                    items.map(item => (
                      <div key={item.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100 group">
                        <div className="flex justify-between items-start mb-2">
                          <p className="text-xs font-black text-slate-700 uppercase leading-tight flex-1">{item.description}</p>
                          <button onClick={() => removeItem(item.id)} className="text-slate-300 hover:text-rose-500 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400"
                            >-</button>
                            <span className="text-xs font-black text-slate-700 w-6 text-center">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-400"
                            >+</button>
                          </div>
                          <p className="text-sm font-black text-blue-600">{item.total.toLocaleString()} CVE</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-6 border-t border-slate-100 space-y-4">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                      <Truck size={12} /> Custo de Transporte (CVE)
                    </label>
                    <input
                      type="number"
                      className="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 font-black text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                      value={transportCost}
                      onChange={(e) => setTransportCost(Number(e.target.value))}
                      placeholder="0" />
                  </div>

                  <div className="p-6 bg-slate-900 rounded-3xl text-white shadow-lg">
                    <div className="flex justify-between items-center opacity-60 mb-1">
                      <span className="text-[10px] font-black uppercase tracking-widest">Total Geral</span>
                      <span className="text-[10px] font-black uppercase tracking-widest">{items.length} itens</span>
                    </div>
                    <div className="flex justify-between items-end">
                      <span className="text-3xl font-black italic tracking-tighter">{totalAmount.toLocaleString()}</span>
                      <span className="text-xs font-black mb-1.5 opacity-60">CVE</span>
                    </div>
                  </div>

                  <button
                    onClick={handleSaveReceipt}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-5 rounded-3xl transition-all shadow-xl shadow-blue-600/20 flex items-center justify-center gap-3 active:scale-95"
                  >
                    <Save size={20} />
                    Gerar Recibo Completo
                  </button>
                </div>
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Importação de Leitões */}
      <AnimatePresence>
        {showImportModal && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[2.5rem] shadow-2xl max-w-lg w-full p-8"
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h3 className="text-2xl font-black text-slate-800 tracking-tight italic uppercase">Importar Leitões</h3>
                  <p className="text-slate-500 font-medium">Selecione as leitegadas para aplicar o serviço</p>
                </div>
                <button onClick={() => setShowImportModal(false)} className="p-2 hover:bg-slate-50 rounded-xl text-slate-300">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {availableLitters.length === 0 ? (
                  <p className="py-12 text-center text-slate-400 font-bold">Nenhuma leitegada recente encontrada para este produtor.</p>
                ) : (
                  availableLitters.map((litter, idx) => (
                    <button
                      key={idx}
                      onClick={() => confirmImport([litter])}
                      className="w-full flex items-center justify-between p-5 rounded-2xl bg-slate-50 border border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all text-left"
                    >
                      <div>
                        <p className="font-black text-slate-700">Matriz #{litter.sowId}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{litter.count} Leitões vivos • {litter.breed}</p>
                      </div>
                      <ChevronRight size={18} className="text-slate-300" />
                    </button>
                  ))
                )}
              </div>

              {availableLitters.length > 0 && (
                <button
                  onClick={() => confirmImport(availableLitters)}
                  className="w-full mt-6 bg-[#0f172a] hover:bg-slate-800 text-white font-black py-4 rounded-2xl transition-all flex items-center justify-center gap-2"
                >
                  Importar Todas ({availableLitters.length})
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de Visualização de Recibo / Impressão */}
      <AnimatePresence>
        {viewingReceipt && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md overflow-y-auto pt-24 pb-24">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[3rem] shadow-2xl max-w-2xl w-full relative h-auto"
            >
              {/* Receipt Content to Print */}
              <div id="receipt-print" className="p-12 print:p-0">
                <div className="flex justify-between items-start mb-12">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-cyan-400 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                      <PiggyBank className="text-white" size={32} />
                    </div>
                    <div>
                      <h1 className="text-3xl font-black tracking-tighter italic uppercase text-slate-900 leading-none">Progene</h1>
                      <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mt-1">Sociedade Unipessoal, Lda</p>
                      <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter mt-1">Equipamentos, Genética e Nutrição de Alta Performance</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-slate-900 uppercase italic">Recibo nº {viewingReceipt.id}</p>
                    <p className="text-xs font-bold text-slate-400 mt-1">{formatDate(viewingReceipt.date)}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8 mb-12 py-8 border-y border-slate-100 italic">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 px-1 border-l-2 border-blue-600">Cliente / Produtor</p>
                    <p className="text-lg font-black text-slate-800">{viewingReceipt.producerName}</p>
                    <p className="text-xs font-medium text-slate-500 mt-1">
                      {producers.find(p => p.id === viewingReceipt.producerId)?.location}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2 pr-1 border-r-2 border-blue-600 inline-block">Suporte & Assistência Técnica PROGENE</p>
                    <p className="text-sm font-bold text-slate-600 italic uppercase">Melhoramento Genético Animal</p>
                    <p className="text-[10px] font-black text-slate-900 mt-1">NIF: 293895392</p>
                    <p className="text-[10px] font-medium text-slate-500 mt-1">Fazenda, prédio farmácia 1º andar</p>
                    <p className="text-[10px] font-bold text-blue-600 mt-1">3564551 / 5826085 | progene.comercial@besafegroup.cv</p>
                  </div>
                </div>

                <table className="w-full mb-12">
                  <thead>
                    <tr className="border-b border-slate-100 text-[9px] font-black text-slate-400 uppercase tracking-widest italic">
                      <th className="text-left pb-4">Descrição do Serviço</th>
                      <th className="text-center pb-4">Qtd</th>
                      <th className="text-right pb-4">Preço Unit.</th>
                      <th className="text-right pb-4">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {viewingReceipt.items.map((item, idx) => (
                      <tr key={idx} className="group">
                        <td className="py-4 font-black text-slate-700 text-xs italic">{item.description}</td>
                        <td className="py-4 text-center font-bold text-slate-500 text-xs">{item.quantity}</td>
                        <td className="py-4 text-right font-bold text-slate-500 text-xs">{item.price.toLocaleString()} CVE</td>
                        <td className="py-4 text-right font-black text-slate-900 text-xs">{item.total.toLocaleString()} CVE</td>
                      </tr>
                    ))}
                    {viewingReceipt.transportCost > 0 && (
                      <tr>
                        <td className="py-4 font-black text-slate-400 text-xs italic">Custo de Deslocação / Transporte</td>
                        <td className="py-4 text-center font-bold text-slate-400 text-xs">1</td>
                        <td className="py-4 text-right font-bold text-slate-400 text-xs">{viewingReceipt.transportCost.toLocaleString()} CVE</td>
                        <td className="py-4 text-right font-black text-slate-400 text-xs">{viewingReceipt.transportCost.toLocaleString()} CVE</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                <div className="flex justify-end pt-8 border-t-2 border-slate-900">
                  <div className="w-full max-w-[280px] space-y-3">
                    <div className="flex justify-between items-center opacity-60">
                      <span className="text-[10px] font-black uppercase tracking-widest">Subtotal</span>
                      <span className="text-xs font-bold">{(viewingReceipt.totalAmount - viewingReceipt.transportCost).toLocaleString()} CVE</span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-50">
                      <span className={`text-xs font-black uppercase tracking-tighter ${viewingReceipt.status === 'pago' ? 'text-emerald-600' : 'text-blue-600'}`}>
                        {viewingReceipt.status === 'pago' ? 'Total Pago' : 'Total a Pagar'}
                      </span>
                      <span className="text-2xl font-black italic text-slate-900">{viewingReceipt.totalAmount.toLocaleString()} CVE</span>
                    </div>
                  </div>
                </div>

                <div className="mt-16 flex justify-between items-center text-[10px] font-bold text-slate-300 uppercase tracking-widest italic">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={12} className="text-emerald-500" />
                    <span>Documento processado por computador</span>
                  </div>
                  <p>OBRIGADO PELA PREFERÊNCIA</p>
                </div>
              </div>

              {/* Actions */}
              <div className="p-8 bg-slate-50 rounded-b-[3rem] flex flex-wrap gap-3 justify-center">
                <button
                  onClick={() => setViewingReceipt(null)}
                  className="px-6 py-3 bg-white text-slate-400 border border-slate-200 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:text-slate-600 transition-all"
                >
                  Fechar
                </button>
                <button
                  onClick={() => deleteServiceReceipt(viewingReceipt.id)}
                  className="px-6 py-3 bg-rose-50 text-rose-500 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-rose-500 hover:text-white transition-all shadow-sm"
                >
                  <Trash2 size={16} className="inline mr-2" /> Excluir
                </button>
                <button
                  onClick={() => toggleReceiptStatus(viewingReceipt)}
                  className={`px-6 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all shadow-sm ${viewingReceipt.status === 'pago'
                    ? 'bg-amber-50 text-amber-600 hover:bg-amber-100'
                    : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                    }`}
                >
                  {viewingReceipt.status === 'pago' ? 'Marcar como Pendente' : 'Marcar como Pago'}
                </button>
                <button
                  onClick={() => printReceipt(viewingReceipt)}
                  className="px-6 py-3 bg-white text-slate-700 border border-slate-200 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:border-blue-600 hover:text-blue-600 transition-all shadow-sm active:scale-95"
                >
                  <Printer size={16} className="inline mr-2" /> Imprimir
                </button>
                <button
                  onClick={() => generateServiceReceiptPDF(viewingReceipt, producers)}
                  className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95"
                >
                  <Download size={16} className="inline mr-2" /> Baixar PDF
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default BillingModule;
