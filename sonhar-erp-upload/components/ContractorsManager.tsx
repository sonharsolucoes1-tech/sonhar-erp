
import React, { useMemo } from 'react';
import { Project } from '../types';
import { Briefcase, AlertTriangle, Calendar, TrendingUp, CheckCircle2, Search } from 'lucide-react';

interface ContractorsManagerProps {
  projects: Project[];
}

const ContractorsManager: React.FC<ContractorsManagerProps> = ({ projects }) => {
  const [searchTerm, setSearchTerm] = React.useState('');

  const totals = useMemo(() => {
    const allContractors = projects.map(p => {
      const labor = (p.costs || []).filter(c => c.category === 'Mão de Obra').reduce((acc, c) => acc + c.amount, 0);
      const total = p.contractorTotalValue || 0;
      return { labor, total };
    }).filter(c => c.total > 0);

    const totalContracted = allContractors.reduce((acc, c) => acc + c.total, 0);
    const totalPaid = allContractors.reduce((acc, c) => acc + c.labor, 0);
    const alerts = allContractors.filter(c => (c.labor / c.total) >= 0.8).length;

    return { totalContracted, totalPaid, alerts, count: allContractors.length };
  }, [projects]);

  const contractorData = useMemo(() => {
    return projects.map(project => {
      const laborCosts = (project.costs || []).filter(c => c.category === 'Mão de Obra');
      const currentCost = laborCosts.reduce((acc, c) => acc + c.amount, 0);
      const totalContracted = project.contractorTotalValue || 0;
      const weeksDeposited = laborCosts.length;
      const percentage = totalContracted > 0 ? (currentCost / totalContracted) * 100 : 0;
      
      const isOverLimit = percentage > 100;
      const isCompleted = Math.abs(percentage - 100) < 0.01;
      const isNearLimit = percentage >= 80 && percentage < 100;

      return {
        projectId: project.id,
        projectName: project.name,
        projectCode: project.code,
        currentCost,
        totalContracted,
        weeksDeposited,
        percentage,
        isNearLimit,
        isOverLimit,
        isCompleted,
        lastPayment: laborCosts.length > 0 ? laborCosts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0].date : null
      };
    })
    .filter(c => c.totalContracted > 0)
    .filter(c => 
      c.projectName.toLowerCase().includes(searchTerm.toLowerCase()) || 
      c.projectCode.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [projects, searchTerm]);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm gap-6">
        <div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight flex items-center">
            <Briefcase className="mr-3 text-emerald-600" size={28} />
            Gestão de Empreitadas
          </h2>
          <p className="text-slate-500 text-sm font-medium">Acompanhamento de pagamentos de mão de obra e saldo de contratos.</p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Buscar obra ou código..." 
            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition font-bold text-sm text-slate-900"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Resumo Global */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-900 p-8 rounded-[2rem] text-white shadow-xl">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-500 mb-2">Total Contratado</p>
          <h3 className="text-3xl font-black">R$ {totals.totalContracted.toLocaleString()}</h3>
          <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-widest">{totals.count} Obras com Empreitada</p>
        </div>
        <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mb-2">Total Pago (Acumulado)</p>
          <h3 className="text-3xl font-black text-slate-900">R$ {totals.totalPaid.toLocaleString()}</h3>
          <div className="mt-3 h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-600" style={{ width: `${(totals.totalPaid / totals.totalContracted) * 100}%` }} />
          </div>
        </div>
        <div className={`p-8 rounded-[2rem] border shadow-sm flex flex-col justify-center ${totals.alerts > 0 ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
          <div className="flex items-center space-x-3 mb-2">
            <AlertTriangle className={totals.alerts > 0 ? 'text-amber-600' : 'text-emerald-600'} size={20} />
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Obras em Alerta (+80%)</p>
          </div>
          <h3 className={`text-3xl font-black ${totals.alerts > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{totals.alerts}</h3>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {contractorData.map((data) => (
          <div key={data.projectId} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:border-emerald-400 transition-all group">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex-1 min-w-[200px]">
                <div className="flex items-center space-x-3 mb-1">
                  <h3 className="text-lg font-black text-slate-900">{data.projectName}</h3>
                  <span className="text-[10px] font-black bg-slate-100 text-slate-500 px-2 py-0.5 rounded uppercase tracking-widest">{data.projectCode}</span>
                </div>
                <p className="text-xs text-slate-400 font-medium">Último depósito: {data.lastPayment ? new Date(data.lastPayment).toLocaleDateString('pt-BR') : 'Nenhum'}</p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 flex-[3]">
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Custo Atual</p>
                  <p className="text-sm font-black text-slate-900">R$ {data.currentCost.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Custo Total</p>
                  <p className="text-sm font-black text-slate-500">R$ {data.totalContracted.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Semanas Depositadas</p>
                  <div className="flex items-center space-x-2">
                    <Calendar size={12} className="text-emerald-600" />
                    <p className="text-sm font-black text-slate-900">{data.weeksDeposited} depósitos</p>
                  </div>
                </div>
                <div className="flex flex-col justify-center">
                  <div className="flex justify-between items-center mb-1">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Progresso</p>
                    <span className={`text-[10px] font-black ${data.isOverLimit ? 'text-red-600' : data.isNearLimit ? 'text-amber-600' : 'text-emerald-600'}`}>
                      {data.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${data.isOverLimit ? 'bg-red-600' : data.isNearLimit ? 'bg-amber-600' : 'bg-emerald-600'}`}
                      style={{ width: `${Math.min(data.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center lg:justify-end min-w-[140px]">
                {data.isOverLimit ? (
                  <div className="flex items-center space-x-2 text-red-600 bg-red-50 px-4 py-2 rounded-xl border border-red-100 animate-pulse w-full justify-center">
                    <AlertTriangle size={16} />
                    <span className="text-[10px] font-black uppercase tracking-widest">Estourado</span>
                  </div>
                ) : data.isCompleted ? (
                  <div className="flex items-center space-x-2 text-emerald-600 bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100 w-full justify-center">
                    <CheckCircle2 size={16} />
                    <span className="text-[10px] font-black uppercase tracking-widest">Finalizado</span>
                  </div>
                ) : data.isNearLimit ? (
                  <div className="flex items-center space-x-2 text-amber-600 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100 w-full justify-center">
                    <AlertTriangle size={16} />
                    <span className="text-[10px] font-black uppercase tracking-widest">Atenção</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2 text-slate-400 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 w-full justify-center">
                    <TrendingUp size={16} />
                    <span className="text-[10px] font-black uppercase tracking-widest">Em Dia</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {contractorData.length === 0 && (
          <div className="bg-white p-20 rounded-[2.5rem] border border-slate-200 text-center">
            <Briefcase size={48} className="mx-auto text-slate-200 mb-4" />
            <p className="text-slate-400 font-bold">Nenhuma empreitada encontrada com os critérios atuais.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContractorsManager;
