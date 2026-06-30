// Função serverless (Vercel) que valida o código de convite usado no registro
// de novos técnicos. Mantém o código fora do bundle público (ao contrário de
// uma variável VITE_*, que qualquer visitante poderia ler no JS).
//
// LIMITAÇÃO IMPORTANTE: isto é apenas uma barreira na UI. Como a chave anon
// do Supabase é pública por design, alguém com conhecimento técnico pode
// chamar `supabase.auth.signUp` diretamente, ignorando esta tela. A proteção
// definitiva é desativar o cadastro público no painel do Supabase
// (Authentication → Settings → "Allow new users to sign up") e convidar
// técnicos manualmente (Authentication → Users → Invite).
export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const expectedCode = process.env.INVITE_CODE;
  if (!expectedCode) {
    // Sem código configurado no servidor: não bloqueia o registro, mas avisa.
    res.status(200).json({ valid: true, warning: 'INVITE_CODE não configurado no servidor.' });
    return;
  }

  const code = (req.body?.code || '').trim();
  res.status(200).json({ valid: code.length > 0 && code === expectedCode });
}
