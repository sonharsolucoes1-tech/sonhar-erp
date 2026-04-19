
import React, { useState, useMemo, useEffect } from 'react';
import { Project, BureaucracyStage, BureaucracyItem } from '../types';
import { 
  CheckCircle2, Circle, Clock, AlertTriangle, 
  ChevronDown, ChevronRight, FileCheck, ClipboardList,
  Calendar, Info, Save, Building2, HardHat
} from 'lucide-react';

interface BureaucracyProps {
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
}

const DEFAULT_STAGES: { name: string; items: string[] }[] = [
  { name: '1. Documentação Inicial', items: ['Escritura Pública do Terreno', 'Cartório e Matrícula', 'Upload do Documento'] },
  { name: '2. Alvará de Construção', items: ['Projeto Arquitetônico Aprovado', 'Memorial Descritivo', 'ART de Projeto e Execução', 'CNO (Cadastro Nacional de Obra)', 'Contratação Mão de Obra MEI'] },
  { name: '3. Habite-se (Prefeitura)', items: ['Habite-se Emitido', 'Certidão de Edificação', 'Pagamento de ISS da Obra'] },
  { name: '4. Averbação de Construção (Cartório)', items: ['ART', 'Habite-se', 'Certidão de Edificação', 'Alvará de Construção', 'Requerimento', 'Verificação Escritura (Nome Rua)'] },
  { name: '5. Inteiro Teor', items: ['Emissão Inteiro Teor', 'Validade (30 dias)', 'Cartório Emissor'] },
  { name: '6. Vistoria (Caixa e Prefeitura)', items: ['Documentos Reunidos', 'Data Agendada', 'Resultado da Vistoria'] },
  { name: '7. Laudo e Conformidade (Caixa)', items: ['Laudo Emitido', 'Aprovação do Cliente', 'RCPM - Seguro', 'SCPO'] },
  { name: '8. Contrato (Caixa)', items: ['Taxa da Caixa Paga', 'Transferência ITIV Prefeitura', 'Escrituração e Averbação Contrato', 'Contrato Caixa Assinado'] },
  { name: '9. Correspondência', items: ['Garantia Recebimento Valor', 'Documentos Enviados', 'Previsão de Retorno'] },
  { name: '10. Entrega', items: ['Manual do Proprietário', 'Garantia de Obra', 'Ata de Entrega Assinada', 'Data de Entrega Definida'] },
  { name: '11. Fiscal', items: ['Pagamento Imposto Receita', 'Comprovante de Pagamento', 'Referência Gerada'] },
];

const Bureaucracy: React.FC<BureaucracyProps> = ({ projects, setProjects }) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [expandedStages, setExpandedStages] = useState<string[]>([]);

  // AUTO-SELEÇÃO: Garante que a primeira obra seja selecionada assim que a lista carregar
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      setSelectedProjectId(projects[0].id);
      // Expande o primeiro estágio por padrão para dar boas-vindas
      setExpandedStages(['stage-0']);
    }
  }, [projects, selectedProjectId]);

  const selectedProject = useMemo(() => 
    projects.find(p => p.id === selectedProjectId),
  [projects, selectedProjectId]);

  // Inicializa ou recupera os estágios burocráticos do projeto
  const bureaucracy = useMemo(() => {
    if (!selectedProject) return [];
    if (selectedProject.bureaucracy && selectedProject.bureaucracy.length > 0) {
      return selectedProject.bureaucracy;
    }
    // Cria o template inicial se não existir
    return DEFAULT_STAGES.map((s, idx) => ({
      id: `stage-${idx}`,
      name: s.name,
      status: 'pending' as const,
      items: s.items.map((label, i) => ({
        id: `item-${idx}-${i}`,
        label,
        completed: false
      }))
    })) as BureaucracyStage[];
  }, [selectedProject]);

  const toggleStage = (stageId: string) => {
    setExpandedStages(prev => 
      prev.includes(stageId) ? prev.filter(id => id !== stageId) : [...prev, stageId]
    );
  };

  const updateItem = (stageId: string, itemId: string, completed: boolean) => {
    if (!selectedProjectId) return;

    const updatedBureaucracy = bureaucracy.map(stage => {
      if (stage.id === stageId) {
        const updatedItems = stage.items.map(item => 
          item.id === itemId ? { ...item, completed } : item
        );
        const allCompleted = updatedItems.every(i => i.completed);
        const someCompleted = updatedItems.some(i => i.completed);
        return {
          ...stage,
          items: updatedItems,
          status: allCompleted ? 'completed' : someCompleted ? 'in_progress' : 'pending'
        } as BureaucracyStage;
      }
      return stage;
    });

    setProjects(prev => prev.map(p => 
      p.id === selectedProjectId ? { ...p, bureaucracy: updatedBureaucracy } : p
    ));
  };

  const progress = useMemo(() => {
    if (bureaucracy.length === 0) return 0;
    const totalItems = bureaucracy.reduce((acc, stage) => acc + stage.items.length, 0);
    const completedItems = bureaucracy.reduce((acc, stage) => 
      acc + stage.items.filter(i => i.completed).length, 0);
    return totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
  }, [bureaucracy]);

  return (
    <div className="flex flex-col xl:flex-row h-full gap-8 animate-in fade-in duration-500">
      {/* Sidebar de Obras */}
      <aside className="w-full xl:w-80 bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col shrink-0 h-fit xl:h-auto max-h-[80vh]">
        <div className="p-8 border-b border-slate-100 bg-slate-50/50">
          <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest flex items-center">
            <Building2 size={16} className="mr-2" /> Selecionar Unidade
          </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
          {projects.map(p => (
            <button 
              key={p.id}
              onClick={() => setSelectedProjectId(p.id)}
              className={`w-full p-5 rounded-2xl text-left transition-all border ${
                selectedProjectId === p.id 
                  ? 'bg-emerald-600 border-emerald-600 shadow-lg shadow-emerald-200 text-white transform scale-[1.02]' 
                  : 'bg-white border-transparent text-slate-600 hover:bg-slate-50'
              }`}
            >
              <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${selectedProjectId === p.id ? 'opacity-80' : 'text-slate-400'}`}>{p.code}</p>
              <h4 className="text-sm font-black truncate">{p.name}</h4>
              {p.bureaucracy && (
                 <div className="mt-2 h-1 bg-black/10 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-white transition-all duration-500" 
                      style={{ width: `${Math.round(((p.bureaucracy.reduce((a,s)=>a+s.items.filter(i=>i.completed).length,0))/(p.bureaucracy.reduce((a,s)=>a+s.items.length,0)))*100)}%` }} 
                    />
                 </div>
              )}
            </button>
          ))}
          {projects.length === 0 && (
            <div className="p-10 text-center">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Nenhuma obra cadastrada no sistema.</p>
            </div>
          )}
        </div>
      </aside>

      {/* Painel Central de Burocracia */}
      <main className="flex-1 space-y-8">
        {selectedProject ? (
          <>
            <div className="bg-slate-950 rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden border-b-8 border-emerald-600">
              <div className="absolute top-0 right-0 p-12 opacity-5"><FileCheck size={140} /></div>
              <div className="relative z-10">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-6">
                  <div>
                    <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest block mb-2">Checklist Jurídico e Documental</span>
                    <h2 className="text-3xl font-black tracking-tight">{selectedProject.name}</h2>
                    <p className="text-slate-500 font-bold text-sm mt-1">{selectedProject.address}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-5xl font-black text-emerald-500 tracking-tighter">{progress}%</p>
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-500 mt-2">Documentação Concluída</p>
                  </div>
                </div>
                <div className="h-4 bg-white/5 rounded-full overflow-hidden border border-white/10">
                  <div className="h-full bg-emerald-500 transition-all duration-1000 ease-out shadow-[0_0_20px_rgba(16,185,129,0.5)]" style={{ width: `${progress}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 pb-12">
              {bureaucracy.map((stage) => {
                const isExpanded = expandedStages.includes(stage.id);
                const isCompleted = stage.status === 'completed';
                const isInProgress = stage.status === 'in_progress';

                return (
                  <div key={stage.id} className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden transition-all duration-300">
                    <button 
                      onClick={() => toggleStage(stage.id)}
                      className={`w-full p-6 flex items-center justify-between transition-colors ${
                        isCompleted ? 'bg-emerald-50/30' : isInProgress ? 'bg-amber-50/20' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center space-x-6">
                        <div className={`p-3 rounded-2xl ${
                          isCompleted ? 'bg-emerald-600 text-white' : 
                          isInProgress ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-400'
                        }`}>
                          {isCompleted ? <CheckCircle2 size={24} /> : isInProgress ? <Clock size={24} /> : <Circle size={24} />}
                        </div>
                        <div className="text-left">
                          <h4 className={`text-lg font-black ${isCompleted ? 'text-emerald-900' : 'text-slate-800'}`}>
                            {stage.name}
                          </h4>
                          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                            {stage.items.filter(i => i.completed).length} de {stage.items.length} itens prontos
                          </p>
                        </div>
                      </div>
                      <div className="text-slate-300">
                        {isExpanded ? <ChevronDown size={24} /> : <ChevronRight size={24} />}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="p-8 bg-white border-t border-slate-100 animate-in slide-in-from-top-4 duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {stage.items.map((item) => (
                            <div 
                              key={item.id} 
                              onClick={() => updateItem(stage.id, item.id, !item.completed)}
                              className={`p-5 rounded-2xl border-2 flex items-center justify-between cursor-pointer transition-all ${
                                item.completed 
                                  ? 'bg-emerald-50 border-emerald-100 text-emerald-900' 
                                  : 'bg-white border-slate-100 text-slate-500 hover:border-slate-200'
                              }`}
                            >
                              <div className="flex items-center space-x-4">
                                <div className={item.completed ? 'text-emerald-600' : 'text-slate-200'}>
                                  {item.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                                </div>
                                <span className={`text-sm font-bold uppercase tracking-tight ${item.completed ? 'text-emerald-900' : 'text-slate-400'}`}>
                                  {item.label}
                                </span>
                              </div>
                              {item.label.includes('Inteiro Teor') && (
                                <div className="bg-amber-100 p-1.5 rounded-lg text-amber-600 flex items-center space-x-1" title="Vencimento Crítico (30 dias)">
                                  <AlertTriangle size={14} />
                                  <span className="text-[8px] font-black uppercase">Monitorar</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        
                        <div className="mt-8 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4">
                           <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                             <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Previsão Estimada</p>
                             <div className="flex items-center space-x-2 text-xs font-black text-slate-700">
                               <Calendar size={14} className="text-emerald-600" />
                               <span>SLA Padrão: 12 dias úteis</span>
                             </div>
                           </div>
                           <div className="bg-slate-50 p-4 rounded-xl md:col-span-2 border border-slate-100">
                             <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Notas de Protocolo</p>
                             <input placeholder="Digite números de protocolo ou notas aqui..." className="bg-transparent border-none p-0 text-xs w-full focus:ring-0 font-bold text-slate-600 placeholder:text-slate-300" />
                           </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="h-[60vh] flex flex-col items-center justify-center text-center p-20 border-4 border-dashed border-slate-200 rounded-[3rem]">
            <div className="bg-slate-100 p-8 rounded-full mb-6 text-slate-300">
              <ClipboardList size={64} />
            </div>
            <h3 className="text-2xl font-black text-slate-400 uppercase tracking-widest">Aguardando Obra...</h3>
            <p className="text-slate-400 mt-2 max-w-xs font-medium">Selecione uma unidade na lateral para carregar o checklist jurídico.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default Bureaucracy;
