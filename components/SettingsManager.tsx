
import React, { useState } from 'react';
import { AppState, AppSettings } from '../types';
import {
  Save,
  Database,
  Download,
  Upload,
  Trash2,
  FlaskConical,
  Calendar,
  AlertCircle,
  Settings as SettingsIcon,
  ShieldAlert,
  Cloud,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import CatalogSection from './CatalogSection';
import CloudBackup from './CloudBackup';

import { useApp } from '../context/AppContext';

const SettingsManager: React.FC = () => {
  const { state, updateSettings, setState } = useApp();
  const [activeSubTab, setActiveSubTab] = useState<'tecnico' | 'dados'>('tecnico');
  const [localSettings, setLocalSettings] = useState<AppSettings>(state.settings);

  const handleSaveSettings = () => {
    updateSettings(localSettings);
  };

  const removeItem = (listKey: keyof Pick<AppSettings, 'availableHormones' | 'sowBreeds' | 'boarBreeds'>, val: string) => {
    setLocalSettings({
      ...localSettings,
      [listKey]: localSettings[listKey].filter(item => item !== val)
    });
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `progene_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.cycles && json.settings) {
          if (window.confirm('Atenção: Isso substituirá todos os seus dados atuais. Deseja continuar?')) {
            setState(json);
          }
        }
      } catch {
        alert('Erro: Arquivo de backup inválido.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-10">
      {/* Sub-navegação Profissional */}
      <nav className="flex bg-white p-1.5 rounded-[2rem] border border-slate-100 shadow-sm max-w-2xl mx-auto">
        <button
          onClick={() => setActiveSubTab('tecnico')}
          className={`flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-[1.5rem] font-black text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeSubTab === 'tecnico' ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/20' : 'text-slate-400 hover:bg-slate-50'}`}
        >
          <FlaskConical size={18} /> Parâmetros Técnicos
        </button>
        <button
          onClick={() => setActiveSubTab('dados')}
          className={`flex-1 flex items-center justify-center gap-3 px-6 py-4 rounded-[1.5rem] font-black text-xs uppercase tracking-widest transition-all whitespace-nowrap ${activeSubTab === 'dados' ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/20' : 'text-slate-400 hover:bg-slate-50'}`}
        >
          <Database size={18} /> Banco de Dados
        </button>
      </nav>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeSubTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeSubTab === 'tecnico' && (
            <div className="space-y-10">
              {/* Lógica Reprodutiva */}
              <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-10 shadow-sm">
                <h4 className="text-xl font-black text-slate-800 mb-10 flex items-center gap-3 italic uppercase tracking-tight">
                  <Calendar className="text-blue-600" size={24} /> Configuração de Ciclos
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                  <div className="space-y-6">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Período de Gestação (Dias)</label>
                    <div className="flex items-center gap-6">
                      <input
                        type="range" min="110" max="120"
                        className="flex-1 h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        value={localSettings.gestationDays}
                        onChange={e => setLocalSettings({ ...localSettings, gestationDays: parseInt(e.target.value) })}
                      />
                      <span className="bg-blue-50 text-blue-700 px-6 py-2 rounded-2xl font-black text-xl min-w-[5rem] text-center shadow-sm border border-blue-100">
                        {localSettings.gestationDays}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-widest bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <AlertCircle size={14} className="text-blue-500" /> O padrão Progene é 114 dias
                    </div>
                  </div>

                  <div className="space-y-6">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Alerta de Agenda (Dias de Antecedência)</label>
                    <div className="relative">
                      <input
                        type="number"
                        className="w-full px-6 py-4 rounded-2xl border border-slate-200 font-black text-slate-700 bg-slate-50 focus:ring-2 focus:ring-blue-600 outline-none transition-all"
                        value={localSettings.alertDaysAdvance}
                        onChange={e => setLocalSettings({ ...localSettings, alertDaysAdvance: parseInt(e.target.value) })}
                      />
                      <div className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-300">
                        <Clock size={20} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Gerenciamento de Catálogos */}
              <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-10 shadow-sm">
                <h4 className="text-xl font-black text-slate-800 mb-10 flex items-center gap-3 italic uppercase tracking-tight">
                  <SettingsIcon className="text-blue-600" size={24} /> Catálogos do Sistema
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                  <CatalogSection
                    title="Hormônios"
                    items={localSettings.availableHormones}
                    onAdd={(val) => {
                      setLocalSettings({ ...localSettings, availableHormones: [...localSettings.availableHormones, val] })
                    }}
                    onRemove={(val) => removeItem('availableHormones', val)}
                  />
                  <CatalogSection
                    title="Raças de Porcas"
                    items={localSettings.sowBreeds}
                    onAdd={(val) => {
                      setLocalSettings({ ...localSettings, sowBreeds: [...localSettings.sowBreeds, val] })
                    }}
                    onRemove={(val) => removeItem('sowBreeds', val)}
                  />
                  <CatalogSection
                    title="Raças de Machos"
                    items={localSettings.boarBreeds}
                    onAdd={(val) => {
                      setLocalSettings({ ...localSettings, boarBreeds: [...localSettings.boarBreeds, val] })
                    }}
                    onRemove={(val) => removeItem('boarBreeds', val)}
                  />
                </div>
              </div>

              <button
                onClick={handleSaveSettings}
                className="w-full md:w-auto bg-blue-600 text-white px-12 py-5 rounded-3xl font-black uppercase tracking-widest text-sm hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/20 flex items-center justify-center gap-3"
              >
                <Save size={22} /> Salvar Parâmetros Progene
              </button>
            </div>
          )}

          {activeSubTab === 'dados' && (
            <div className="space-y-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <DataActionCard
                  icon={<Download size={32} />}
                  title="Exportar Banco"
                  description="Gere um arquivo completo (.JSON) com todo o histórico de ciclos e configurações para segurança ou migração."
                  buttonText="Baixar Backup Profissional"
                  onClick={handleExport}
                  variant="blue"
                />

                <DataActionCard
                  icon={<Upload size={32} />}
                  title="Importar Banco"
                  description="Carregue um arquivo de backup para restaurar o sistema. Isso sobrescreverá todos os dados atuais permanentemente."
                  buttonText="Selecionar Arquivo .JSON"
                  onClick={() => { }}
                  variant="emerald"
                  isUpload
                  onUpload={handleImport}
                />
              </div>

              <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-10 shadow-sm">
                <h4 className="text-xl font-black text-slate-800 mb-8 flex items-center gap-3 italic uppercase tracking-tight">
                  <Cloud className="text-blue-600" size={24} /> Backup em Nuvem
                </h4>
                <CloudBackup state={state} />
              </div>

              {/* Webhook (Planilhas Automáticas) */}
              <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 md:p-10 shadow-sm">
                <h4 className="text-xl font-black text-slate-800 mb-4 flex items-center gap-3 italic uppercase tracking-tight">
                  <Database className="text-emerald-600" size={24} /> Planilhas Automáticas (Make / Zapier)
                </h4>
                <p className="text-sm text-slate-500 font-medium mb-8">
                  Sincronize automaticamente os partos e ciclos fechados direto para o Google Sheets ou Excel. Cole a URL do seu Webhook abaixo:
                </p>
                <div className="flex flex-col md:flex-row items-center gap-6">
                  <input
                    type="url"
                    placeholder="https://hook.us1.make.com/..."
                    className="flex-1 w-full px-6 py-4 rounded-2xl border border-slate-200 font-black text-slate-700 bg-slate-50 focus:ring-2 focus:ring-emerald-600 outline-none transition-all"
                    value={localSettings.webhookUrl || ''}
                    onChange={e => setLocalSettings({ ...localSettings, webhookUrl: e.target.value })}
                  />
                  <button
                    onClick={handleSaveSettings}
                    className="w-full md:w-auto bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2"
                  >
                    <Save size={18} /> Salvar URL
                  </button>
                </div>
              </div>

              {/* <div className="bg-rose-50 rounded-[2.5rem] border border-rose-100 p-8 md:p-10 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform">
                  <ShieldAlert size={120} className="text-rose-900" />
                </div>
                <div className="relative z-10 space-y-8">
                  <div className="flex items-center gap-4 text-rose-700">
                    <div className="bg-rose-600 p-3 rounded-2xl shadow-lg shadow-rose-500/20">
                      <ShieldAlert size={24} className="text-white" />
                    </div>
                    <h4 className="text-xl font-black uppercase tracking-tighter">Zona de Segurança Máxima</h4>
                  </div>
                  <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                    <p className="text-sm text-rose-600 font-bold max-w-2xl leading-relaxed">
                      A remoção de dados é irreversível. Esta ação apagará todos os ciclos registrados, o histórico de inseminações e as configurações da propriedade. Certifique-se de ter um backup antes de prosseguir.
                    </p>
                    <button
                      onClick={() => {
                        if (window.confirm('OPERÇÃO CRÍTICA: Deseja apagar permanentemente todos os dados do sistema?')) {
                          localStorage.clear();
                          window.location.reload();
                        }
                      }}
                      className="w-full md:w-auto bg-rose-600 text-white px-10 py-5 rounded-3xl font-black uppercase tracking-widest text-xs hover:bg-rose-700 transition-all shadow-xl shadow-rose-500/20 flex items-center justify-center gap-3"
                    >
                      <Trash2 size={20} /> Resetar Todo o Sistema
                    </button>
                  </div>
                </div>
              </div> */}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

interface DataActionCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  buttonText: string;
  onClick: () => void;
  variant: 'blue' | 'emerald';
  isUpload?: boolean;
  onUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const DataActionCard = ({ icon, title, description, buttonText, onClick, variant, isUpload, onUpload }: DataActionCardProps) => {
  const variants = {
    blue: 'bg-blue-50 border-blue-100 text-blue-600 btn:bg-blue-600',
    emerald: 'bg-emerald-50 border-emerald-100 text-emerald-600 btn:bg-emerald-600'
  };

  const currentVariant = variants[variant];
  const btnBg = currentVariant.split(' btn:')[1];
  const cardBg = currentVariant.split(' ')[0];
  const borderColor = currentVariant.split(' ')[1];

  return (
    <div className={`${cardBg} ${borderColor} border p-10 rounded-[2.5rem] flex flex-col h-full space-y-6`}>
      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${btnBg} text-white shadow-lg`}>
        {icon}
      </div>
      <div className="space-y-3 flex-1">
        <h4 className="text-xl font-black text-slate-800 tracking-tight">{title}</h4>
        <p className="text-sm text-slate-500 font-medium leading-relaxed">{description}</p>
      </div>
      {isUpload ? (
        <label className={`w-full py-5 rounded-2xl ${btnBg} text-white font-black uppercase tracking-widest text-xs hover:opacity-90 transition-all flex items-center justify-center gap-3 cursor-pointer shadow-xl`}>
          {icon} {buttonText}
          <input type="file" accept=".json" className="hidden" onChange={onUpload} />
        </label>
      ) : (
        <button
          onClick={onClick}
          className={`w-full py-5 rounded-2xl ${btnBg} text-white font-black uppercase tracking-widest text-xs hover:opacity-90 transition-all flex items-center justify-center gap-3 shadow-xl`}
        >
          {icon} {buttonText}
        </button>
      )}
    </div>
  );
};

export default SettingsManager;
