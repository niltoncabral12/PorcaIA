# Progene - Melhoramento Genético Animal

O **Progene** é uma plataforma avançada de gestão e controle reprodutivo para suinocultura, focada em produtores que buscam excelência técnica e aumento de produtividade através de dados precisos e inteligência artificial.

## 🚀 Funcionalidades Principais

- **📊 Dashboard Inteligente**: Visão em tempo real do status do plantel, alertas de atividades e métricas de desempenho.
- **🧬 Controle Reprodutivo**: Gestão completa de ciclos, desde a inseminação até o desmame.
- **🤖 Insights com IA**: Integração com Google Gemini para análise preditiva e recomendações técnicas.
- **📱 Gestão de Produtores**: Cadastro e acompanhamento individualizado de múltiplas propriedades.
- **📅 Agenda Técnica**: Cronograma automatizado de partos, desmames e coberturas.
- **📈 Indicadores Avançados**: KPIs de produtividade anual, taxa de paridade e performance por matriz.

## 🛠️ Tecnologias Utilizadas

- **Frontend**: React + TypeScript + Vite
- **Estilização**: TailwindCSS + Framer Motion (Animações Premium)
- **Backend/Auth**: Supabase (PostgreSQL + Auth)
- **IA**: Google Generative AI (Gemini)
- **Ícones**: Lucide React

## 📦 Configuração Local

### Pré-requisitos
- Node.js (v18 ou superior)
- NPM ou Yarn

### Instalação

1. Clone o repositório:
   ```bash
   git clone [URL-DO-REPOSITORIO]
   ```

2. Instale as dependências:
   ```bash
   npm install
   ```

3. Configure as variáveis de ambiente:
   Crie um arquivo `.env` na raiz do projeto seguindo o modelo:
   ```env
   VITE_GEMINI_API_KEY=sua_chave_gemini
   VITE_SUPABASE_URL=sua_url_supabase
   VITE_SUPABASE_ANON_KEY=sua_chave_anonima_supabase
   ```

4. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```

## 📄 Licença

Este projeto é de uso exclusivo para a Progene Sociedade Unipessoal, Lda.

## 🚀 Deploy no Vercel

Este projeto está configurado para deploy imediato no **Vercel**:

1. Conecte seu repositório GitHub ao Vercel.
2. O Vercel detectará automaticamente o framework **Vite**.
3. **Importante**: Configure as seguintes variáveis de ambiente no dashboard do Vercel:
   - `VITE_GEMINI_API_KEY`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

O roteamento SPA e o build já estão otimizados via `vercel.json`.

---
Desenvolvido por **Antigravity AI Agent** para Progene.
