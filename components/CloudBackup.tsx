
import React, { useState } from 'react';
import { Cloud, Check, Loader2, AlertCircle, ExternalLink, RotateCcw } from 'lucide-react';
import { blobService } from '../services/blobService';
import { AppState } from '../types';
import { motion, AnimatePresence } from 'framer-motion';

interface Props {
  state: AppState;
}

const CloudBackup: React.FC<Props> = ({ state }) => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCloudBackup = async () => {
    setStatus('loading');
    setError(null);
    try {
      const filename = `backups/progene_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const content = JSON.stringify(state, null, 2);
      const uploadedUrl = await blobService.upload(filename, content);
      setUrl(uploadedUrl);
      setStatus('success');
    } catch (err) {
      const error = err as Error;
      console.error(error);
      setError(error.message || 'Erro ao realizar backup na nuvem');
      setStatus('error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-6">
        <div className="bg-indigo-600 w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
          <Cloud size={32} />
        </div>
        <div className="flex-1">
          <h4 className="text-xl font-black text-slate-800 tracking-tight">Backup em Nuvem</h4>
          <p className="text-sm text-slate-500 font-medium leading-relaxed">
            Salve uma cópia de segurança diretamente nos servidores da Vercel.
          </p>
        </div>
      </div>
      
      <AnimatePresence mode="wait">
        {status === 'idle' && (
          <motion.button 
            key="idle"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            onClick={handleCloudBackup}
            className="w-full py-5 rounded-2xl bg-indigo-600 text-white font-black uppercase tracking-widest text-xs hover:bg-indigo-700 transition-all flex items-center justify-center gap-3 shadow-xl shadow-indigo-500/20"
          >
            <Cloud size={20} /> Realizar Backup Agora
          </motion.button>
        )}

        {status === 'loading' && (
          <motion.div 
            key="loading"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="w-full py-5 rounded-2xl bg-slate-100 text-slate-500 font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3"
          >
            <Loader2 size={20} className="animate-spin" /> Processando...
          </motion.div>
        )}

        {status === 'success' && (
          <motion.div 
            key="success"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <div className="w-full py-5 rounded-2xl bg-emerald-50 text-emerald-700 font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3 border border-emerald-100">
              <Check size={20} /> Backup Concluído!
            </div>
            {url && (
              <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden">
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2">Link do Arquivo:</p>
                <a 
                  href={url} 
                  target="_blank" 
                  rel="noreferrer" 
                  className="text-xs text-blue-600 font-bold break-all hover:underline flex items-center gap-2"
                >
                  <ExternalLink size={14} /> {url.split('/').pop()}
                </a>
              </div>
            )}
            <button 
              onClick={() => setStatus('idle')}
              className="flex items-center justify-center gap-2 text-[10px] text-slate-400 hover:text-slate-600 font-black uppercase tracking-widest w-full transition-colors"
            >
              <RotateCcw size={12} /> Realizar outro backup
            </button>
          </motion.div>
        )}

        {status === 'error' && (
          <motion.div 
            key="error"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <div className="w-full py-5 rounded-2xl bg-rose-50 text-rose-700 font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3 border border-rose-100">
              <AlertCircle size={20} /> Erro no Backup
            </div>
            <p className="text-xs text-rose-500 text-center font-bold">{error}</p>
            <button 
              onClick={handleCloudBackup}
              className="w-full py-4 rounded-2xl border-2 border-indigo-100 text-indigo-700 font-black uppercase tracking-widest text-xs hover:bg-indigo-50 transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw size={18} /> Tentar Novamente
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CloudBackup;
