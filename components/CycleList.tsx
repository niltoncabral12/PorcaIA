
import React, { useState } from 'react';
import { ReproductiveCycle, ReceiptData, AppSettings } from '../types';
import { formatDate, calculateEndHormoneDate } from '../utils/dateHelpers';
import { motion, AnimatePresence } from 'framer-motion';
import { parseISO } from 'date-fns';
import {
  Trash2,
  Edit,
  Calendar,
  MapPin,
  User,
  Tag,
  FileText,
  Search,
  X,
  ClipboardList,
  Receipt,
  Settings,
  Calculator,
  Phone,
  ArrowRight,
  Sparkles
} from 'lucide-react';
import ReportGenerator from './ReportGenerator';
import ReceiptGenerator from './ReceiptGenerator';

import { useApp } from '../context/AppContext';

interface Props {
  cycles?: ReproductiveCycle[];
  onDelete: (id: string) => void;
  onEdit: (cycle: ReproductiveCycle) => void;
  title?: string;
  showAll?: boolean;
}

type TabType = 'detalhes' | 'recibo' | 'acoes';

const CycleList: React.FC<Props> = ({ cycles: propsCycles, onDelete, onEdit, title, showAll }) => {
  const { state, updateCycleInState } = useApp();
  const { settings, activeProducerId } = state;
  const onUpdate = updateCycleInState;

  const cycles = React.useMemo(() => {
    if (propsCycles) return propsCycles;
    if (activeProducerId && !showAll) {
      return state.cycles.filter(c => c.producerId === activeProducerId);
    }
    return state.cycles;
  }, [propsCycles, state.cycles, activeProducerId, showAll]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCycle, setSelectedCycle] = useState<ReproductiveCycle | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('detalhes');

  const [receiptForm, setReceiptForm] = useState<ReceiptData>({
    hormone: { quantity: 1, unitPrice: 0 },
    semen: { quantity: 0, unitPrice: 0 },
    procedureIA: { quantity: 1, unitPrice: 0 },
    transport: { quantity: 1, unitPrice: 0 },
    labor: { quantity: 1, unitPrice: 0 },
    boarBreedObs: '',
    locationAndDate: '',
    observations: ''
  });

  const filteredCycles = cycles.filter(cycle => {
    const searchLower = searchTerm.toLowerCase();
    return (
      cycle.property.ownerName.toLowerCase().includes(searchLower) ||
      cycle.property.location.toLowerCase().includes(searchLower) ||
      cycle.id.includes(searchLower)
    );
  });

  const getSemenPriceByBreed = (breed: string) => {
    const maternalBreeds = ['Large White', 'Landrace'];
    const isMaternal = maternalBreeds.some(b => breed === b);
    return isMaternal ? settings.pricing.semenMaternal : settings.pricing.semenFinalizador;
  };

  const handleOpenDetail = (cycle: ReproductiveCycle) => {
    setActiveTab('detalhes');

    const breedsUsage = (cycle.sows || []).reduce((acc, sow) => {
      const breed = sow.boarBreed || settings.boarBreeds[0];
      acc[breed] = (acc[breed] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const semenItems = Object.entries(breedsUsage).map(([breed, count]) => ({
      breed,
      quantity: count,
      unitPrice: getSemenPriceByBreed(breed)
    }));

    const defaultBoarBreed = cycle.sows[0]?.boarBreed || settings.boarBreeds[0];

    const currentReceipt = cycle.receipt || {
      hormone: { quantity: cycle.sows.length, unitPrice: settings.pricing.hormonePerSow },
      semen: { quantity: cycle.sows.length, unitPrice: getSemenPriceByBreed(defaultBoarBreed) },
      semenItems: semenItems,
      procedureIA: { quantity: 1, unitPrice: 0 },
      transport: { quantity: 1, unitPrice: 0 },
      labor: { quantity: 1, unitPrice: settings.pricing.laborPerService },
      boarBreedObs: defaultBoarBreed,
      locationAndDate: `${cycle.property.location}, ${formatDate(new Date())}`
    };

    // Migração automática de recibos antigos para novo formato se necessário
    if (!currentReceipt.semenItems || currentReceipt.semenItems.length === 0) {
      currentReceipt.semenItems = semenItems;
    }

    const cycleWithReceipt = { ...cycle, receipt: currentReceipt };
    setSelectedCycle(cycleWithReceipt);
    setReceiptForm(currentReceipt);

    if (!cycle.receipt && onUpdate) {
      onUpdate(cycleWithReceipt);
    }
  };

  const handleCloseDetail = () => setSelectedCycle(null);

  const handleEditFromDetail = () => {
    if (selectedCycle) {
      onEdit(selectedCycle);
      handleCloseDetail();
    }
  };

  const handleDeleteFromDetail = () => {
    if (selectedCycle) {
      onDelete(selectedCycle.id);
      handleCloseDetail();
    }
  };

  const updateReceipt = (updatedData: Partial<ReceiptData>) => {
    const newReceipt = { ...receiptForm, ...updatedData };

    if (updatedData.boarBreedObs) {
      const newPrice = getSemenPriceByBreed(updatedData.boarBreedObs);
      newReceipt.semen = { ...newReceipt.semen, unitPrice: newPrice };
    }

    setReceiptForm(newReceipt);

    if (selectedCycle) {
      const updatedCycle = { ...selectedCycle, receipt: newReceipt };
      setSelectedCycle(updatedCycle);
      if (onUpdate) {
        onUpdate(updatedCycle);
      }
    }
  };

  const calculateTotal = () => {
    if (!receiptForm) return 0;
    const h = (receiptForm.hormone?.quantity || 0) * (receiptForm.hormone?.unitPrice || 0);

    let s = 0;
    if (receiptForm.semenItems && receiptForm.semenItems.length > 0) {
      s = receiptForm.semenItems.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);
    } else {
      s = (receiptForm.semen?.quantity || 0) * (receiptForm.semen?.unitPrice || 0);
    }

    const p = (receiptForm.procedureIA?.quantity || 0) * (receiptForm.procedureIA?.unitPrice || 0);
    const t = receiptForm.transport?.unitPrice || 0;
    const l = receiptForm.labor?.unitPrice || 0;
    return h + s + p + t + l;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {title && (
          <h3 className="text-xl font-black text-slate-800 flex items-center gap-2 tracking-tight italic">
            <Calendar className="text-blue-600" size={22} /> {title}
          </h3>
        )}

        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="text-slate-400" size={18} />
          </div>
          <input
            type="text"
            className="w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-blue-600 outline-none transition-all shadow-sm"
            placeholder="Procurar por produtor, local ou ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 content-visibility-auto optimize-gpu">
        <AnimatePresence mode="popLayout">
          {filteredCycles.map((cycle, index) => (
            <motion.div
              key={cycle.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => handleOpenDetail(cycle)}
              className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 hover:border-blue-400 hover:shadow-xl hover:shadow-blue-500/5 cursor-pointer transition-all flex flex-col md:flex-row md:items-center gap-6 group relative overflow-hidden"
            >
              <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="flex-1 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="bg-slate-100 text-slate-500 text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider">ID: {cycle.id.slice(-6)}</span>
                  <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">{cycle.hormoneType}</span>
                </div>
                <h4 className="text-xl font-black text-slate-800 group-hover:text-blue-700 transition-colors tracking-tight">{cycle.property.ownerName}</h4>
                <div className="flex items-center gap-4">
                  <p className="text-xs text-slate-500 font-bold flex items-center gap-1.5"><MapPin size={14} className="text-slate-400" /> {cycle.property.location}</p>
                  <div className="flex flex-wrap gap-1 items-center">
                    <p className="text-xs text-slate-500 font-bold flex items-center gap-1.5 mr-2"><Tag size={14} className="text-slate-400" /> {cycle.sows.length} Matrizes:</p>
                    {cycle.sows.map(s => (
                      <span key={s.id} className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-black border border-slate-200/50">
                        #{s.id}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 md:border-l border-slate-100 md:pl-8">
                <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                  <ArrowRight size={20} />
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {selectedCycle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/80 backdrop-blur-xl z-[100] flex items-center justify-center p-0 md:p-6"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-5xl h-full md:h-auto md:max-h-[92vh] md:rounded-[3rem] shadow-2xl overflow-hidden flex flex-col"
            >
              <header className="bg-[#0f172a] text-white p-8 md:p-10 relative">
                <button onClick={handleCloseDetail} className="absolute top-8 right-8 p-2.5 bg-white/10 hover:bg-white/20 rounded-2xl transition-all"><X size={24} /></button>
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                      <Sparkles size={24} />
                    </div>
                    <span className="text-[11px] font-black text-blue-400 uppercase tracking-[0.2em]">PROGENE GESTÃO REPRODUTIVA</span>
                  </div>
                  <h2 className="text-4xl font-black tracking-tight">{selectedCycle.property.ownerName}</h2>

                  <div className="flex gap-1.5 mt-6 bg-white/5 p-1.5 rounded-2xl w-fit border border-white/5">
                    <TabButton active={activeTab === 'detalhes'} onClick={() => setActiveTab('detalhes')} icon={<ClipboardList size={18} />} label="DETALHES" />
                    <TabButton active={activeTab === 'recibo'} onClick={() => setActiveTab('recibo')} icon={<Receipt size={18} />} label="RECIBO" />
                    <TabButton active={activeTab === 'acoes'} onClick={() => setActiveTab('acoes')} icon={<Settings size={18} />} label="GESTÃO" />
                  </div>
                </div>
              </header>

              <div className="flex-1 overflow-y-auto p-8 md:p-12 optimize-gpu">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    {activeTab === 'detalhes' && (
                      <div className="space-y-12">
                        <section className="space-y-6">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                            <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3 tracking-tight italic uppercase">
                              <MapPin className="text-blue-600" size={24} /> 1. Propriedade
                            </h3>
                            <ReportGenerator cycle={selectedCycle} />
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <InfoCard label="Responsável" value={selectedCycle.property.ownerName} icon={<User size={16} />} />
                            <InfoCard label="Contato" value={selectedCycle.property.contact} icon={<Phone size={16} />} />
                            <InfoCard label="Localização" value={selectedCycle.property.location} icon={<MapPin size={16} />} />
                          </div>
                        </section>

                        <section className="space-y-6">
                          <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3 border-b border-slate-100 pb-4 tracking-tight italic uppercase">
                            <Calendar className="text-blue-600" size={24} /> 2. Manejo
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                            <StatusCard label="Hormônio" value={selectedCycle.hormoneType} variant="blue" />
                            <StatusCard label="Início Sincro." value={formatDate(selectedCycle.startDate)} variant="slate" />
                            <StatusCard 
                              label="Fim Hormônio (D18)" 
                              value={formatDate(calculateEndHormoneDate(typeof selectedCycle.startDate === 'string' ? parseISO(selectedCycle.startDate) : selectedCycle.startDate))} 
                              variant="violet" 
                            />
                            <StatusCard label="Inseminação" value={formatDate(selectedCycle.inseminationDate)} variant="emerald" />
                            <StatusCard label="Previsão Parto" value={formatDate(selectedCycle.dueDate)} variant="amber" />
                          </div>
                        </section>

                        <section className="space-y-6">
                          <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3 border-b border-slate-100 pb-4 tracking-tight italic uppercase">
                            <Tag className="text-blue-600" size={24} /> 3. Matrizes ({selectedCycle.sows.length})
                          </h3>
                          <div className="bg-white border border-slate-200 rounded-[2rem] overflow-hidden shadow-sm">
                            <table className="w-full text-left">
                              <thead className="bg-slate-50 border-b border-slate-100">
                                <tr>
                                  <th className="py-5 px-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Brinco</th>
                                  <th className="py-5 px-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Raça</th>
                                  <th className="py-5 px-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Categoria</th>
                                  <th className="py-5 px-8 text-[11px] font-black text-slate-400 uppercase tracking-widest">Macho</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-50">
                                {selectedCycle.sows.map((sow, idx) => (
                                  <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="py-5 px-8 font-black text-slate-800">{sow.id}</td>
                                    <td className="py-5 px-8 text-sm font-bold text-slate-600">{sow.breed}</td>
                                    <td className="py-5 px-8">
                                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${sow.category === 'Nulípara' ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                                        {sow.category}
                                      </span>
                                    </td>
                                    <td className="py-5 px-8 text-sm font-bold text-slate-600">{sow.boarBreed || '-'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </section>

                        {selectedCycle.semenTraceability && (
                          <section className="space-y-6">
                            <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3 border-b border-slate-100 pb-4 tracking-tight italic uppercase">
                              <Sparkles className="text-blue-600" size={24} /> 4. Rastreabilidade do Sémen
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                              <InfoCard label="Empresa" value={selectedCycle.semenTraceability.companyName || '-'} icon={<User size={16} />} />
                              <InfoCard label="ID Varrasco" value={selectedCycle.semenTraceability.boarId || '-'} icon={<Tag size={16} />} />
                              <InfoCard label="Lote" value={selectedCycle.semenTraceability.batch || '-'} icon={<ClipboardList size={16} />} />
                              <InfoCard label="Data Recolha" value={selectedCycle.semenTraceability.collectionDate ? formatDate(selectedCycle.semenTraceability.collectionDate) : '-'} icon={<Calendar size={16} />} />
                              <InfoCard label="Data Utilidade" value={selectedCycle.semenTraceability.utilityDate ? formatDate(selectedCycle.semenTraceability.utilityDate) : '-'} icon={<Calendar size={16} />} />
                            </div>
                          </section>
                        )}

                        <section className="space-y-6">
                          <h3 className="text-2xl font-black text-slate-800 flex items-center gap-3 border-b border-slate-100 pb-4 tracking-tight italic uppercase">
                            <FileText className="text-blue-600" size={24} /> {selectedCycle.semenTraceability ? '5' : '4'}. Observações
                          </h3>
                          <div className="bg-slate-50 p-8 rounded-[2rem] border border-slate-100 min-h-[120px]">
                            <p className="text-slate-600 text-sm font-medium whitespace-pre-wrap leading-relaxed">
                              {selectedCycle.observations || "Nenhuma observação registrada para este ciclo."}
                            </p>
                          </div>
                        </section>
                      </div>
                    )}

                    {activeTab === 'recibo' && (
                      <div className="space-y-10">
                        <div className="flex items-center justify-between">
                          <h3 className="text-3xl font-black text-slate-800 flex items-center gap-3 tracking-tight italic uppercase">
                            <Calculator className="text-blue-600" /> Recibo CVE
                          </h3>
                          <ReceiptGenerator cycle={selectedCycle} />
                        </div>

                        <div className="bg-white border border-slate-200 rounded-[2.5rem] overflow-hidden shadow-sm">
                          <table className="w-full">
                            <thead className="bg-slate-50 border-b border-slate-100">
                              <tr className="text-left text-[11px] font-black text-slate-500 uppercase tracking-widest">
                                <th className="py-6 px-10">Item de Serviço</th>
                                <th className="py-6 px-10 text-center">Qtd</th>
                                <th className="py-6 px-10 text-right">Preço Unit.</th>
                                <th className="py-6 px-10 text-right">Subtotal</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                              <ReceiptRow
                                label={`Hormônio (${selectedCycle.hormoneType})`}
                                sublabel="Protocolo sincronização"
                                quantity={receiptForm.hormone.quantity}
                                unitPrice={receiptForm.hormone.unitPrice}
                                onUpdate={(q: number, p: number) => updateReceipt({ hormone: { quantity: q, unitPrice: p } })}
                              />
                              {receiptForm.semenItems && receiptForm.semenItems.length > 0 ? (
                                receiptForm.semenItems.map((item, idx) => (
                                  <ReceiptRow
                                    key={`semen-${idx}`}
                                    label={`Sémen: ${item.breed}`}
                                    sublabel="Genética selecionada (2 doses/animal)"
                                    quantity={item.quantity}
                                    unitPrice={item.unitPrice}
                                    onUpdate={(q: number, p: number) => {
                                      const newItems = [...(receiptForm.semenItems || [])];
                                      newItems[idx] = { ...item, quantity: q, unitPrice: p };
                                      updateReceipt({ semenItems: newItems });
                                    }}
                                  />
                                ))
                              ) : (
                                <ReceiptRow
                                  label="Sémen (2 doses/animal)"
                                  sublabel="Genética selecionada"
                                  quantity={receiptForm.semen.quantity}
                                  unitPrice={receiptForm.semen.unitPrice}
                                  onUpdate={(q: number, p: number) => updateReceipt({ semen: { quantity: q, unitPrice: p } })}
                                />
                              )}
                              <ReceiptRow
                                label="Mão de obra"
                                sublabel="Taxa de serviço Progene"
                                quantity={1}
                                unitPrice={receiptForm.labor.unitPrice}
                                onUpdate={(q: number, p: number) => updateReceipt({ labor: { quantity: q, unitPrice: p } })}
                                hideQuantity
                              />
                              <ReceiptRow
                                label="Transporte"
                                sublabel="Deslocação técnica"
                                quantity={1}
                                unitPrice={receiptForm.transport.unitPrice}
                                onUpdate={(q: number, p: number) => updateReceipt({ transport: { quantity: q, unitPrice: p } })}
                                hideQuantity
                              />
                              <tr className="bg-[#0f172a] text-white">
                                <td colSpan={3} className="py-8 px-10 text-right font-black text-xl uppercase tracking-widest">Total Geral</td>
                                <td className="py-8 px-10 text-right font-black text-3xl">{calculateTotal().toLocaleString()} CVE</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-4">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Genética Utilizada</label>
                            <div className="w-full px-8 py-5 bg-slate-100 border border-slate-200 rounded-3xl font-black text-slate-500">
                              {receiptForm.semenItems && receiptForm.semenItems.length > 0 
                                ? receiptForm.semenItems.map(i => i.breed).join(', ')
                                : receiptForm.boarBreedObs || 'N/A'}
                            </div>
                          </div>
                          <div className="space-y-4">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Local e Data</label>
                            <input
                              type="text"
                              className="w-full px-8 py-5 bg-slate-50 border border-slate-200 rounded-3xl font-black text-slate-700 outline-none focus:ring-2 focus:ring-blue-600"
                              value={receiptForm.locationAndDate || ''}
                              onChange={e => updateReceipt({ locationAndDate: e.target.value })}
                            />
                          </div>
                          <div className="space-y-4 md:col-span-2">
                            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Observações Adicionais (Recibo)</label>
                            <textarea
                              className="w-full px-8 py-5 bg-slate-50 border border-slate-200 rounded-3xl font-black text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 min-h-[100px]"
                              placeholder="Notas sobre pagamento, entrega ou detalhes do serviço..."
                              value={receiptForm.observations || ''}
                              onChange={e => updateReceipt({ observations: e.target.value })}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === 'acoes' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <ActionCard
                          title="Editar Ciclo"
                          description="Altere datas, protocolos ou animais deste lote."
                          onClick={handleEditFromDetail}
                          icon={<Edit size={24} />}
                          variant="blue"
                        />
                        <ActionCard
                          title="Remover Registro"
                          description="Apague permanentemente todos os dados deste ciclo."
                          onClick={handleDeleteFromDetail}
                          icon={<Trash2 size={24} />}
                          variant="rose"
                        />
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              <footer className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end">
                <button onClick={handleCloseDetail} className="px-10 py-4 bg-white text-slate-600 border border-slate-200 rounded-2xl font-black hover:bg-slate-100 transition-all uppercase tracking-widest text-xs">FECHAR FICHA</button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const TabButton = ({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2.5 px-8 py-3 rounded-xl text-[11px] font-black transition-all ${active ? 'bg-white text-slate-900 shadow-xl' : 'text-white/50 hover:bg-white/10 hover:text-white'}`}
  >
    {icon} {label}
  </button>
);

const InfoCard = ({ label, value, icon }: { label: string, value: string, icon: React.ReactNode }) => (
  <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">{label}</p>
    <p className="font-bold text-slate-800 flex items-center gap-2.5">{icon} {value}</p>
  </div>
);

const StatusCard = ({ label, value, variant }: { label: string, value: string, variant: 'blue' | 'slate' | 'emerald' | 'amber' | 'violet' }) => {
  const colors = {
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    slate: 'bg-slate-50 text-slate-700 border-slate-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    violet: 'bg-violet-50 text-violet-700 border-violet-100'
  };
  return (
    <div className={`${colors[variant]} p-5 rounded-2xl border`}>
      <p className="text-[10px] font-black opacity-60 uppercase mb-1.5">{label}</p>
      <p className="font-black text-lg tracking-tight">{value}</p>
    </div>
  );
};

const ReceiptRow = ({ label, sublabel, quantity, unitPrice, onUpdate, hideQuantity }: { label: string, sublabel: string, quantity: number, unitPrice: number, onUpdate: (q: number, p: number) => void, hideQuantity?: boolean }) => (
  <tr className="hover:bg-slate-50/50 transition-colors">
    <td className="py-6 px-10">
      <p className="font-black text-slate-800">{label}</p>
      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{sublabel}</p>
    </td>
    <td className="py-6 px-10">
      {!hideQuantity && (
        <input type="number" className="w-20 mx-auto block px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-center font-black outline-none focus:ring-2 focus:ring-blue-600"
          value={quantity} onChange={e => onUpdate(Number(e.target.value) || 0, unitPrice)} />
      )}
      {hideQuantity && <div className="text-center text-slate-300 font-black">-</div>}
    </td>
    <td className="py-6 px-10">
      <input type="number" className="w-32 ml-auto block px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-right font-black outline-none focus:ring-2 focus:ring-blue-600"
        value={unitPrice} onChange={e => onUpdate(quantity, Number(e.target.value) || 0)} />
    </td>
    <td className="py-6 px-10 text-right font-black text-slate-800 text-lg">
      {(quantity * unitPrice).toLocaleString()} CVE
    </td>
  </tr>
);

const ActionCard = ({ title, description, onClick, icon, variant }: { title: string, description: string, onClick: () => void, icon: React.ReactElement, variant: 'blue' | 'rose' }) => {
  const styles = {
    blue: 'bg-blue-50 border-blue-100 text-blue-900 btn:bg-blue-600',
    rose: 'bg-rose-50 border-rose-100 text-rose-900 btn:bg-rose-600'
  };
  return (
    <div className={`${styles[variant].split(' btn:')[0]} p-10 rounded-[3rem] border flex flex-col justify-between h-full`}>
      <div>
        <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-sm mb-6">
          {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: variant === 'blue' ? 'text-blue-600' : 'text-rose-600' })}
        </div>
        <h4 className="text-2xl font-black mb-3">{title}</h4>
        <p className="opacity-70 font-bold text-sm mb-8 leading-relaxed">{description}</p>
      </div>
      <button onClick={onClick} className={`w-full py-5 rounded-2xl font-black text-white transition-all shadow-lg ${variant === 'blue' ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/20'}`}>
        EXECUTAR AÇÃO
      </button>
    </div>
  );
};

export default CycleList;
