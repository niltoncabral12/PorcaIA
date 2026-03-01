
import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CatalogSectionProps {
  title: string;
  items: string[];
  onAdd: (val: string) => void;
  onRemove: (val: string) => void;
}

const CatalogSection: React.FC<CatalogSectionProps> = ({ title, items, onAdd, onRemove }) => {
  const [val, setVal] = useState('');

  const handleAdd = () => {
    if (val.trim()) {
      onAdd(val.trim());
      setVal('');
    }
  };

  return (
    <div className="space-y-6">
      <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">{title}</h5>
      <div className="flex gap-3">
        <input 
          type="text" 
          placeholder="Adicionar..."
          className="flex-1 px-5 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-600 bg-slate-50 transition-all"
          value={val}
          onChange={e => setVal(e.target.value)}
          onKeyDown={e => { if(e.key === 'Enter') handleAdd(); }}
        />
        <button 
          onClick={handleAdd}
          className="bg-blue-600 text-white p-3.5 rounded-2xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20"
        >
          <Plus size={20} />
        </button>
      </div>
      <div className="flex flex-wrap gap-2.5 max-h-60 overflow-y-auto pr-2 custom-scrollbar">
        <AnimatePresence>
          {items.map(item => (
            <motion.span 
              key={item} 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="inline-flex items-center gap-2.5 bg-white px-4 py-2 rounded-xl border border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-600 shadow-sm hover:border-slate-200 transition-all group"
            >
              {item}
              <button 
                onClick={() => onRemove(item)} 
                className="text-slate-300 hover:text-rose-500 transition-colors"
              >
                <Trash2 size={14} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default CatalogSection;
