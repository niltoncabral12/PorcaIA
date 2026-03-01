import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogIn, Mail, Lock, Sparkles, UserPlus, AlertCircle, User, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const AuthScreen: React.FC = () => {
    const [view, setView] = useState<'login' | 'register'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { login, register } = useAuth();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setIsLoading(true);

        try {
            if (view === 'login') {
                const result = await login(email, password);
                if (!result.success) {
                    setError(result.message || 'Erro ao entrar. Verifique suas credenciais.');
                }
            } else {
                const result = await register({ email, password, name, role: 'technician' });
                if (result.success) {
                    setSuccess(result.message);
                    setTimeout(() => {
                        setView('login');
                        setSuccess('');
                    }, 3000);
                } else {
                    setError(result.message || 'Erro ao cadastrar.');
                }
            }
        } catch (err) {
            setError('Ocorreu um erro inesperado.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] p-6 overflow-hidden relative">
            {/* Elementos Decorativos de Fundo */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/5 rounded-full blur-[120px]" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-500/5 rounded-full blur-[120px]" />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-[3rem] p-8 md:p-12 max-w-lg w-full shadow-[0_32px_64px_-12px_rgba(0,0,0,0.08)] border border-slate-100 relative z-10"
            >
                <div className="flex flex-col items-center mb-10">
                    <motion.div
                        whileHover={{ scale: 1.05, rotate: 5 }}
                        className="w-20 h-20 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-[2rem] flex items-center justify-center shadow-2xl shadow-blue-500/30 mb-6"
                    >
                        <Sparkles size={40} className="text-white" />
                    </motion.div>
                    <h1 className="text-4xl font-black text-slate-900 tracking-tighter italic uppercase text-center flex items-center gap-2">
                        Progene
                    </h1>
                    <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-[10px] mt-3 bg-slate-50 px-4 py-1.5 rounded-full">
                        Portal do Técnico Especialista
                    </p>
                </div>

                <div className="flex p-1.5 bg-slate-100 rounded-2xl mb-10">
                    <button
                        onClick={() => { setView('login'); setError(''); }}
                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${view === 'login' ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'
                            }`}
                    >
                        <LogIn size={16} /> Entrar
                    </button>
                    <button
                        onClick={() => { setView('register'); setError(''); }}
                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${view === 'register' ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'
                            }`}
                    >
                        <UserPlus size={16} /> Criar Conta
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={view}
                            initial={{ opacity: 0, x: view === 'login' ? -20 : 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: view === 'login' ? 20 : -20 }}
                            transition={{ duration: 0.2 }}
                            className="space-y-6"
                        >
                            {view === 'register' && (
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label>
                                    <div className="relative group">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={20} />
                                        <input
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            required
                                            className="w-full pl-12 pr-6 py-4 bg-slate-50 border-2 border-transparent focus:border-blue-600 focus:bg-white rounded-2xl outline-none transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner"
                                            placeholder="Ex: Roberto Silva"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Endereço de Email</label>
                                <div className="relative group">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={20} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        className="w-full pl-12 pr-6 py-4 bg-slate-50 border-2 border-transparent focus:border-blue-600 focus:bg-white rounded-2xl outline-none transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner"
                                        placeholder="seu@email.com"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between items-center ml-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Senha de Acesso</label>
                                </div>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={20} />
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        className="w-full pl-12 pr-6 py-4 bg-slate-50 border-2 border-transparent focus:border-blue-600 focus:bg-white rounded-2xl outline-none transition-all font-bold text-slate-700 placeholder:text-slate-300 shadow-inner"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>
                        </motion.div>
                    </AnimatePresence>

                    {error && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex items-center gap-3 p-4 bg-red-50 text-red-600 rounded-2xl border border-red-100"
                        >
                            <div className="p-1.5 bg-white rounded-lg shadow-sm">
                                <AlertCircle size={18} />
                            </div>
                            <p className="text-xs font-black uppercase tracking-wider">{error}</p>
                        </motion.div>
                    )}

                    {success && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex items-center gap-3 p-4 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100"
                        >
                            <div className="p-1.5 bg-white rounded-lg shadow-sm">
                                <CheckCircle2 size={18} />
                            </div>
                            <p className="text-xs font-black uppercase tracking-wider">{success}</p>
                        </motion.div>
                    )}

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full relative overflow-hidden group py-5 bg-slate-900 hover:bg-black disabled:bg-slate-200 text-white rounded-3xl font-black uppercase tracking-[0.2em] text-xs shadow-2xl transition-all"
                    >
                        <div className="relative z-10 flex items-center justify-center gap-3">
                            {isLoading ? (
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                                    className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                                />
                            ) : (
                                <>
                                    {view === 'login' ? 'Iniciar Sessão' : 'Confirmar Cadastro'}
                                    <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    </button>
                </form>

                <div className="mt-12 text-center">
                    <p className="text-slate-300 font-bold uppercase tracking-[0.2em] text-[9px] mb-4">Parceiro Tecnológico</p>
                    <div className="flex items-center justify-center gap-6 grayscale opacity-30 hover:grayscale-0 hover:opacity-100 transition-all duration-700">
                        <div className="h-6 w-24 bg-slate-200 rounded-lg animate-pulse" />
                        <div className="h-6 w-24 bg-slate-200 rounded-lg animate-pulse" />
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default AuthScreen;
