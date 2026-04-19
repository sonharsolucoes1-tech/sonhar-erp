
import React, { useState, useMemo } from 'react';
import { Transaction, TransactionType, BankAccount, CategoryType, Project } from '../types';
import { 
  Filter, ArrowUpRight, ArrowDownRight, Landmark, 
  Plus, Calendar, X, Save, Trash2, Activity, 
  AlertCircle, HardHat, Building, CheckCircle2, MapPin,
  BarChart2, Clock, RefreshCw
} from 'lucide-react';

interface FinanceProps {
  transactions: Transaction[];
  bankAccounts: BankAccount[];
  setBankAccounts: React.Dispatch<React.SetStateAction<BankAccount[]>>;
  projects: Project[];
}

const Finance: React.FC<FinanceProps> = ({ transactions, bankAccounts, setBankAccounts, projects }) => {
  const [view, setView] = useState<'movimentacao' | 'relatorio'>('movimentacao');
  const [reportType, setReportType] = useState<'mensal' | 'semanal'>('mensal');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);

  const [formData, setFormData] = useState<Partial<BankAccount>>({
    name: '',
    type: 'Corrente',
    initialBalance: 0
  });

  const [showConnectMessage, setShowConnectMessage] = useState(false);

  const allMovement = useMemo(() => {
    const combined: any[] = [];
    
    transactions.forEach(t => {
      combined.push({
        id: t.id,
        description: t.description,
        amount: Number(t.amount) || 0,
        date: t.date || new Date().toISOString().split('T')[0],
        type: t.type,
        category: t.category,
        source: 'Global',
        bankAccountId: String(t.bankAccountId),
        status: t.status
      });
    });
    
    projects.forEach(project => {
      const isLot = project.type === 'lot';
      (project.costs || []).forEach(cost => {
        combined.push({
          id: cost.id,
          description: cost.item,
          amount: Number(cost.amount) || 0,
          date: cost.date || new Date().toISOString().split('T')[0],
          type: TransactionType.EXPENSE,
          category: cost.category,
          projectId: project.id,
          projectName: project.name,
          source: isLot ? 'Lote' : 'Obra',
          bankAccountId: String(cost.bankAccountId),
          status: cost.status
        });
      });
      (project.incomes || []).forEach(income => {
        combined.push({
          id: income.id,
          description: income.item,
          amount: Number(income.amount) || 0,
          date: income.date || new Date().toISOString().split('T')[0],
          type: TransactionType.INCOME,
          category: 'Venda',
          projectId: project.id,
          projectName: project.name,
          source: isLot ? 'Lote' : 'Obra',
          bankAccountId: String(income.bankAccountId),
          status: income.status
        });
      });
    });

    return combined.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [transactions, projects]);

  const totalIncome = useMemo(() => 
    allMovement
      .filter(t => t.type === TransactionType.INCOME && t.status === 'paid')
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0), 
  [allMovement]);

  const totalExpense = useMemo(() => 
    allMovement
      .filter(t => t.type === TransactionType.EXPENSE && t.status === 'paid')
      .reduce((acc, t) => acc + (Number(t.amount) || 0), 0), 
  [allMovement]);

  const monthlyReports = useMemo(() => {
    const reports: Record<string, { income: number, expense: number }> = {};
    allMovement.forEach(t => {
      if (t.status !== 'paid') return;
      const month = t.date.substring(0, 7); 
      if (!reports[month]) reports[month] = { income: 0, expense: 0 };
      if (t.type === TransactionType.INCOME) reports[month].income += (Number(t.amount) || 0);
      else reports[month].expense += (Number(t.amount) || 0);
    });
    return Object.entries(reports).sort((a, b) => b[0].localeCompare(a[0]));
  }, [allMovement]);

  const weeklyReports = useMemo(() => {
    const reports: Record<string, { income: number, expense: number, startDate: string, endDate: string }> = {};
    
    allMovement.forEach(t => {
      if (t.status !== 'paid') return;
      const date = new Date(t.date);
      const firstDay = new Date(date.setDate(date.getDate() - date.getDay()));
      const lastDay = new Date(date.setDate(date.getDate() - date.getDay() + 6));
      
      const weekKey = firstDay.toISOString().split('T')[0];
      if (!reports[weekKey]) {
        reports[weekKey] = { 
          income: 0, 
          expense: 0, 
          startDate: firstDay.toLocaleDateString('pt-BR'), 
          endDate: lastDay.toLocaleDateString('pt-BR') 
        };
      }
      
      if (t.type === TransactionType.INCOME) reports[weekKey].income += (Number(t.amount) || 0);
      else reports[weekKey].expense += (Number(t.amount) || 0);
    });
    
    return Object.entries(reports).sort((a, b) => b[0].localeCompare(a[0]));
  }, [allMovement]);

  const handleOpenAccountModal = (acc?: BankAccount) => {
    if (acc) {
      setEditingAccount(acc);
      setFormData(acc);
    } else {
      setEditingAccount(null);
      setFormData({ name: '', type: 'Corrente', initialBalance: 0 });
    }
    setIsModalOpen(true);
  };

  const handleSaveAccount = () => {
    if (!formData.name) return alert("Defina um nome para a conta.");
    const newAcc = {
      ...(formData as BankAccount),
      id: editingAccount ? editingAccount.id : Math.random().toString(36).substr(2, 9),
      balance: editingAccount ? editingAccount.balance : (Number(formData.initialBalance) || 0)
    };
    setBankAccounts(prev => editingAccount 
      ? prev.map(a => a.id === editingAccount.id ? newAcc : a)
      : [...prev, newAcc]
    );
    setIsModalOpen(false);
  };

  const deleteAccount = (id: string) => {
    if(confirm('Atenção: Excluir esta conta afetará o cálculo de saldos. Confirmar?')) {
      setBankAccounts(prev => prev.filter(a => a.id !== id));
    }
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black text-slate-800 flex items-center space-x-3 uppercase tracking-widest">
          <Landmark size={20} className="text-emerald-600" />
          <span>Contas e Tesouraria Conciliada</span>
        </h3>
        <div className="flex items-center space-x-4 relative">
          <button 
            onClick={() => setShowConnectMessage(!showConnectMessage)}
            className="bg-slate-900 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition flex items-center space-x-2 shadow-lg"
          >
            <RefreshCw size={14} />
            <span>Conectar Banco</span>
          </button>
          
          {showConnectMessage && (
            <div className="absolute top-full mt-4 right-0 w-80 bg-slate-900 text-white p-6 rounded-3xl shadow-2xl z-[100] border border-slate-800 animate-in fade-in slide-in-from-top-2">
              <div className="flex justify-between items-start mb-4">
                <div className="bg-emerald-500/20 p-2 rounded-lg text-emerald-400">
                  <Landmark size={18} />
                </div>
                <button onClick={() => setShowConnectMessage(false)} className="text-slate-500 hover:text-white"><X size={18} /></button>
              </div>
              <h4 className="text-sm font-black uppercase tracking-tight mb-2">Integração Bancária</h4>
              <p className="text-[10px] font-medium text-slate-400 leading-relaxed">
                A integração direta requer uma API de Open Banking (como Pluggy ou Belvo). 
                No momento, você pode importar extratos OFX ou CSV para conciliação. 
                Deseja que eu implemente um importador de arquivos para você?
              </p>
              <button 
                onClick={() => setShowConnectMessage(false)}
                className="mt-4 w-full bg-emerald-600 text-white py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition"
              >
                Entendi
              </button>
            </div>
          )}
          <button 
            onClick={() => handleOpenAccountModal()} 
            className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition flex items-center space-x-2 shadow-lg"
          >
            <Plus size={14} />
            <span>Nova Conta</span>
          </button>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {bankAccounts.map(account => (
          <div key={account.id} className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-all group border-b-4 border-b-emerald-500">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-slate-800 font-black uppercase text-[10px] tracking-widest">{account.name}</p>
                <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold">{account.type}</p>
              </div>
              <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => handleOpenAccountModal(account)} className="text-slate-300 hover:text-emerald-600 p-1"><Filter size={14} /></button>
                <button onClick={() => deleteAccount(account.id)} className="text-slate-300 hover:text-red-500 p-1"><Trash2 size={14} /></button>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex items-center space-x-2 mb-1">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-[8px] font-black text-emerald-600 uppercase">Saldo Conciliado IA</span>
              </div>
              <p className="text-2xl font-black text-slate-900 tracking-tighter">R$ {(Number(account.balance) || 0).toLocaleString()}</p>
              <div className="mt-2 pt-2 border-t border-slate-50 flex justify-between items-center text-[8px] font-black uppercase text-slate-400">
                 <span>Saldo Inicial:</span>
                 <span className="text-slate-500">R$ {(Number(account.initialBalance) || 0).toLocaleString()}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex space-x-8 border-b border-slate-200">
        <TabButton active={view === 'movimentacao'} onClick={() => setView('movimentacao')} label="Extrato Cloud Unificado" />
        <TabButton active={view === 'relatorio'} onClick={() => setView('relatorio')} label="Performance Periódica" />
      </div>

      {view === 'movimentacao' ? (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <SummaryBlock label="Entradas Conciliadas" value={totalIncome} color="emerald" icon={ArrowUpRight} />
            <SummaryBlock label="Saídas Conciliadas" value={totalExpense} color="red" icon={ArrowDownRight} />
          </div>

          <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-widest flex items-center">
                 <Activity size={16} className="mr-2 text-emerald-600" />
                 Lançamentos em Tempo Real
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Data / Origem</th>
                    <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Descrição</th>
                    <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allMovement.map((t) => {
                    const account = bankAccounts.find(a => String(a.id) === String(t.bankAccountId));
                    return (
                      <tr key={t.id} className="group hover:bg-emerald-50/10 transition-colors">
                        <td className="px-10 py-6">
                          <p className="text-sm font-bold text-slate-700">{t.date}</p>
                          <p className={`text-[9px] font-black uppercase tracking-widest flex items-center mt-1 ${t.source === 'Obra' ? 'text-amber-600' : t.source === 'Lote' ? 'text-blue-600' : 'text-emerald-600'}`}>
                            {t.source === 'Obra' ? <HardHat size={10} className="mr-1" /> : t.source === 'Lote' ? <MapPin size={10} className="mr-1" /> : <Building size={10} className="mr-1" />}
                            {t.source === 'Global' ? 'Adm Central' : t.projectName}
                          </p>
                        </td>
                        <td className="px-10 py-6">
                          <p className="text-sm font-black text-slate-800 leading-tight">{t.description}</p>
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{t.category}</span>
                            {account && (
                              <span className="text-[8px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-1.5 rounded">Via: {account.name}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-10 py-6">
                          <span className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest ${
                            t.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                          }`}>
                            {t.status === 'paid' ? 'Conciliado' : 'Pendente'}
                          </span>
                        </td>
                        <td className={`px-10 py-6 text-sm font-black text-right ${t.type === TransactionType.INCOME ? 'text-emerald-600' : 'text-red-600'}`}>
                          {t.type === TransactionType.INCOME ? '+' : '-'} R$ {(Number(t.amount) || 0).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in duration-500">
           <div className="flex justify-center mb-4">
              <div className="bg-slate-200/50 p-1 rounded-2xl flex">
                 <button 
                  onClick={() => setReportType('mensal')} 
                  className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${reportType === 'mensal' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'}`}
                 >
                   Mensal
                 </button>
                 <button 
                  onClick={() => setReportType('semanal')} 
                  className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${reportType === 'semanal' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500'}`}
                 >
                   Semanal
                 </button>
              </div>
           </div>

           <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
             <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="px-10 py-5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      {reportType === 'mensal' ? 'Mês Referência' : 'Semana (Período)'}
                    </th>
                    <th className="px-10 py-5 text-[9px] font-black text-emerald-600 uppercase tracking-widest">Total Recebido</th>
                    <th className="px-10 py-5 text-[9px] font-black text-red-600 uppercase tracking-widest">Total Pago</th>
                    <th className="px-10 py-5 text-[9px] font-black text-slate-900 uppercase tracking-widest text-right">Saldo Período</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reportType === 'mensal' ? (
                    monthlyReports.map(([month, data]) => (
                      <tr key={month} className="hover:bg-slate-50 transition-colors">
                        <td className="px-10 py-6 flex items-center space-x-3">
                          <Calendar size={14} className="text-emerald-600" />
                          <span className="font-black text-slate-700 uppercase text-xs">{month}</span>
                        </td>
                        <td className="px-10 py-6 text-sm text-emerald-600 font-black">R$ {data.income.toLocaleString()}</td>
                        <td className="px-10 py-6 text-sm text-red-600 font-black">R$ {data.expense.toLocaleString()}</td>
                        <td className="px-10 py-6 text-sm font-black text-slate-900 text-right">R$ {(data.income - data.expense).toLocaleString()}</td>
                      </tr>
                    ))
                  ) : (
                    weeklyReports.map(([key, data]) => (
                      <tr key={key} className="hover:bg-slate-50 transition-colors">
                        <td className="px-10 py-6 flex items-center space-x-3">
                          <BarChart2 size={14} className="text-emerald-600" />
                          <span className="font-black text-slate-700 uppercase text-xs">{data.startDate} — {data.endDate}</span>
                        </td>
                        <td className="px-10 py-6 text-sm text-emerald-600 font-black">R$ {data.income.toLocaleString()}</td>
                        <td className="px-10 py-6 text-sm text-red-600 font-black">R$ {data.expense.toLocaleString()}</td>
                        <td className="px-10 py-6 text-sm font-black text-slate-900 text-right">R$ {(data.income - data.expense).toLocaleString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
             </table>
           </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-950/90 backdrop-blur-md">
           <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="p-10 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Configuração de Conta</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600"><X size={24} /></button>
              </div>
              <div className="p-10 space-y-6">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Identificação (Apelido)</label>
                  <input placeholder="Ex: Conta Corrente Obra 01" className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Tipo</label>
                    <select className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold text-slate-900" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})}>
                      <option value="Corrente">Conta Corrente</option>
                      <option value="Caixa">Caixa (Espécie)</option>
                      <option value="Investimento">Investimento</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Saldo de Abertura</label>
                    <input type="number" className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold text-emerald-600" value={formData.initialBalance} onChange={e => setFormData({...formData, initialBalance: Number(e.target.value)})} />
                  </div>
                </div>
                <button onClick={handleSaveAccount} className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl flex items-center justify-center space-x-3 hover:bg-emerald-700 transition">
                  <Save size={18} />
                  <span>Sincronizar Conta</span>
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const TabButton = ({ active, onClick, label }: any) => (
  <button onClick={onClick} className={`pb-4 px-2 text-[10px] font-black uppercase tracking-widest transition-all ${active ? 'border-b-4 border-emerald-600 text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}>
    {label}
  </button>
);

const SummaryBlock = ({ label, value, color, icon: Icon }: any) => {
  const c = color === 'emerald' ? 'border-emerald-500 text-emerald-600 shadow-emerald-50' : 'border-red-500 text-red-600 shadow-red-50';
  return (
    <div className={`bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-xl border-l-8 ${c}`}>
       <div className="flex items-center justify-between mb-3">
         <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest">{label}</p>
         <Icon size={20} />
       </div>
       <h3 className="text-3xl font-black text-slate-900 tracking-tighter">R$ {(Number(value) || 0).toLocaleString()}</h3>
    </div>
  );
};

export default Finance;
