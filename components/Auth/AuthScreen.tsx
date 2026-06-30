import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LogIn, Mail, Lock, UserPlus, AlertCircle, User, CheckCircle2, ArrowRight, Eye, EyeOff, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const AuthScreen: React.FC = () => {
    const [view, setView] = useState<'login' | 'register'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [name, setName] = useState('');
    const [inviteCode, setInviteCode] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const { login, register } = useAuth();

    const validateForm = (): string | null => {
        if (view === 'register') {
            if (!name.trim()) return 'Por favor, insira o seu nome completo.';
            if (name.trim().length < 3) return 'O nome deve ter pelo menos 3 caracteres.';
            if (!inviteCode.trim()) return 'Insira o código de convite fornecido pela Progene.';
        }
        if (!email.trim()) return 'Por favor, insira o seu email.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Por favor, insira um email válido.';
        if (password.length < 6) return 'A senha deve ter pelo menos 6 caracteres.';
        if (view === 'register' && password !== confirmPassword) {
            return 'As senhas não coincidem.';
        }
        return null;
    };

    // Verifica o código de convite no servidor antes de permitir o cadastro.
    // Se a rota não existir (ex: `npm run dev` sem funções serverless), não
    // bloqueia — apenas a proteção definitiva (painel do Supabase) continua valendo.
    const checkInviteCode = async (): Promise<string | null> => {
        try {
            const res = await fetch('/api/verify-invite', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: inviteCode.trim() }),
            });
            if (res.status === 404) return null;
            const data = await res.json();
            if (!data.valid) return 'Código de convite inválido.';
            return null;
        } catch {
            return null;
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const validationError = validateForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        setIsLoading(true);

        try {
            if (view === 'login') {
                const result = await login(email, password);
                if (!result.success) {
                    setError(result.message || 'Credenciais inválidas. Tente novamente.');
                }
            } else {
                const inviteError = await checkInviteCode();
                if (inviteError) {
                    setError(inviteError);
                    setIsLoading(false);
                    return;
                }
                const result = await register({ email, password, name, role: 'técnico' });
                if (result.success) {
                    setSuccess(result.message);
                    setEmail('');
                    setPassword('');
                    setConfirmPassword('');
                    setName('');
                    setInviteCode('');
                    setTimeout(() => {
                        setView('login');
                        setSuccess('');
                    }, 3000);
                } else {
                    setError(result.message || 'Erro ao cadastrar. Tente novamente.');
                }
            }
        } catch (err) {
            setError('Ocorreu um erro inesperado. Verifique sua conexão.');
        } finally {
            setIsLoading(false);
        }
    };

    const switchView = (newView: 'login' | 'register') => {
        setView(newView);
        setError('');
        setSuccess('');
        setPassword('');
        setConfirmPassword('');
        setInviteCode('');
    };

    const passwordStrength = (pwd: string): { label: string; color: string; width: string } => {
        if (pwd.length === 0) return { label: '', color: '', width: '0%' };
        if (pwd.length < 6) return { label: 'Fraca', color: 'bg-red-400', width: '25%' };
        if (pwd.length < 8) return { label: 'Média', color: 'bg-yellow-400', width: '50%' };
        if (/(?=.*[A-Z])(?=.*[0-9])/.test(pwd)) return { label: 'Forte', color: 'bg-emerald-400', width: '100%' };
        return { label: 'Boa', color: 'bg-blue-400', width: '75%' };
    };

    const strength = passwordStrength(password);

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 p-4 sm:p-6 overflow-hidden relative">
            {/* Elementos Decorativos */}
            <div className="absolute top-[-15%] left-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[150px]" />
            <div className="absolute bottom-[-15%] right-[-10%] w-[50%] h-[50%] bg-cyan-500/5 rounded-full blur-[150px]" />
            <div className="absolute top-[30%] right-[10%] w-[20%] h-[20%] bg-indigo-500/3 rounded-full blur-[100px]" />

            <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className="bg-white/95 backdrop-blur-xl rounded-[2.5rem] p-7 sm:p-10 md:p-12 max-w-[460px] w-full shadow-[0_32px_80px_-12px_rgba(0,0,0,0.1)] border border-white/80 relative z-10"
            >
                {/* Logo */}
                <div className="flex flex-col items-center mb-8">
                    <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.2, duration: 0.4 }}
                        className="mb-4"
                    >
                        <img
                            src="/logo-progene.png"
                            alt="Progene - Melhoramento Genético Animal"
                            className="h-16 sm:h-20 w-auto object-contain"
                        />
                    </motion.div>
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.4 }}
                        className="text-slate-400 font-bold uppercase tracking-[0.25em] text-[9px] sm:text-[10px] mt-1 bg-slate-50 px-4 py-1.5 rounded-full border border-slate-100"
                    >
                        Portal do Técnico Especialista
                    </motion.p>
                </div>

                {/* Tabs Login / Registro */}
                <div className="flex p-1.5 bg-slate-100/80 rounded-2xl mb-8">
                    <button
                        onClick={() => switchView('login')}
                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all duration-300 ${view === 'login'
                            ? 'bg-white text-blue-600 shadow-lg shadow-blue-500/10'
                            : 'text-slate-400 hover:text-slate-600'
                            }`}
                    >
                        <LogIn size={15} /> Entrar
                    </button>
                    <button
                        onClick={() => switchView('register')}
                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all duration-300 ${view === 'register'
                            ? 'bg-white text-blue-600 shadow-lg shadow-blue-500/10'
                            : 'text-slate-400 hover:text-slate-600'
                            }`}
                    >
                        <UserPlus size={15} /> Criar Conta
                    </button>
                </div>

                {/* Formulário */}
                <form onSubmit={handleSubmit} className="space-y-5">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={view}
                            initial={{ opacity: 0, x: view === 'login' ? -20 : 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: view === 'login' ? 20 : -20 }}
                            transition={{ duration: 0.25 }}
                            className="space-y-5"
                        >
                            {/* Campo Nome (só no registro) */}
                            {view === 'register' && (
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nome Completo</label>
                                    <div className="relative group">
                                        <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={18} />
                                        <input
                                            type="text"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            required
                                            className="w-full pl-11 pr-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-2xl outline-none transition-all font-semibold text-sm text-slate-700 placeholder:text-slate-300"
                                            placeholder="Ex: Roberto Silva"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Campo Código de Convite (só no registro) */}
                            {view === 'register' && (
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Código de Convite</label>
                                    <div className="relative group">
                                        <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={18} />
                                        <input
                                            type="text"
                                            value={inviteCode}
                                            onChange={(e) => setInviteCode(e.target.value)}
                                            required
                                            className="w-full pl-11 pr-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-2xl outline-none transition-all font-semibold text-sm text-slate-700 placeholder:text-slate-300"
                                            placeholder="Fornecido pela equipa Progene"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Campo Email */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Email</label>
                                <div className="relative group">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={18} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        className="w-full pl-11 pr-5 py-3.5 bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-2xl outline-none transition-all font-semibold text-sm text-slate-700 placeholder:text-slate-300"
                                        placeholder="seu@email.com"
                                    />
                                </div>
                            </div>

                            {/* Campo Senha */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Senha</label>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={18} />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        minLength={6}
                                        className="w-full pl-11 pr-12 py-3.5 bg-slate-50 border-2 border-transparent focus:border-blue-500 focus:bg-white rounded-2xl outline-none transition-all font-semibold text-sm text-slate-700 placeholder:text-slate-300"
                                        placeholder="••••••••"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors"
                                    >
                                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                                {/* Indicador de força da senha (só no registro) */}
                                {view === 'register' && password.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        className="flex items-center gap-2 mt-1.5 ml-1"
                                    >
                                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: strength.width }}
                                                className={`h-full rounded-full ${strength.color}`}
                                                transition={{ duration: 0.3 }}
                                            />
                                        </div>
                                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{strength.label}</span>
                                    </motion.div>
                                )}
                            </div>

                            {/* Campo Confirmar Senha (só no registro) */}
                            {view === 'register' && (
                                <div className="space-y-1.5">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Confirmar Senha</label>
                                    <div className="relative group">
                                        <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-600 transition-colors" size={18} />
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            required
                                            minLength={6}
                                            className={`w-full pl-11 pr-12 py-3.5 bg-slate-50 border-2 border-transparent focus:bg-white rounded-2xl outline-none transition-all font-semibold text-sm text-slate-700 placeholder:text-slate-300 ${confirmPassword && password !== confirmPassword
                                                ? 'focus:border-red-400 border-red-200'
                                                : confirmPassword && password === confirmPassword
                                                    ? 'focus:border-emerald-400 border-emerald-200'
                                                    : 'focus:border-blue-500'
                                                }`}
                                            placeholder="Repita a senha"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors"
                                        >
                                            {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                    {confirmPassword && password !== confirmPassword && (
                                        <p className="text-[10px] font-bold text-red-400 ml-1">As senhas não coincidem</p>
                                    )}
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>

                    {/* Mensagens de Erro */}
                    {error && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            className="flex items-center gap-3 p-3.5 bg-red-50 text-red-600 rounded-2xl border border-red-100"
                        >
                            <div className="p-1.5 bg-white rounded-lg shadow-sm shrink-0">
                                <AlertCircle size={16} />
                            </div>
                            <p className="text-[11px] font-bold leading-tight">{error}</p>
                        </motion.div>
                    )}

                    {/* Mensagens de Sucesso */}
                    {success && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            className="flex items-center gap-3 p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100"
                        >
                            <div className="p-1.5 bg-white rounded-lg shadow-sm shrink-0">
                                <CheckCircle2 size={16} />
                            </div>
                            <p className="text-[11px] font-bold leading-tight">{success}</p>
                        </motion.div>
                    )}

                    {/* Botão de Submissão */}
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full relative overflow-hidden group py-4 sm:py-5 bg-slate-900 hover:bg-black disabled:bg-slate-200 disabled:cursor-not-allowed text-white rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] sm:text-xs shadow-2xl shadow-slate-900/20 transition-all duration-300"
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
                                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                                </>
                            )}
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-600 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    </button>
                </form>

                {/* Footer */}
                <div className="mt-8 text-center">
                    <p className="text-slate-300 font-bold uppercase tracking-[0.2em] text-[8px]">
                        © {new Date().getFullYear()} Progene · Melhoramento Genético Animal
                    </p>
                </div>
            </motion.div>
        </div>
    );
};

export default AuthScreen;
