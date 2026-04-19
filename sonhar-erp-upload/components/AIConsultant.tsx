
import React, { useState } from 'react';
import { AppState } from '../types';
import { getSmartInsights } from '../services/geminiService';
import { Sparkles, Loader2, Zap, BrainCircuit, Target, Lightbulb, TrendingUp } from 'lucide-react';

// Fix: Destructure missing 'equipment' from AppState props to satisfy type requirements
const AIConsultant: React.FC<AppState> = ({ transactions, inventory, projects, leads, bankAccounts, equipment }) => {
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<any>(null);

  const handleAnalyze = async () => {
    setLoading(true);
    // Fix: Pass 'equipment' as part of the AppState object to getSmartInsights
    const data = await getSmartInsights({ transactions, inventory, projects, leads, bankAccounts, equipment });
    setInsights(data);
    setLoading(false);
  };

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-10 text-white shadow-xl relative overflow-hidden border-b-8 border-emerald-800/30">
        <div className="absolute top-0 right-0 p-8 opacity-20">
          <BrainCircuit size={120} />
        </div>
        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center space-x-3 mb-4">
            <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
              <Sparkles className="text-white" size={24} />
            </div>
            <h2 className="text-2xl font-black uppercase tracking-tight">Analista Estratégico SONHAR</h2>
          </div>
          <p className="text-emerald-50 text-lg mb-8 font-medium">
            Deixe nossa Inteligência Artificial analisar a saúde das suas obras. Identificamos desvios de custo, gargalos comerciais e oportunidades de lucro em tempo real.
          </p>
          <button 
            onClick={handleAnalyze}
            disabled={loading}
            className="bg-white text-emerald-700 px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest flex items-center space-x-3 hover:bg-emerald-50 transition transform hover:scale-105 active:scale-95 disabled:opacity-70 disabled:scale-100 shadow-xl"
          >
            {loading ? (
              <Loader2 className="animate-spin" size={20} />
            ) : (
              <Zap size={20} />
            )}
            <span>{loading ? 'Processando dados...' : 'Executar Diagnóstico IA'}</span>
          </button>
        </div>
      </div>

      {insights && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
          {insights.insights.map((insight: any, idx: number) => (
            <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:border-emerald-300 transition-colors">
              <div className={`p-3 rounded-2xl w-fit mb-4 ${
                insight.priority === 'high' ? 'bg-red-50 text-red-600' :
                insight.priority === 'medium' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
              }`}>
                {idx === 0 ? <Target size={24} /> : idx === 1 ? <Lightbulb size={24} /> : <TrendingUp size={24} />}
              </div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">{insight.title}</h3>
              <p className="text-slate-500 text-sm leading-relaxed">{insight.description}</p>
              <div className="mt-4">
                <span className={`text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${
                  insight.priority === 'high' ? 'bg-red-100 text-red-700' :
                  insight.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {insight.priority}
                </span>
              </div>
            </div>
          ))}

          <div className="md:col-span-3 bg-slate-900 text-white p-10 rounded-[2.5rem] shadow-2xl mt-4 border-l-8 border-emerald-500">
             <div className="flex items-center space-x-4 mb-6">
               <div className="p-3 bg-emerald-600 rounded-2xl">
                 <Sparkles size={24} />
               </div>
               <h3 className="text-xl font-black uppercase tracking-widest">Plano de Ação Recomendado</h3>
             </div>
             <p className="text-emerald-50/70 text-lg italic leading-relaxed font-medium">
               "{insights.recommendation}"
             </p>
          </div>
        </div>
      )}

      {!insights && !loading && (
        <div className="text-center py-24 border-4 border-dashed border-slate-200 rounded-[3rem]">
          <div className="bg-slate-50 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-200">
            <BrainCircuit size={48} />
          </div>
          <h3 className="text-slate-400 font-black uppercase tracking-widest text-sm">Aguardando comando para análise...</h3>
        </div>
      )}
    </div>
  );
};

export default AIConsultant;
