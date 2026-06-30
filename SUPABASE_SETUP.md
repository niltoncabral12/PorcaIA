# 🚀 Guia de Configuração - Supabase Novo

## ✅ Passo 1: Variáveis de Ambiente Atualizadas

O arquivo `.env` foi atualizado com as novas chaves do Supabase:

```env
VITE_SUPABASE_URL=https://kndiayrrerpvcvfxsbwx.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_O8pcbrE4-wGEdKoFQIZP_Q_kTtbme0Q
```

## ✅ Passo 2: Criar as Tabelas no Supabase

### Opção A: Via SQL Editor (Recomendado)

1. **Acesse o Supabase Console:**
   - URL: https://supabase.co/
   - Faça login com sua conta

2. **Vá para seu projeto:** `kndiayrrerpvcvfxsbwx`

3. **Abra o SQL Editor:**
   - No menu lateral, clique em **"SQL Editor"**
   - Clique em **"New Query"**

4. **Copie e cole todo o SQL:**
   - Abra o arquivo: `supabase/migrations/20260630_complete_schema.sql`
   - Copie TODO o conteúdo
   - Cole na janela do SQL Editor do Supabase

5. **Execute:**
   - Clique no botão **"Run"** (ou pressione `Ctrl + Enter`)
   - Aguarde a execução

### Opção B: Via CLI (Se tiver Supabase CLI instalado)

```bash
supabase db push --local
```

## 📊 Tabelas Criadas

O script cria as seguintes tabelas:

| Tabela | Descrição |
|--------|-----------|
| **properties** | Fazendas/Propriedades |
| **producers** | Matrizes (Fêmeas) e Reprodutores (Machos) |
| **reproductive_cycles** | Ciclos reprodutivos |
| **farrowing_records** | Registros de partos |
| **piglets** | Dados individuais de leitões |
| **service_receipts** | Recibos de serviço |
| **app_state** | Estado da aplicação (sincronização) |

## 🔒 Segurança (RLS)

Todas as tabelas têm:
- ✅ **Row Level Security (RLS)** habilitado
- ✅ **Políticas de acesso** restritivas (cada usuário vê apenas seus dados)
- ✅ **Indexes** para performance otimizada

## 🔄 Próximos Passos

1. **Reinicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```

2. **Faça login** na aplicação com uma conta do Supabase

3. **A aplicação sincronizará automaticamente** com o novo banco de dados

## ⚠️ Importante

- Guarde as chaves do Supabase em local seguro
- Nunca coloque o `.env` no repositório (já está no `.gitignore`)
- As chaves fornecidas são seguras para uso em frontend (anon key)

## 🆘 Troubleshooting

Se algo não funcionar:

1. **Verifique se todas as tabelas foram criadas:**
   - No Supabase, vá para **"Table Editor"**
   - Você deve ver 7 tabelas

2. **Limpe o cache do navegador:**
   - `Ctrl + Shift + Delete` (Chrome/Edge/Firefox)

3. **Verifique o console do navegador:**
   - Pressione `F12` e vá para a aba **"Console"**
   - Procure por erros vermelhos

4. **Reinicie o servidor:**
   ```bash
   npm run dev
   ```

---

**✅ Pronto!** Seu sistema está configurado com o novo Supabase.
