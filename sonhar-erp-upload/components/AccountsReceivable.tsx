
import React, { useMemo, useState } from 'react';
import { Project, CommercialLead, Installment, Transaction, TransactionType, CostEntry } from '../types';
import { sendTelegramNotification } from '../services/telegramService';
import { 
  ArrowUpCircle, Calendar, Plus, X, 
  CheckCircle, AlertCircle, DollarSign, ArrowRight,
  TrendingUp, Building2, Wallet, Search,
  Save, History, Clock, Loader2, Trash2
} from 'lucide-react';

interface AccountsReceivableProps {
  leads: CommercialLead[];
  setLeads: React.Dispatch<React.SetStateAction<CommercialLead[]>>;
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  bankAccounts: any[];
}

const AccountsReceivable: React.FC<AccountsReceivableProps> = ({ 
  leads, setLeads, projects, setProjects, setTransactions, bankAccounts 
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  
  const today = new Date().toISOString().split('T')[0];

  const stats = useMemo(() => {
    let totalVGV = 0;
    let totalReceived = 0;
    let totalPending = 0;
    let totalOverdue = 0;

    leads.forEach(l => {
      if (l.status === 'signed' || l.status === 'approved') {
        totalVGV += l.value;
        (l.installments || []).forEach(inst => {
          if (inst.status === 'received') totalReceived += inst.value;
          else if (inst.dueDate < today) totalOverdue += inst.value;
          else totalPending += inst.value;
        });
      }
    });

    return { totalVGV, totalReceived, totalPending, totalOverdue };
  }, [leads, today]);

  // Lista de todas as parcelas pendentes com dados editáveis em tempo real
  const pendingItems = useMemo(() => {
    const list: any[] = [];
    leads.forEach(l => {
      if (l.status === 'signed' || l.status === 'approved') {
        (l.installments || []).forEach(inst => {
          if (inst.status !== 'received') {
            list.push({ 
              ...inst, 
              leadId: l.id, 
              clientName: l.name, 
              projectId: l.targetProjectId || 'global' 
            });
          }
        });
      }
    });
    return list
      .filter(i => i.clientName.toLowerCase().includes(searchTerm.toLowerCase()) || i.type.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [leads, searchTerm]);

  // Função para atualizar dados da parcela (Edição Direta)
  const updateInstallmentData = (leadId: string, instId: string, field: string, value: any) => {
    setLeads(prev => prev.map(l => {
      if (l.id === leadId) {
        // Se o campo for 'projectId', ele pertence ao Lead, não à Installment diretamente no nosso tipo atual
        // Mas para manter a flexibilidade visual, vamos permitir trocar o targetProjectId do lead aqui se for o caso
        if (field === 'projectId') {
          return { ...l, targetProjectId: value };
        }
        return {
          ...l,
          installments: (l.installments || []).map(i => i.id === instId ? { ...i, [field]: value } : i)
        };
      }
      return l;
    }));
  };

  const handleReceive = async (leadId: string, instId: string) => {
    const bankSelect = document.getElementById(`bank-select-${instId}`) as HTMLSelectElement;
    const bankId = bankSelect.value;
    
    setProcessingId(instId);

    const lead = leads.find(l => l.id === leadId);
    if (!lead) return;

    const installment = (lead.installments || []).find(i => i.id === instId);
    if (!installment) return;

    // Pequeno delay para feedback visual de processamento
    await new Promise(resolve => setTimeout(resolve, 600));

    const project = projects.find(p => p.id === lead.targetProjectId);

    // 1. REGISTRO EM RECEITAS GLOBAIS
    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: `REC: ${lead.name} - ${installment.type}`,
      amount: installment.value,
      date: today,
      type: TransactionType.INCOME,
      category: 'Venda',
      projectId: lead.targetProjectId || 'global',
      bankAccountId: bankId,
      status: 'paid'
    };

    // 2. REGISTRO NA FICHA FINANCEIRA DA OBRA (ENTRADA ESPECÍFICA)
    if (project) {
      const obraIncome: CostEntry = {
        id: Math.random().toString(36).substr(2, 9),
        item: `RECEBIMENTO CLIENTE: ${installment.type}`,
        amount: installment.value,
        date: today,
        status: 'paid',
        category: 'Venda',
        bankAccountId: bankId
      };

      setProjects(prev => prev.map(p => 
        p.id === project.id ? { ...p, incomes: [...(p.incomes || []), obraIncome] } : p
      ));
    }

    // 3. ATUALIZAÇÃO DO CONTRATO (Mudar status para Recebido)
    setLeads(prev => prev.map(l => {
      if (l.id === leadId) {
        return {
          ...l,
          installments: (l.installments || []).map(i => i.id === instId ? { ...i, status: 'received' as const } : i)
        };
      }
      return l;
    }));

    // 4. ENVIO PARA O FINANCEIRO GLOBAL
    setTransactions(prev => [newTransaction, ...prev]);

    // Notificação Telegram
    sendTelegramNotification(`💰 <b>Recebimento Confirmado!</b>\n\n<b>Cliente:</b> ${lead.name}\n<b>Descrição:</b> ${installment.type}\n<b>Valor:</b> R$ ${installment.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n<b>Status:</b> Recebido`);

    setProcessingId(null);
    alert(`Recebimento de R$ ${installment.value.toLocaleString()} confirmado!`);
  };

  return (
    <div className="space-y-8 pb-24 animate-in fade-in duration-500">
      {/* Dashboard Financeiro */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm border-l-8 border-emerald-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Carteira Pendente</p>
          <h3 className="text-3xl font-black text-slate-900">R$ {stats.totalPending.toLocaleString()}</h3>
        </div>
        <div className="bg-red-50 p-8 rounded-[2.5rem] border border-red-100 shadow-sm">
          <p className="text-[10px] font-black text-red-400 uppercase tracking-widest mb-1">Total em Atraso</p>
          <h3 className="text-3xl font-black text-red-600">R$ {stats.totalOverdue.toLocaleString()}</h3>
        </div>
        <div className="bg-emerald-600 p-8 rounded-[2.5rem] shadow-xl text-white">
          <p className="text-[10px] font-black opacity-60 uppercase tracking-widest mb-1">Já Arrecadado</p>
          <h3 className="text-3xl font-black">R$ {stats.totalReceived.toLocaleString()}</h3>
        </div>
        <div className="bg-slate-900 p-8 rounded-[2.5rem] text-white">
          <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Receita Projetada</p>
          <h3 className="text-3xl font-black">R$ {stats.totalVGV.toLocaleString()}</h3>
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-600 text-white p-2.5 rounded-xl shadow-lg">
            <TrendingUp size={20} />
          </div>
          <div>
             <h4 className="text-sm font-black text-slate-800 uppercase tracking-widest leading-none">Fila de Recebimentos</h4>
             <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">Edite valores e destinos diretamente na tabela</p>
          </div>
        </div>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
          <input 
            placeholder="Buscar por cliente ou tipo..." 
            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition font-bold text-sm"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Tabela Interativa */}
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Vencimento</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Cliente / Item</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Destino (Obra)</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Conta Bancária</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Valor Líquido</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingItems.map((item) => {
                const isOverdue = item.dueDate < today;

                return (
                  <tr key={item.id} className={`group hover:bg-emerald-50/10 transition-colors ${isOverdue ? 'bg-red-50/30' : ''}`}>
                    <td className="px-10 py-6">
                      <input 
                        type="date" 
                        className={`bg-transparent border-none p-0 text-sm font-black focus:ring-0 outline-none ${isOverdue ? 'text-red-600' : 'text-slate-700'}`}
                        value={item.dueDate}
                        onChange={e => updateInstallmentData(item.leadId, item.id, 'dueDate', e.target.value)}
                      />
                    </td>
                    <td className="px-10 py-6">
                      <p className="text-sm font-black text-slate-800 leading-none mb-1">{item.clientName}</p>
                      <select 
                        className="bg-transparent border-none p-0 text-[9px] font-black text-emerald-600 uppercase tracking-widest outline-none focus:ring-0 cursor-pointer"
                        value={item.type}
                        onChange={e => updateInstallmentData(item.leadId, item.id, 'type', e.target.value)}
                      >
                        <option value="Entrada">Entrada / Sinal</option>
                        <option value="Mensal">Parcela Mensal</option>
                        <option value="Intermediaria">Intermediária</option>
                        <option value="Financiamento">Financiamento</option>
                        <option value="Outros">Outros</option>
                      </select>
                    </td>
                    <td className="px-10 py-6">
                       <select 
                        className="bg-slate-50 border-none rounded-xl text-[10px] font-black uppercase py-2.5 px-3 focus:ring-2 focus:ring-emerald-500 outline-none text-slate-600 w-full"
                        value={item.projectId}
                        onChange={e => updateInstallmentData(item.leadId, item.id, 'projectId', e.target.value)}
                       >
                         <option value="global">🏢 ADM CENTRAL</option>
                         {projects.filter(p => p.status !== 'completed').map(p => (
                           <option key={p.id} value={p.id}>🏗️ OBRA: {p.code}</option>
                         ))}
                       </select>
                    </td>
                    <td className="px-10 py-6">
                       <select 
                        id={`bank-select-${item.id}`}
                        className="bg-slate-50 border-none rounded-xl text-[10px] font-black uppercase py-2.5 px-3 focus:ring-2 focus:ring-emerald-500 outline-none text-slate-600 w-full"
                       >
                         {bankAccounts.filter(b => b.id !== 'virtual-inventory').map(b => (
                           <option key={b.id} value={b.id}>{b.name}</option>
                         ))}
                       </select>
                    </td>
                    <td className="px-10 py-6 text-right">
                       <div className="flex items-center justify-end text-sm font-black text-emerald-600">
                          <span className="text-slate-300 mr-1">R$</span>
                          <input 
                            type="number" 
                            className="bg-transparent border-none p-0 w-24 text-right focus:ring-0 font-black text-emerald-600 outline-none"
                            value={item.value}
                            onChange={e => updateInstallmentData(item.leadId, item.id, 'value', Number(e.target.value))}
                          />
                       </div>
                    </td>
                    <td className="px-10 py-6 text-right">
                       <button 
                        disabled={processingId === item.id}
                        onClick={() => handleReceive(item.leadId, item.id)}
                        className={`px-6 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition shadow-lg flex items-center justify-center space-x-2 w-full md:w-auto ml-auto ${
                          processingId === item.id 
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                          : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-100'
                        }`}
                       >
                         {processingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <span>Receber</span>}
                       </button>
                    </td>
                  </tr>
                );
              })}
              {pendingItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-10 py-32 text-center">
                    <CheckCircle size={56} className="mx-auto text-emerald-100 mb-6" />
                    <p className="text-slate-300 font-black uppercase text-xs tracking-widest">Toda a carteira está em dia!</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Informativo de Automação */}
      <div className="bg-slate-900 p-10 rounded-[3rem] text-white relative overflow-hidden shadow-2xl border-b-8 border-emerald-600">
        <div className="absolute top-0 right-0 p-12 opacity-5"><History size={120} /></div>
        <div className="relative z-10 flex items-center space-x-6">
           <div className="bg-emerald-600 p-4 rounded-3xl shadow-xl shadow-emerald-500/20">
              <History size={32} />
           </div>
           <div>
              <h3 className="text-xl font-black uppercase tracking-tight">Conciliação Automática de Receitas</h3>
              <p className="text-slate-400 font-medium max-w-2xl mt-2">
                Qualquer alteração feita na tabela acima reflete imediatamente no contrato do cliente. Ao clicar em **Receber**, o sistema registra a entrada no banco, atualiza o financeiro da obra e encerra a pendência.
              </p>
           </div>
        </div>
      </div>
    </div>
  );
};

export default AccountsReceivable;
