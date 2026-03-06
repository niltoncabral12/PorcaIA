
import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface PremiumStatCardProps {
    icon: React.ReactNode;
    label: string;
    value: string | number;
    color: string;
    trend?: 'up' | 'down';
    inverseTrend?: boolean;
}

const PremiumStatCard: React.FC<PremiumStatCardProps> = ({
    icon,
    label,
    value,
    color,
    trend,
    inverseTrend
}) => {
    const isPositive = inverseTrend ? trend === 'down' : trend === 'up';

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{
                y: -10,
                scale: 1.02,
                boxShadow: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)"
            }}
            className="relative group overflow-hidden glass-card p-6 rounded-[2.5rem] border border-white hover:border-blue-100 transition-all duration-300"
        >
            {/* Background Glow Effect */}
            <div className={`absolute -right-8 -bottom-8 w-32 h-32 rounded-full opacity-10 group-hover:opacity-20 transition-opacity duration-500 blur-3xl ${color.replace('text-', 'bg-')}`} />

            <div className="relative z-10 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <div className={`p-3 rounded-2xl transition-all duration-500 bg-white/50 shadow-sm border border-white/40 group-hover:scale-110 ${color}`}>
                        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<{ size?: number }>, { size: 24 }) : icon}
                    </div>

                    {trend && (
                        <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tight ${isPositive ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'
                            }`}>
                            {trend === 'up' ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                            {isPositive ? 'Excelente' : 'Atenção'}
                        </div>
                    )}
                </div>

                <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">{label}</p>
                    <div className="flex items-baseline gap-2">
                        <p className="text-3xl font-black text-slate-800 tracking-tighter leading-tight group-hover:text-blue-600 transition-colors">
                            {value}
                        </p>
                    </div>
                </div>

                {/* Progress bar subtle indicator if needed - optional enhancement */}
                <div className="h-1.5 w-full bg-slate-100/50 rounded-full overflow-hidden">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: '100%' }}
                        transition={{ duration: 1, delay: 0.5 }}
                        className={`h-full opacity-30 ${color.replace('text-', 'bg-')}`}
                    />
                </div>
            </div>
        </motion.div>
    );
};

export default PremiumStatCard;
