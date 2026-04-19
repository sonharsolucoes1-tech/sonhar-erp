
import React, { useMemo, useState } from 'react';
import { Transaction, TransactionType, BankAccount, CategoryType, Project, CostEntry } from '../types';
import { sendTelegramNotification } from '../services/telegramService';
import { 
  ArrowDownCircle, Calendar, Building2, CheckCircle2, 
  Plus, X, Save, Clock, Wallet, Trash2, HardHat, 
  Search, Loader2, AlertCircle
} from 'lucide-react';

interface AccountsPayableProps {
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  onDeleteTransaction: (id: string) => Promise<void>;
  bankAccounts: BankAccount[];
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
}

const AccountsPayable: React.FC<AccountsPayableProps> = ({ 
  transactions, setTransactions, onDeleteTransaction, bankAccounts, projects, setProjects 
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    description: '',
    amount: 0,
    date: new Date().toISOString().split('T')[0],
    category: 'Indireto/Adm' as CategoryType,
    bankAccountId: bankAccounts[0]?.id || '',
    projectId: 'global'
  });

  const pendingTransactions = useMemo(() => {
    return transactions
      .filter(t => 
        t.type === TransactionType.EXPENSE && 
        (t.status === 'pending' || t.status === 'scheduled' || !t.status)
      )
      .filter(t => t.description.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [transactions, searchTerm]);

  const stats = useMemo(() => {
    const total = pendingTransactions.reduce((acc, t) => acc + t.amount, 0);
    const adm = pendingTransactions.filter(t => t.projectId === 'global').reduce((acc, t) => acc + t.amount, 0);
    const obras = pendingTransactions.filter(t => t.projectId !== 'global').reduce((acc, t) => acc + t.amount, 0);
    return { total, adm, obras };
  }, [pendingTransactions]);

  const updateTransaction = (id: string, field: keyof Transaction, value: any) => {
    setTransactions(prev => prev.map(t => {
      if (t.id === id) {
        // Se mudar de global para obra ou vice-versa, ajusta a categoria padrão
        let category = t.category;
        if (field === 'projectId') {
          category = value === 'global' ? 'Indireto/Adm' : 'Material';
        }
        return { ...t, [field]: value, category };
      }
      return t;
    }));
  };

  const handleAdd = () => {
    if (!formData.description || formData.amount <= 0) {
      alert("Preencha descrição e valor corretamente.");
      return;
    }

    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      ...formData,
      type: TransactionType.EXPENSE,
      status: 'pending'
    };
    setTransactions(prev => [newTransaction, ...prev]);
    
    // Notificação Telegram
    sendTelegramNotification(`💸 <b>Nova Conta a Pagar:</b>\n\n<b>Descrição:</b> ${newTransaction.description}\n<b>Valor:</b> R$ ${newTransaction.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n<b>Vencimento:</b> ${newTransaction.date}\n<b>Categoria:</b> ${newTransaction.category}`);

    setIsModalOpen(false);
    setFormData({
      description: '', amount: 0, date: new Date().toISOString().split('T')[0],
      category: 'Indireto/Adm', bankAccountId: bankAccounts[0]?.id || '', projectId: 'global'
    });
  };

  const markAsPaid = async (transaction: Transaction) => {
    setProcessingId(transaction.id);
    
    // Pequeno delay para simular processamento e feedback visual
    await new Promise(resolve => setTimeout(resolve, 600));

    // 1. Atualiza status no financeiro global
    setTransactions(prev => prev.map(t => 
      t.id === transaction.id ? { ...t, status: 'paid' as const } : t
    ));

    // Notificação Telegram
    sendTelegramNotification(`✅ <b>Pagamento Confirmado!</b>\n\n<b>Descrição:</b> ${transaction.description}\n<b>Valor:</b> R$ ${transaction.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n<b>Status:</b> Pago`);

    // 2. Se for vinculado a uma obra, injeta o custo na ficha da obra
    if (transaction.projectId !== 'global') {
      const newCostEntry: CostEntry = {
        id: Math.random().toString(36).substr(2, 9),
        item: `PAGTO: ${transaction.description}`,
        amount: transaction.amount,
        date: new Date().toISOString().split('T')[0],
        status: 'paid',
        category: transaction.category,
        bankAccountId: transaction.bankAccountId
      };

      setProjects(prev => prev.map(p => {
        if (p.id === transaction.projectId) {
          return {
            ...p,
            costs: [...(p.costs || []), newCostEntry],
            spent: { ...p.spent, direct: (p.spent.direct || 0) + transaction.amount }
          };
        }
        return p;
      }));
    }

    setProcessingId(null);
    alert(`Sucesso! Pagamento de R$ ${transaction.amount.toLocaleString()} processado.`);
  };

  const remove = async (id: string) => {
    if(confirm('Deseja excluir este lançamento permanentemente?')) {
      await onDeleteTransaction(id);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Dashboard de Contas a Pagar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm border-l-8 border-emerald-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Geral Pendente</p>
          <h3 className="text-3xl font-black text-slate-900">R$ {stats.total.toLocaleString()}</h3>
          <div className="flex space-x-4 mt-2">
            <span className="text-[9px] font-black text-slate-400 uppercase">ADM: R$ {stats.adm.toLocaleString()}</span>
            <span className="text-[9px] font-black text-emerald-600 uppercase">OBRAS: R$ {stats.obras.toLocaleString()}</span>
          </div>
        </div>
        <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm flex items-center space-x-4">
          <div className="bg-emerald-50 p-4 rounded-2xl text-emerald-600 shadow-sm">
            <Clock size={24} />
          </div>
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Compromissos</p>
            <p className="text-xl font-black text-slate-800">{pendingTransactions.length} Títulos em Aberto</p>
          </div>
        </div>
        <div className="bg-slate-900 p-8 rounded-[2rem] shadow-xl text-white flex items-center justify-between group">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-emerald-600 text-white px-8 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center space-x-3 hover:bg-emerald-700 transition transform group-hover:scale-105"
          >
            <Plus size={20} />
            <span>Lançar Nova Despesa</span>
          </button>
          <Wallet size={40} className="opacity-10 text-emerald-500" />
        </div>
      </div>

      {/* Busca e Filtros */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-600 text-white p-2.5 rounded-xl shadow-lg">
            <ArrowDownCircle size={20} />
          </div>
          <div>
             <h4 className="text-sm font-black text-slate-800 uppercase tracking-widest leading-none">Gestão de Títulos</h4>
             <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">Altere os dados diretamente na tabela antes de pagar</p>
          </div>
        </div>
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
          <input 
            placeholder="Buscar por descrição..." 
            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition font-bold text-sm"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* Tabela Interativa de Contas a Pagar */}
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Vencimento</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Descrição / Item</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Destino (Obra/Adm)</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Conta Origem</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Valor</th>
                <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-10 py-32 text-center">
                    <CheckCircle2 size={56} className="mx-auto text-emerald-100 mb-6" />
                    <p className="text-slate-300 font-black uppercase text-xs tracking-[0.2em]">Sem pendências no radar financeiro.</p>
                  </td>
                </tr>
              ) : (
                pendingTransactions.map((t) => {
                  return (
                    <tr key={t.id} className="group hover:bg-emerald-50/10 transition-colors">
                      <td className="px-10 py-6">
                        <input 
                          type="date" 
                          className="bg-transparent border-none p-0 text-sm font-bold text-slate-700 focus:ring-0 outline-none"
                          value={t.date}
                          onChange={e => updateTransaction(t.id, 'date', e.target.value)}
                        />
                      </td>
                      <td className="px-10 py-6">
                        <input 
                          className="bg-transparent border-none p-0 text-sm font-black text-slate-800 focus:ring-0 outline-none w-full"
                          value={t.description}
                          onChange={e => updateTransaction(t.id, 'description', e.target.value)}
                        />
                        <select 
                          className="bg-transparent border-none p-0 text-[8px] font-black text-slate-400 uppercase tracking-widest outline-none focus:ring-0 cursor-pointer"
                          value={t.category}
                          onChange={e => updateTransaction(t.id, 'category', e.target.value as CategoryType)}
                        >
                          {t.projectId === 'global' ? (
                            <>
                              <option value="Indireto/Adm">Indireto/Adm</option>
                              <option value="Impostos/Taxas">Impostos/Taxas</option>
                              <option value="Aluguel">Aluguel</option>
                            </>
                          ) : (
                            <>
                              <option value="Material">Material</option>
                              <option value="Mão de Obra">Mão de Obra</option>
                              <option value="Acabamento">Acabamento</option>
                              <option value="Documentação">Documentação</option>
                              <option value="Pintor">Pintor</option>
                              <option value="Marceneiro">Marceneiro</option>
                              <option value="Portão">Portão</option>
                              <option value="Portas">Portas</option>
                              <option value="Esquadrias">Esquadrias</option>
                              <option value="Eletricista">Eletricista</option>
                              <option value="Gesso">Gesso</option>
                              <option value="Aluguel">Aluguel</option>
                            </>
                          )}
                        </select>
                      </td>
                      <td className="px-10 py-6">
                        <select 
                          className="bg-slate-50 border-none rounded-xl text-[10px] font-black uppercase py-2.5 px-3 focus:ring-2 focus:ring-emerald-500 outline-none text-slate-600 w-full"
                          value={t.projectId}
                          onChange={e => updateTransaction(t.id, 'projectId', e.target.value)}
                        >
                          <option value="global">🏢 ADMINISTRATIVO</option>
                          {projects.filter(p => p.status !== 'completed').map(p => (
                            <option key={p.id} value={p.id}>🏗️ OBRA: {p.code}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-10 py-6">
                        <select 
                          className="bg-slate-50 border-none rounded-xl text-[10px] font-black uppercase py-2.5 px-3 focus:ring-2 focus:ring-emerald-500 outline-none text-slate-600 w-full"
                          value={t.bankAccountId}
                          onChange={e => updateTransaction(t.id, 'bankAccountId', e.target.value)}
                        >
                          {bankAccounts.filter(b => b.id !== 'virtual-inventory').map(ba => (
                            <option key={ba.id} value={ba.id}>{ba.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-10 py-6 text-right">
                        <div className="flex items-center justify-end text-sm font-black text-red-600">
                           <span className="mr-1 opacity-40">R$</span>
                           <input 
                            type="number"
                            className="bg-transparent border-none p-0 text-right font-black text-red-600 focus:ring-0 outline-none w-24"
                            value={t.amount}
                            onChange={e => updateTransaction(t.id, 'amount', Number(e.target.value))}
                           />
                        </div>
                      </td>
                      <td className="px-10 py-6 text-right space-x-2">
                        <div className="flex items-center justify-end space-x-3">
                          <button 
                            disabled={processingId === t.id}
                            onClick={() => markAsPaid(t)}
                            className={`px-5 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition shadow-lg flex items-center space-x-2 ${
                              processingId === t.id 
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed' 
                              : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-100'
                            }`}
                          >
                            {processingId === t.id ? <Loader2 size={14} className="animate-spin" /> : <span>Pagar</span>}
                          </button>
                          <button 
                            onClick={() => remove(t.id)}
                            className="p-2 text-slate-200 hover:text-red-500 transition"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Informativo de Automação */}
      <div className="bg-slate-900 p-10 rounded-[3rem] text-white relative overflow-hidden shadow-2xl border-b-8 border-emerald-600">
        <div className="absolute top-0 right-0 p-12 opacity-5"><CheckCircle2 size={120} /></div>
        <div className="relative z-10 flex items-center space-x-6">
           <div className="bg-emerald-600 p-4 rounded-3xl shadow-xl shadow-emerald-500/20 text-white">
              <CheckCircle2 size={32} />
           </div>
           <div>
              <h3 className="text-xl font-black uppercase tracking-tight">Gestão de Pagamentos Inteligente</h3>
              <p className="text-slate-400 font-medium max-w-2xl mt-2">
                Qualquer alteração feita acima reflete imediatamente nos seus relatórios. Ao clicar em **Pagar**, o custo é automaticamente alocado na ficha da **Obra** selecionada ou no **Administrativo**, reduzindo o saldo da conta bancária de origem.
              </p>
           </div>
        </div>
      </div>

      {/* Modal de Lançamento (Mantido para novos registros) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-950/90 backdrop-blur-md">
           <div className="bg-white w-full max-w-lg rounded-[3.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="p-12 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div>
                   <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Nova Pendência</h3>
                   <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-1">Lançamento de Contas a Pagar</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-300 hover:text-slate-600"><X size={28} /></button>
              </div>
              <div className="p-12 space-y-6">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Vincular a (Destino da Despesa)</label>
                  <select 
                    className={`w-full p-4 rounded-2xl font-black uppercase text-xs tracking-widest outline-none transition-all ${
                      formData.projectId === 'global' ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700 border-2 border-emerald-100'
                    }`} 
                    value={formData.projectId} 
                    onChange={e => {
                      const pId = e.target.value;
                      setFormData({
                        ...formData, 
                        projectId: pId,
                        category: pId === 'global' ? 'Indireto/Adm' : 'Material'
                      });
                    }}
                  >
                    <option value="global">🏢 Administrativo / Escritório</option>
                    {projects.filter(p => p.status !== 'completed').map(p => (
                      <option key={p.id} value={p.id}>🏗️ Obra: {p.code} - {p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Descrição da Despesa</label>
                  <input placeholder="Ex: Boleto de Tintas / Aluguel / NF xxxx" className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold text-slate-900" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Categoria</label>
                    <select className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold text-slate-800" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value as CategoryType})}>
                      {formData.projectId === 'global' ? (
                        <>
                          <option value="Indireto/Adm">Adm / Fixo</option>
                          <option value="Impostos/Taxas">Impostos/Taxas</option>
                          <option value="Aluguel">Aluguel</option>
                        </>
                      ) : (
                        <>
                          <option value="Material">Material</option>
                          <option value="Mão de Obra">Mão de Obra</option>
                          <option value="Acabamento">Acabamento</option>
                          <option value="Documentação">Documentação</option>
                          <option value="Pintor">Pintor</option>
                          <option value="Marceneiro">Marceneiro</option>
                          <option value="Portão">Portão</option>
                          <option value="Portas">Portas</option>
                          <option value="Esquadrias">Esquadrias</option>
                          <option value="Eletricista">Eletricista</option>
                          <option value="Gesso">Gesso</option>
                          <option value="Aluguel">Aluguel</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Valor Líquido</label>
                    <input type="number" className="w-full bg-slate-50 border-none p-5 rounded-2xl font-black text-red-600 text-xl" value={formData.amount} onChange={e => setFormData({...formData, amount: Number(e.target.value)})} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Vencimento</label>
                    <input type="date" className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Conta Origem</label>
                    <select className="w-full bg-slate-50 border-none p-5 rounded-2xl font-bold" value={formData.bankAccountId} onChange={e => setFormData({...formData, bankAccountId: e.target.value})}>
                      {bankAccounts.filter(b => b.id !== 'virtual-inventory').map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                </div>

                <button onClick={handleAdd} className="w-full bg-emerald-600 text-white py-6 rounded-3xl font-black uppercase text-xs tracking-widest shadow-2xl shadow-emerald-100 flex items-center justify-center space-x-3 hover:bg-emerald-700 transition transform hover:scale-[1.02] mt-4">
                  <Save size={20} />
                  <span>Cadastrar para Pagamento</span>
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default AccountsPayable;
