
import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  History as HistoryIcon,
  Home,
  ArrowRight,
  UserPlus,
  CalendarDays,
  Settings as SettingsIcon,
  Phone,
  Mail,
  MapPin,
  Sparkles,
  LayoutDashboard,
  Baby,
  BarChart3,
  Users,
  X,
  LogOut,
  User as UserIcon,
  Receipt
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ReproductiveCycle, AppState, AppSettings } from './types';
// Módulos principais com Code Splitting para melhor performance móvel
const CycleList = React.lazy(() => import('./components/CycleList'));
const ScheduleTable = React.lazy(() => import('./components/ScheduleTable'));
const SettingsManager = React.lazy(() => import('./components/SettingsManager'));
const SmartInsights = React.lazy(() => import('./components/SmartInsights'));
const StatsDashboard = React.lazy(() => import('./components/StatsDashboard'));
const WeatherWidget = React.lazy(() => import('./components/WeatherWidget'));
const PigletModule = React.lazy(() => import('./components/PigletModule'));
const AdvancedIndicators = React.lazy(() => import('./components/AdvancedIndicators'));
const ProducerModule = React.lazy(() => import('./components/ProducerModule'));
const BillingModule = React.lazy(() => import('./components/BillingModule'));
import { useProducerData } from './hooks/useProducerData';
import { useAuth } from './context/AuthContext';
import AuthScreen from './components/Auth/AuthScreen';

import { useApp } from './context/AppContext';

const App: React.FC = () => {
  const {
    state,
    setState,
    updateState,
    saveCycle,
    updateCycleInState,
    deleteCycle,
    updateSettings,
    isLoading: isAppLoading
  } = useApp();

  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'schedule' | 'settings' | 'piglets' | 'indicators' | 'producers' | 'billing'>('dashboard');
  const [editingCycle, setEditingCycle] = useState<ReproductiveCycle | null>(null);

  const { user, isAuthenticated, isLoading: isAuthLoading, logout } = useAuth();
  const { filteredCycles, activeProducer } = useProducerData(state);

  const [showProducerChoice, setShowProducerChoice] = useState(false);
  const [forceAddProducer, setForceAddProducer] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Monitorar status da internet
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isNoProducers = state.producers.length === 0;
  const isNoProducerActive = !state.activeProducerId;

  // Sincronização de navegação: abrir aba de produtores se não houver produtores
  useEffect(() => {
    if (isNoProducers && activeTab !== 'producers' && activeTab !== 'settings') {
      const timer = setTimeout(() => setActiveTab('producers'), 0);
      return () => clearTimeout(timer);
    }
  }, [isNoProducers, activeTab]);

  const handleImportData = useCallback((newData: AppState) => {
    setState(newData);
    setActiveTab('dashboard');
  }, [setState]);

  const handleClearHistory = useCallback(async () => {
    localStorage.clear();
    const localforage = (await import('localforage')).default;
    await localforage.clear();
    window.location.reload();
  }, []);

  const handleSaveCycle = useCallback((cycle: ReproductiveCycle) => {
    saveCycle(cycle);
    setActiveTab('dashboard');
    setEditingCycle(null);
  }, [saveCycle]);

  const handleDeleteCycle = (id: string) => {
    if (window.confirm('Tem certeza que deseja excluir este ciclo?')) {
      deleteCycle(id);
    }
  };

  const handleEditCycle = (cycle: ReproductiveCycle) => {
    setEditingCycle(cycle);
    setActiveTab('producers');
  };

  useEffect(() => {
    const handleStartWizard = () => setActiveTab('producers');
    window.addEventListener('start-wizard', handleStartWizard);
    return () => window.removeEventListener('start-wizard', handleStartWizard);
  }, []);

  const handleNewProducerClick = () => setShowProducerChoice(true);

  const handleChoice = (type: 'existing' | 'new') => {
    setShowProducerChoice(false);
    setActiveTab('producers');
    setForceAddProducer(type === 'new');
  };

  const hasSupabaseConfig = !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (isAuthLoading || (isAuthenticated && isAppLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <motion.div
            animate={{ scale: [1, 1.1, 1], rotate: [0, 90, 180, 270, 360] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full"
          />
          <p className="text-xs font-black text-slate-400 uppercase tracking-widest animate-pulse">Iniciando Progene...</p>
        </div>
      </div>
    );
  }

  if (!hasSupabaseConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-[2.5rem] p-10 shadow-2xl border border-red-100 text-center">
          <div className="w-20 h-20 bg-red-50 text-red-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <X size={40} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight italic uppercase mb-4">Configuração Incompleta</h2>
          <p className="text-slate-500 font-medium mb-8">
            As variáveis de ambiente do <strong>Supabase</strong> não foram encontradas. 
            Se você está na Vercel, adicione <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> nas configurações do projeto.
          </p>
          <div className="bg-slate-50 rounded-2xl p-4 text-left mb-8">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 text-center">Como resolver:</p>
            <ol className="text-xs text-slate-600 space-y-2 list-decimal pl-4 font-medium">
              <li>Vá ao painel da Vercel</li>
              <li>Settings → Environment Variables</li>
              <li>Adicione as chaves do seu projeto Supabase</li>
              <li>Faça um novo deploy (Redeploy)</li>
            </ol>
          </div>
          <button 
            onClick={() => window.location.reload()} 
            className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-slate-800 transition-all"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen pb-24 md:pb-0 md:pl-64 flex flex-col bg-[#f1f5f9] relative">
      {/* Modal de Escolha de Produtor */}
      <AnimatePresence>
        {showProducerChoice && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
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
                <button onClick={() => setShowProducerChoice(false)} className="p-3 hover:bg-slate-50 rounded-2xl text-slate-400 transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <button
                  onClick={() => handleChoice('existing')}
                  className="group p-8 rounded-[2rem] border-2 border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all text-left"
                >
                  <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all mb-6">
                    <Users size={28} />
                  </div>
                  <h4 className="text-xl font-black text-slate-800 mb-2 group-hover:text-blue-700">Já Cadastrado</h4>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">O produtor já possui registro. Selecione-o na lista para acessar seus dados.</p>
                </button>

                <button
                  onClick={() => handleChoice('new')}
                  className="group p-8 rounded-[2rem] border-2 border-slate-100 hover:border-blue-600 hover:bg-blue-50 transition-all text-left"
                >
                  <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-blue-600 group-hover:text-white transition-all mb-6">
                    <Plus size={28} />
                  </div>
                  <h4 className="text-xl font-black text-slate-800 mb-2 group-hover:text-blue-700">Novo Cadastro</h4>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">Registrar um novo produtor no sistema para iniciar o controle reprodutivo.</p>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sidebar Refinada */}
      <aside className="hidden md:flex flex-col fixed left-0 top-0 bottom-0 w-64 sidebar-gradient text-white p-6 z-20 shadow-2xl glass-sidebar">
        <div className="mb-10 px-2 flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Sparkles className="text-white" size={24} />
          </div>
          <h1 className="text-2xl font-black tracking-tighter italic text-transparent bg-clip-text bg-gradient-to-r from-blue-200 to-cyan-100">Progene</h1>
        </div>

        <nav className="flex flex-col gap-1.5 flex-1">
          <SidebarItem icon={<LayoutDashboard size={20} />} label="Painel" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <SidebarItem icon={<Users size={20} />} label="Produtores" active={activeTab === 'producers'} onClick={() => setActiveTab('producers')} />
          {/* <SidebarItem
            icon={<UserPlus size={20} />}
            label="Novo Produtor"
            active={false}
            onClick={handleNewProducerClick}
          /> */}
          <SidebarItem icon={<BarChart3 size={20} />} label="Indicadores" active={activeTab === 'indicators'} onClick={() => setActiveTab('indicators')} />
          <SidebarItem icon={<CalendarDays size={20} />} label="Agenda" active={activeTab === 'schedule'} onClick={() => setActiveTab('schedule')} />
          <SidebarItem icon={<Baby size={20} />} label="Leitões" active={activeTab === 'piglets'} onClick={() => setActiveTab('piglets')} />
          <SidebarItem icon={<Receipt size={20} />} label="Faturamento" active={activeTab === 'billing'} onClick={() => setActiveTab('billing')} />
          <SidebarItem icon={<HistoryIcon size={20} />} label="Gestão" active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
          <SidebarItem icon={<SettingsIcon size={20} />} label="Definições" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
        </nav>

        {/* Informações da Empresa no Sidebar */}
        <div className="mt-auto pt-6 border-t border-white/5 space-y-4">
          <div className="px-2">
            <p className="text-[10px] font-bold text-blue-400/60 uppercase tracking-widest mb-1.5">Empresa</p>
            <p className="text-xs font-bold text-white/90 leading-tight">PROGENE Sociedade Unipessoal, Lda</p>
          </div>
          <div className="space-y-2 px-2">
            <a href="tel:3564551" className="flex items-center gap-2.5 text-[11px] text-white/60 hover:text-white transition-colors">
              <div className="p-1.5 bg-white/5 rounded-lg"><Phone size={12} /></div>
              3564551 / 5826085
            </a>
            <a href="mailto:progenecomercial@gmail.com" className="flex items-center gap-2.5 text-[11px] text-white/60 hover:text-white transition-colors">
              <div className="p-1.5 bg-white/5 rounded-lg"><Mail size={12} /></div>
              progenecomercial@gmail.com
            </a>
            <div className="flex items-start gap-2.5 text-[10px] text-white/40 leading-tight pt-1">
              <div className="p-1.5 bg-white/5 rounded-lg flex-shrink-0"><MapPin size={12} /></div>
              <span>Fazenda, prédio farmácia 1º andar</span>
            </div>
          </div>

          <div className="pt-6 border-t border-white/5 space-y-4">
            <div className="bg-white/5 rounded-2xl p-4 flex items-center gap-3 border border-white/5">
              <div className="w-10 h-10 bg-blue-500/20 text-blue-400 rounded-xl flex items-center justify-center">
                <UserIcon size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-blue-400/60 uppercase tracking-widest leading-none mb-1">Técnico Logado</p>
                <p className="text-xs font-black text-white truncate">{user?.name}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-4 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-2xl transition-all text-xs font-black uppercase tracking-widest border border-red-500/10"
            >
              <LogOut size={18} />
              Sair do Sistema
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-8 max-w-6xl mx-auto w-full relative">
        {/* Indicador de Sincronização */}
        <div className="absolute top-4 right-8 z-10 hidden md:block">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${isOnline
            ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
            : 'bg-amber-50 text-amber-600 border-amber-100 animate-pulse'
            }`}>
            <div className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {isOnline ? 'Nuvem Sincronizada' : 'Modo Offline (Salvo Local)'}
          </div>
        </div>

        {/* Mobile Sync Indicator */}
        <div className="md:hidden flex justify-center mb-4">
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest border ${isOnline
            ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
            : 'bg-amber-50 text-amber-600 border-amber-100'
            }`}>
            <div className={`w-1 h-1 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {isOnline ? 'Sincronizado' : 'Salvo no Aparelho'}
          </div>
        </div>
        {/* Context Header: Acessibilidade e Clareza de Dados */}
        {!isNoProducers && (
          <header className="mb-8 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setState(prev => ({ ...prev, activeProducerId: null }))}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${isNoProducerActive
                ? 'bg-[#0f172a] text-white shadow-lg'
                : 'bg-white text-slate-400 hover:text-slate-600 border border-slate-100'
                }`}
            >
              <LayoutDashboard size={14} /> Global
            </button>

            {state.activeProducerId && (
              <>
                <div className="w-1 h-1 bg-slate-300 rounded-full" />
                <div className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20 text-xs font-black uppercase tracking-widest">
                  <Users size={14} />
                  {state.producers.find(p => p.id === state.activeProducerId)?.name}
                </div>
              </>
            )}

            {!state.activeProducerId && (
              <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest italic ml-2">
                <Sparkles size={12} className="text-blue-500" /> Carregado: {state.producers.length} Produtores
              </div>
            )}
          </header>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <React.Suspense fallback={
              <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
                <div className="w-12 h-12 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">Carregando Módulo...</p>
              </div>
            }>
              {activeTab === 'dashboard' && (
                <div className="space-y-8">
                  {isNoProducers ? (
                    <div className="flex flex-col items-center justify-center p-20 bg-white rounded-[3rem] border border-dashed border-slate-200 text-center shadow-sm">
                      <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 mb-6">
                        <Users size={48} />
                      </div>
                      <h3 className="text-2xl font-black text-slate-800 tracking-tight italic uppercase">Bem-vindo ao Progene</h3>
                      <p className="text-slate-500 font-medium mt-2 max-w-md">Para começar a utilizar o sistema, você deve primeiro cadastrar um produtor.</p>
                      <button
                        onClick={() => setActiveTab('producers')}
                        className="mt-8 bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl flex items-center gap-2 transition-all shadow-lg shadow-blue-500/20 font-black uppercase tracking-widest text-xs"
                      >
                        Ir para Cadastro de Produtores <ArrowRight size={18} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-4">
                        <div className="space-y-2">
                          <h2 className="text-4xl font-black text-slate-800 tracking-tighter italic uppercase">
                            {isNoProducerActive ? 'Dashboard Geral' : 'Dashboard Técnico'}
                          </h2>
                          <div className="flex items-center gap-3">
                            <p className="text-slate-500 font-bold text-sm">
                              {isNoProducerActive
                                ? 'Análise consolidada de todo o plantel Progene'
                                : `Gestão individual: ${state.producers.find(p => p.id === state.activeProducerId)?.name}`}
                            </p>
                            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse" />
                          </div>
                        </div>

                        {isNoProducerActive && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setActiveTab('producers')}
                              className="flex items-center gap-2.5 px-6 py-3.5 bg-white border-2 border-slate-100 text-slate-700 rounded-3xl font-black text-xs uppercase tracking-widest hover:border-blue-600 hover:text-blue-600 transition-all shadow-sm"
                            >
                              <Users size={18} /> Selecionar Produtor
                            </button>
                          </div>
                        )}
                      </header>

                      <StatsDashboard
                        onSelectProducer={(id) => updateState({ activeProducerId: id })}
                      />

                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2 space-y-8">
                          <CycleList
                            cycles={filteredCycles.slice(0, 5)}
                            onDelete={handleDeleteCycle}
                            onEdit={handleEditCycle}
                            title={isNoProducerActive ? "Atividades Recentes (Geral)" : `Atividades de ${activeProducer?.name}`}
                          />
                        </div>
                        <div className="space-y-8">
                          <SmartInsights />
                          <WeatherWidget location={activeProducer?.location || state.property.location} />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'schedule' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-3xl font-black text-slate-800 tracking-tight italic uppercase">
                        {isNoProducerActive ? 'Agenda Geral Progene' : `Agenda: ${activeProducer?.name}`}
                      </h2>
                      <p className="text-slate-500 font-bold text-sm">
                        {isNoProducerActive
                          ? 'Próximas ações consolidadas de todos os produtores no sistema.'
                          : `Cronograma reprodutivo exclusivo para ${activeProducer?.name}.`}
                      </p>
                    </div>
                  </div>
                  <ScheduleTable
                    onEdit={handleEditCycle}
                  />
                </div>
              )}

              {activeTab === 'piglets' && (
                <PigletModule />
              )}

              {activeTab === 'producers' && (
                <ProducerModule
                  setActiveTab={setActiveTab}
                  initialIsAdding={forceAddProducer}
                  onAddHandled={() => setForceAddProducer(false)}
                  editingCycle={editingCycle}
                  setEditingCycle={setEditingCycle}
                  technicianName={user?.name}
                />
              )}

              {activeTab === 'indicators' && (
                <AdvancedIndicators />
              )}

              {activeTab === 'history' && (
                <div className="space-y-6">
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                    Gestão Geral de Ciclos
                  </h2>
                  <CycleList
                    onDelete={handleDeleteCycle}
                    onEdit={handleEditCycle}
                    showAll
                    title="Todos os Ciclos Registrados"
                  />
                </div>
              )}

              {activeTab === 'billing' && (
                <BillingModule />
              )}

              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">Definições do Sistema</h2>
                  <SettingsManager />
                </div>
              )}
            </React.Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Nav Refinada - Scroll Horizontal */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-slate-200 z-50 shadow-[0_-10px_30px_rgba(0,0,0,0.08)] pb-safe">
        <div className="flex overflow-x-auto items-end px-4 py-3 gap-6 no-scrollbar snap-x scroll-smooth">
          <MobileNavItem icon={<Home />} label="Início" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} disabled={isNoProducers} />
          <MobileNavItem icon={<Users />} label="Produtores" active={activeTab === 'producers'} onClick={() => setActiveTab('producers')} />
          <MobileNavItem icon={<BarChart3 />} label="Indicadores" active={activeTab === 'indicators'} onClick={() => setActiveTab('indicators')} disabled={isNoProducers} />
          
          <div className="relative -mt-6 flex-shrink-0 snap-center z-10 px-2">
            <button
              onClick={() => {
                if (isNoProducerActive) {
                  // handleNewProducerClick();
                  setActiveTab('producers');
                } else {
                  setActiveTab('producers');
                }
              }}
              className="w-14 h-14 rounded-full flex items-center justify-center text-white shadow-xl border-4 border-white transition-all bg-blue-600 shadow-blue-500/40 hover:scale-105 active:scale-95"
            >
              <Plus size={28} />
            </button>
          </div>

          <MobileNavItem icon={<CalendarDays />} label="Agenda" active={activeTab === 'schedule'} onClick={() => setActiveTab('schedule')} disabled={isNoProducers} />
          <MobileNavItem icon={<Receipt />} label="Faturas" active={activeTab === 'billing'} onClick={() => setActiveTab('billing')} disabled={isNoProducers} />
          <MobileNavItem icon={<HistoryIcon />} label="Gestão" active={activeTab === 'history'} onClick={() => setActiveTab('history')} disabled={isNoProducers} />
          <MobileNavItem icon={<SettingsIcon />} label="Ajustes" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
        </div>
      </nav>
    </div>
  );
};

const SidebarItem = ({ icon, label, active, onClick, disabled }: { icon: React.ReactNode, label: string, active?: boolean, onClick: () => void, disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl transition-all font-bold text-[13px] uppercase tracking-wider text-left w-full group relative overflow-hidden ${disabled ? 'opacity-40 cursor-not-allowed' : ''
      } ${active
        ? 'text-white shadow-lg shadow-blue-500/10'
        : 'text-[#5e6e85] hover:text-slate-200 hover:bg-white/[0.02]'
      }`}
  >
    {active && (
      <motion.div
        layoutId="activeTabSidebar"
        className="absolute inset-0 bg-gradient-to-r from-[#0052d4] to-[#00c6ff]"
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      />
    )}
    <div className={`relative z-10 transition-colors duration-200 ${active ? 'text-white' : 'text-[#5e6e85] group-hover:text-slate-200'}`}>
      {icon}
    </div>
    <span className="relative z-10">{label}</span>
  </button>
);

const MobileNavItem = ({ icon, label, active, onClick, disabled }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void, disabled?: boolean }) => (
  <button
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    className={`flex flex-col items-center gap-1.5 transition-all flex-shrink-0 min-w-[4.5rem] snap-center py-1 ${active
      ? 'text-blue-600 scale-110'
      : disabled
        ? 'opacity-20 cursor-not-allowed'
        : 'text-slate-400 hover:text-slate-600'
      }`}
  >
    {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<{ size?: number, strokeWidth?: number }>, { size: 24, strokeWidth: active ? 2.5 : 2 }) : icon}
    <span className={`text-[9px] font-black uppercase tracking-widest ${active ? 'opacity-100 text-blue-700' : 'opacity-70'}`}>{label}</span>
  </button>
);

export default App;
