
import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, TrendingUp, Lightbulb } from 'lucide-react';
import { motion } from 'framer-motion';

import { useApp } from '../context/AppContext';

interface SmartInsightsProps { }

const SmartInsights: React.FC<SmartInsightsProps> = () => {
  const { state } = useApp();
  const [insights, setInsights] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const generateInsights = useCallback(async () => {
    const filteredCycles = state.cycles.filter(c => !state.activeProducerId || c.producerId === state.activeProducerId);

    if (filteredCycles.length === 0) {
      setInsights('Adicione alguns ciclos reprodutivos para receber insights inteligentes sobre sua produção.');
      return;
    }

    setLoading(true);
    try {
      const dataSummary = {
        totalCycles: filteredCycles.length,
        totalSows: filteredCycles.reduce((acc, c) => acc + c.sows.length, 0),
        protocols: filteredCycles.map(c => c.hormoneType),
        breeds: filteredCycles.flatMap(c => c.sows.map(s => s.breed)),
        categories: filteredCycles.flatMap(c => c.sows.map(s => s.category))
      };

      // A geração roda no servidor (api/gemini-insights.ts) para que a chave
      // do Gemini nunca seja exposta no bundle do cliente.
      const res = await fetch('/api/gemini-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataSummary }),
      });

      if (!res.ok) {
        if (res.status === 404) {
          // Rota de API indisponível: típico em `npm run dev` (Vite puro),
          // onde funções serverless não rodam. Funciona normalmente quando
          // publicado na Vercel (ou via `vercel dev`).
          setInsights('Insights de IA disponíveis apenas no ambiente publicado (Vercel).');
          return;
        }
        throw new Error('Falha ao gerar insights');
      }

      const data = await res.json();
      setInsights(data.text || 'Não foi possível gerar insights no momento.');
    } catch (error) {
      console.error('Error generating insights:', error);
      setInsights('Erro ao conectar com a inteligência Progene. Verifique sua conexão.');
    } finally {
      setLoading(false);
    }
  }, [state.cycles, state.activeProducerId]);

  useEffect(() => {
    generateInsights();
  }, [generateInsights]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl p-6 shadow-sm border border-blue-100 overflow-hidden relative"
    >
      <div className="absolute top-0 right-0 p-4 opacity-10">
        <Sparkles size={80} className="text-blue-600" />
      </div>

      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
          <Lightbulb size={20} />
        </div>
        <h3 className="text-lg font-bold text-slate-800">Insights Inteligentes Progene</h3>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="h-4 bg-slate-100 rounded animate-pulse w-3/4"></div>
          <div className="h-4 bg-slate-100 rounded animate-pulse w-full"></div>
          <div className="h-4 bg-slate-100 rounded animate-pulse w-2/3"></div>
        </div>
      ) : (
        <div className="prose prose-slate max-w-none">
          <div className="text-slate-600 whitespace-pre-line leading-relaxed">
            {insights}
          </div>
        </div>
      )}

      <button
        onClick={generateInsights}
        disabled={loading}
        className="mt-4 text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors"
      >
        <TrendingUp size={14} />
        Atualizar Análise
      </button>
    </motion.div>
  );
};

export default SmartInsights;
