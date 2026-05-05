import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
    console.warn('⚠️ Atenção: As variáveis de ambiente do Supabase não foram configuradas. O sistema funcionará apenas localmente sem persistência remota.');
}

// Inicializa o cliente mesmo se vazio (o createClient vai falhar internamente em chamadas, mas não quebra o bundle)
export const supabase = createClient(
    supabaseUrl || 'https://placeholder-url.supabase.co', 
    supabaseAnonKey || 'placeholder-key'
);
