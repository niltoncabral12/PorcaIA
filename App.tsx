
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
  User as UserIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ReproductiveCycle, AppState, AppSettings } from './types';
import { loadState, saveState, getCyclesByProducer } from './services/storage';
import { loadStateFromSupabase, saveStateToSupabase } from './services/supabaseStorage';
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
import { useProducerData } from './hooks/useProducerData';
import { useAuth } from './context/AuthContext';
import AuthScreen from './components/Auth/AuthScreen';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(loadState());
  const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'schedule' | 'settings' | 'piglets' | 'indicators' | 'producers'>('dashboard');
  const [editingCycle, setEditingCycle] = useState<ReproductiveCycle | null>(null);

  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { filteredCycles, activeProducer } = useProducerData(state);

  const [showProducerChoice, setShowProducerChoice] = useState(false);
  const [forceAddProducer, setForceAddProducer] = useState(false);

  const isNoProducers = state.producers.length === 0;
  const isNoProducerActive = !state.activeProducerId;
  const [dataLoaded, setDataLoaded] = useState(false);

  useEffect(() => {
    // Carregar TODOS os dados do Supabase ao autenticar
    if (isAuthenticated) {
      loadStateFromSupabase().then(supabaseState => {
        // Se o Supabase tem dados, usa-os; senão, migra o localStorage
        if (supabaseState.producers.length > 0 || supabaseState.cycles.length > 0) {
          setState(supabaseState);
        } else {
          // Primeira vez: migrar dados locais para o Supabase
          const localState = loadState();
          if (localState.producers.length > 0) {
            setState(localState);
            saveStateToSupabase(localState);
          }
        }
        setDataLoaded(true);
      });
    } else {
      setDataLoaded(true);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    // Salvar no localStorage (backup) e no Supabase (persistência real)
    // SÓ salvar após os dados terem sido carregados do Supabase
    saveState(state);
    if (isAuthenticated && dataLoaded) {
      saveStateToSupabase(state);
    }
  }, [state, isAuthenticated, dataLoaded]);



  useEffect(() => {
    if (isNoProducers && activeTab !== 'producers' && activeTab !== 'settings') {
      // Use a microtask or timeout to avoid synchronous setState in effect warning if needed, 
      // but usually just ensuring it's not a cascading render is enough.
      // However, the linter is strict.
      const timer = setTimeout(() => setActiveTab('producers'), 0);
      return () => clearTimeout(timer);
    }
  }, [isNoProducers, activeTab]);

  const handleUpdateSettings = useCallback((settings: AppSettings) => {
    setState(prev => ({ ...prev, settings }));
  }, []);

  const handleImportData = useCallback((newData: AppState) => {
    setState(newData);
    setActiveTab('dashboard');
  }, []);

  const handleClearHistory = useCallback(() => {
    localStorage.clear();
    window.location.reload();
  }, []);

  const handleSaveCycle = useCallback((cycle: ReproductiveCycle) => {
    setState(prev => {
      // 1. Update Producers Database with new sows
      const updatedProducers = prev.producers.map(p => {
        if (p.id === cycle.producerId) {
          const existingSowIds = new Set(p.sows.map(s => s.id));
          const newSows = cycle.sows.filter(s => !existingSowIds.has(s.id));
          return {
            ...p,
            sows: [...p.sows, ...newSows.map(s => ({ ...s, farrowing: undefined }))] // Save base sow data
          };
        }
        return p;
      });

      // 2. Update Cycles
      const exists = prev.cycles.find(c => c.id === cycle.id);
      let newCycles;
      if (exists) {
        newCycles = prev.cycles.map(c => c.id === cycle.id ? cycle : c);
      } else {
        newCycles = [cycle, ...prev.cycles];
      }

      return {
        ...prev,
        producers: updatedProducers,
        cycles: newCycles
      };
    });
    setActiveTab('dashboard');
    setEditingCycle(null);
  }, []);

  const handleUpdateCycleInState = useCallback((updatedCycle: ReproductiveCycle) => {
    setState(prev => {
      const oldCycle = prev.cycles.find(c => c.id === updatedCycle.id);

      const updatedProducers = prev.producers.map(p => {
        if (p.id === updatedCycle.producerId) {
          const newSows = p.sows.map(sow => {
            const cycleSow = updatedCycle.sows.find(s => s.id === sow.id);
            if (cycleSow && cycleSow.farrowing) {
              const newSow = { ...sow };

              // Atualizar indicadores da matriz a partir do parto
              newSow.lastFarrowingDate = cycleSow.farrowing.actualDate;

              // Se tiver desmame
              if (cycleSow.farrowing.weaningDate) {
                newSow.lastWeaningDate = cycleSow.farrowing.weaningDate;
              }

              // Recalcular produtividade anual: incrementar Parity apenas se for um PARTO novo
              const oldCycleSow = oldCycle?.sows.find(s => s.id === sow.id);
              const isNewFarrowing = !oldCycleSow?.farrowing && cycleSow.farrowing;
              if (isNewFarrowing && cycleSow.farrowing.outcome === 'Nascimento') {
                newSow.parity = (newSow.parity || 0) + 1;
              }

              return newSow;
            }
            return sow;
          });
          return { ...p, sows: newSows };
        }
        return p;
      });

      return {
        ...prev,
        producers: updatedProducers,
        cycles: prev.cycles.map(c => c.id === updatedCycle.id ? updatedCycle : c)
      };
    });
  }, []);

  const handleUpdateState = useCallback((newState: Partial<AppState>) => {
    if (newState.activeProducerId && newState.activeProducerId !== state.activeProducerId) {
      const producer = state.producers.find(p => p.id === newState.activeProducerId);

      setState(prev => ({
        ...prev,
        ...newState,
        // Não sobrescrevemos cycles puramente por producer aqui, 
        // mantemos a lista global vinda do loadState/storage
        property: producer ? {
          ownerName: producer.name,
          contact: producer.contact,
          location: producer.location
        } : prev.property
      }));
    } else {
      setState(prev => ({ ...prev, ...newState }));
    }
  }, [state.activeProducerId, state.producers]);

  const handleDeleteCycle = (id: string) => {
    if (window.confirm('Tem certeza que deseja excluir este ciclo?')) {
      setState(prev => ({
        ...prev,
        cycles: prev.cycles.filter(c => c.id !== id)
      }));
    }
  };

  const handleEditCycle = (cycle: ReproductiveCycle) => {
    setEditingCycle(cycle);
    setActiveTab('producers');
  };

  useEffect(() => {
    const handleStartWizard = () => {
      setActiveTab('producers');
    };
    window.addEventListener('start-wizard', handleStartWizard);
    return () => window.removeEventListener('start-wizard', handleStartWizard);
  }, []);

  const handleNewProducerClick = () => {
    setShowProducerChoice(true);
  };

  const handleChoice = (type: 'existing' | 'new') => {
    setShowProducerChoice(false);
    setActiveTab('producers');
    if (type === 'new') {
      setForceAddProducer(true);
    } else {
      setForceAddProducer(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <motion.div
          animate={{ scale: [1, 1.1, 1], rotate: [0, 90, 180, 270, 360] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full"
        />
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
          <SidebarItem icon={<LayoutDashboard size={20} />} label="Painel" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} disabled={isNoProducers} />
          <SidebarItem icon={<Users size={20} />} label="Produtores" active={activeTab === 'producers'} onClick={() => setActiveTab('producers')} />
          <SidebarItem
            icon={<UserPlus size={20} />}
            label="Novo Produtor"
            active={false}
            onClick={handleNewProducerClick}
          />
          <SidebarItem icon={<BarChart3 size={20} />} label="Indicadores" active={activeTab === 'indicators'} onClick={() => setActiveTab('indicators')} disabled={isNoProducers} />
          <SidebarItem icon={<CalendarDays size={20} />} label="Agenda" active={activeTab === 'schedule'} onClick={() => setActiveTab('schedule')} disabled={isNoProducers} />
          <SidebarItem icon={<Baby size={20} />} label="Leitões" active={activeTab === 'piglets'} onClick={() => setActiveTab('piglets')} disabled={isNoProducers} />
          <SidebarItem icon={<HistoryIcon size={20} />} label="Histórico" active={activeTab === 'history'} onClick={() => setActiveTab('history')} disabled={isNoProducers} />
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

      <main className="flex-1 p-4 md:p-8 max-w-6xl mx-auto w-full">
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
                        state={state}
                        onSelectProducer={(id) => setState(prev => ({ ...prev, activeProducerId: id }))}
                      />

                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        <div className="lg:col-span-2 space-y-8">
                          <CycleList
                            cycles={filteredCycles.slice(0, 5)}
                            onDelete={handleDeleteCycle}
                            onEdit={handleEditCycle}
                            onUpdate={handleUpdateCycleInState}
                            title={isNoProducerActive ? "Atividades Recentes (Geral)" : `Atividades de ${activeProducer?.name}`}
                            settings={state.settings}
                          />
                        </div>
                        <div className="space-y-8">
                          <SmartInsights state={state} />
                          <WeatherWidget location={state.property.location} />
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
                    cycles={filteredCycles}
                    onEdit={handleEditCycle}
                  />
                </div>
              )}

              {activeTab === 'piglets' && (
                <PigletModule state={state} onUpdateCycle={handleUpdateCycleInState} />
              )}

              {activeTab === 'producers' && (
                <ProducerModule
                  state={state}
                  onUpdateState={handleUpdateState}
                  setActiveTab={setActiveTab}
                  initialIsAdding={forceAddProducer}
                  onAddHandled={() => setForceAddProducer(false)}
                  onSaveCycle={handleSaveCycle}
                  editingCycle={editingCycle}
                  setEditingCycle={setEditingCycle}
                  technicianName={user?.name}
                />
              )}

              {activeTab === 'indicators' && (
                <AdvancedIndicators state={state} />
              )}

              {activeTab === 'history' && (
                <div className="space-y-6">
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                    {isNoProducerActive ? 'Histórico Geral de Ciclos' : `Histórico: ${activeProducer?.name}`}
                  </h2>
                  <CycleList
                    cycles={filteredCycles}
                    onDelete={handleDeleteCycle}
                    onEdit={handleEditCycle}
                    onUpdate={handleUpdateCycleInState}
                    showAll
                    title={isNoProducerActive ? "Todos os Ciclos Registrados" : `Ciclos de ${activeProducer?.name}`}
                    settings={state.settings}
                  />
                </div>
              )}

              {activeTab === 'settings' && (
                <div className="space-y-6">
                  <h2 className="text-3xl font-black text-slate-800 tracking-tight">Definições do Sistema</h2>
                  <SettingsManager
                    state={state}
                    onUpdateSettings={handleUpdateSettings}
                    onImportData={handleImportData}
                    onClearHistory={handleClearHistory}
                  />
                </div>
              )}
            </React.Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Nav Refinada */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-lg border-t border-slate-200 flex justify-around items-center p-4 z-20 shadow-[0_-10px_20px_rgba(0,0,0,0.05)]">
        <MobileNavItem icon={<Home />} label="Início" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} disabled={isNoProducers} />
        <MobileNavItem icon={<Users />} label="Produtores" active={activeTab === 'producers'} onClick={() => setActiveTab('producers')} />
        <MobileNavItem icon={<BarChart3 />} label="Indicadores" active={activeTab === 'indicators'} onClick={() => setActiveTab('indicators')} disabled={isNoProducers} />
        <MobileNavItem icon={<CalendarDays />} label="Agenda" active={activeTab === 'schedule'} onClick={() => setActiveTab('schedule')} disabled={isNoProducers} />
        <div className="relative -mt-12">
          <button
            onClick={() => {
              if (isNoProducerActive) {
                handleNewProducerClick();
              } else {
                setActiveTab('producers');
              }
            }}
            className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-xl border-4 border-white transition-all bg-blue-600 shadow-blue-500/40`}
          >
            <Plus size={28} />
          </button>
        </div>
        <MobileNavItem icon={<HistoryIcon />} label="Histórico" active={activeTab === 'history'} onClick={() => setActiveTab('history')} disabled={isNoProducers} />
        <MobileNavItem icon={<SettingsIcon />} label="Ajustes" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </nav>
    </div>
  );
};

const SidebarItem = ({ icon, label, active, onClick, disabled }: { icon: React.ReactNode, label: string, active?: boolean, onClick: () => void, disabled?: boolean }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all font-black text-xs uppercase tracking-widest text-left w-full group relative overflow-hidden ${disabled ? 'opacity-40 cursor-not-allowed hidden' : ''
      } ${active
        ? 'bg-blue-600 shadow-lg shadow-blue-600/20 text-white'
        : 'text-slate-400 hover:bg-white/5 hover:text-white'
      }`}
  >
    {active && (
      <motion.div
        layoutId="activeTabSidebar"
        className="absolute inset-0 bg-gradient-to-r from-blue-600 to-cyan-500 opacity-90"
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
      />
    )}
    <div className={`relative z-10 ${active ? 'text-white' : 'text-slate-500 group-hover:text-blue-400'}`}>
      {icon}
    </div>
    <span className="relative z-10">{label}</span>
  </button>
);

const MobileNavItem = ({ icon, label, active, onClick, disabled }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void, disabled?: boolean }) => (
  <button
    onClick={disabled ? undefined : onClick}
    disabled={disabled}
    className={`flex flex-col items-center gap-1.5 transition-all ${active
      ? 'text-blue-600 scale-110'
      : disabled
        ? 'opacity-20 cursor-not-allowed'
        : 'text-slate-400'
      }`}
  >
    {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<{ size?: number, strokeWidth?: number }>, { size: 22, strokeWidth: active ? 2.5 : 2 }) : icon}
    <span className={`text-[10px] font-bold uppercase tracking-tighter ${active ? 'opacity-100' : 'opacity-60'}`}>{label}</span>
  </button>
);

export default App;
