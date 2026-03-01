
import React, { useState } from 'react';
import { PropertyInfo, Producer } from '../types';
import { Save, ArrowRight, User, Phone, MapPin, Users, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  initialData: PropertyInfo;
  onSave: (info: PropertyInfo) => void;
  isWizardStep?: boolean;
  producers?: Producer[];
}

const PropertyForm: React.FC<Props> = ({ initialData, onSave, isWizardStep = false, producers = [] }) => {
  const [formData, setFormData] = useState<PropertyInfo>(initialData);
  const [showProducerList, setShowProducerList] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const selectProducer = (producer: Producer) => {
    const info: PropertyInfo = {
      ownerName: producer.name,
      contact: producer.contact,
      location: producer.location
    };
    setFormData(info);
    setShowProducerList(false);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`${!isWizardStep ? 'bg-white rounded-[2.5rem] shadow-sm border border-slate-100 p-8 md:p-10' : ''}`}
    >
      {isWizardStep && producers.length > 0 && (
        <div className="mb-10">
          <button 
            type="button"
            onClick={() => setShowProducerList(!showProducerList)}
            className="w-full p-6 bg-slate-50 border border-slate-100 rounded-[2rem] flex items-center justify-between group hover:border-blue-200 transition-all"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                <Users size={24} />
              </div>
              <div className="text-left">
                <p className="font-black text-slate-800 uppercase tracking-tight italic">Selecionar Produtor Existente</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Escolha um produtor já cadastrado</p>
              </div>
            </div>
            <ChevronRight size={20} className={`text-slate-300 transition-transform ${showProducerList ? 'rotate-90' : ''}`} />
          </button>

          <AnimatePresence>
            {showProducerList && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-4 space-y-2"
              >
                {producers.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectProducer(p)}
                    className="w-full p-4 bg-white border border-slate-50 rounded-2xl flex items-center justify-between hover:bg-blue-50 hover:border-blue-100 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600">
                        <User size={16} />
                      </div>
                      <div className="text-left">
                        <p className="font-bold text-slate-700 text-sm">{p.name}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{p.location}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">Selecionar</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          
          <div className="flex items-center gap-4 my-8">
            <div className="h-px bg-slate-100 flex-1"></div>
            <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Ou cadastre novo</span>
            <div className="h-px bg-slate-100 flex-1"></div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-3">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Nome do Responsável</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-400">
                <User size={18} />
              </div>
              <input
                type="text"
                required
                className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-600 bg-slate-50 font-bold text-slate-700 transition-all outline-none"
                placeholder="Ex: João da Silva"
                value={formData.ownerName}
                onChange={e => setFormData({ ...formData, ownerName: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-3">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Contato (Telefone/Email)</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-400">
                <Phone size={18} />
              </div>
              <input
                type="text"
                required
                className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-600 bg-slate-50 font-bold text-slate-700 transition-all outline-none"
                placeholder="Ex: 3564551"
                value={formData.contact}
                onChange={e => setFormData({ ...formData, contact: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-3 md:col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-2">Localização / Propriedade</label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none text-slate-400">
                <MapPin size={18} />
              </div>
              <input
                type="text"
                required
                className="w-full pl-12 pr-6 py-4 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-600 bg-slate-50 font-bold text-slate-700 transition-all outline-none"
                placeholder="Ex: Fazenda Bela Vista, Setor Rural"
                value={formData.location}
                onChange={e => setFormData({ ...formData, location: e.target.value })}
              />
            </div>
          </div>
        </div>
        <div className="pt-4">
          <button
            type="submit"
            className={`w-full md:w-auto px-10 py-4 rounded-2xl flex items-center justify-center gap-3 transition-all font-black uppercase tracking-widest text-xs shadow-xl ${
              isWizardStep 
              ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/20' 
              : 'bg-[#0f172a] hover:bg-slate-900 text-white shadow-slate-900/20'
            }`}
          >
            {isWizardStep ? (
              <>
                Confirmar e Avançar
                <ArrowRight size={18} />
              </>
            ) : (
              <>
                <Save size={18} />
                Salvar Configurações
              </>
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
};

export default PropertyForm;
