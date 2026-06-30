// Função serverless (Vercel) que gera os "Insights Inteligentes" via Gemini.
//
// Por que isto existe: a API key do Gemini NÃO deve ser exposta no bundle do
// cliente (qualquer variável VITE_* é pública e pode ser extraída do JS por
// qualquer visitante). Esta função roda no servidor e usa GEMINI_API_KEY
// (SEM o prefixo VITE_), configurada apenas no painel da Vercel.
//
// Funciona apenas quando publicada na Vercel (ou via `vercel dev` localmente).
// Em `npm run dev` (Vite puro) esta rota não existe — ver fallback no cliente
// em components/SmartInsights.tsx.
import { GoogleGenAI } from '@google/genai';

interface DataSummary {
  totalCycles: number;
  totalSows: number;
  protocols: string[];
  breeds: string[];
  categories: string[];
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: 'GEMINI_API_KEY não configurada no servidor.' });
    return;
  }

  const dataSummary = req.body?.dataSummary as DataSummary | undefined;
  if (!dataSummary) {
    res.status(400).json({ error: 'dataSummary é obrigatório.' });
    return;
  }

  const prompt = `
    Você é um especialista em reprodução suína da Progene.
    Analise os seguintes dados de produção e forneça 3 insights curtos e práticos (em português de Portugal) para o produtor.
    Foque em: eficiência reprodutiva, escolha de protocolos hormonais e manejo de nulíparas vs multíparas.

    Dados: ${JSON.stringify(dataSummary)}

    Formate a resposta como uma lista de 3 pontos, cada um começando com um emoji relevante.
  `;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-1.5-flash',
      contents: prompt,
    });
    res.status(200).json({ text: response.text || '' });
  } catch (err) {
    console.error('Erro ao gerar insights via Gemini:', err);
    res.status(502).json({ error: 'Erro ao conectar com a inteligência Progene.' });
  }
}
