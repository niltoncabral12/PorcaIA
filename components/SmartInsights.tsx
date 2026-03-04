
import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, TrendingUp, Lightbulb } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { AppState } from '../types';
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
      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || '' });
      const model = "gemini-1.5-flash";

      const dataSummary = {
        totalCycles: filteredCycles.length,
        totalSows: filteredCycles.reduce((acc, c) => acc + c.sows.length, 0),
        protocols: filteredCycles.map(c => c.hormoneType),
        breeds: filteredCycles.flatMap(c => c.sows.map(s => s.breed)),
        categories: filteredCycles.flatMap(c => c.sows.map(s => s.category))
      };

      const prompt = `
        Você é um especialista em reprodução suína da Progene. 
        Analise os seguintes dados de produção e forneça 3 insights curtos e práticos (em português de Portugal) para o produtor.
        Foque em: eficiência reprodutiva, escolha de protocolos hormonais e manejo de nulíparas vs multíparas.
        
        Dados: ${JSON.stringify(dataSummary)}
        
        Formate a resposta como uma lista de 3 pontos, cada um começando com um emoji relevante.
      `;

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      setInsights(response.text || 'Não foi possível gerar insights no momento.');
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
