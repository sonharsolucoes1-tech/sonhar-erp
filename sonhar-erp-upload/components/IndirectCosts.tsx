
import React, { useState, useMemo, useEffect } from 'react';
import { Transaction, TransactionType, BankAccount, CategoryType } from '../types';
import { 
  ArrowDownCircle, Plus, Search, 
  Building, Wallet, Trash2, Calendar, CheckCircle2, Clock, Loader2,
  ChevronLeft, ChevronRight, Filter
} from 'lucide-react';

interface IndirectCostsProps {
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  onDeleteTransaction: (id: string) => Promise<void>;
  bankAccounts: BankAccount[];
}

const IndirectCosts: React.FC<IndirectCostsProps> = ({ transactions, setTransactions, onDeleteTransaction, bankAccounts }) => {
  const now = new Date();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  const [localDescriptions, setLocalDescriptions] = useState<Record<string, string>>({});

  const months = [
    { value: '01', label: 'Janeiro' },
    { value: '02', label: 'Fevereiro' },
    { value: '03', label: 'Março' },
    { value: '04', label: 'Abril' },
    { value: '05', label: 'Maio' },
    { value: '06', label: 'Junho' },
    { value: '07', label: 'Julho' },
    { value: '08', label: 'Agosto' },
    { value: '09', label: 'Setembro' },
    { value: '10', label: 'Outubro' },
    { value: '11', label: 'Novembro' },
    { value: '12', label: 'Dezembro' },
  ];

  const years = useMemo(() => {
    const currentYear = now.getFullYear();
    return [
      String(currentYear - 1),
      String(currentYear),
      String(currentYear + 1),
      String(currentYear + 2),
    ];
  }, []);

  const indirectExpenses = useMemo(() => {
    return transactions.filter(t => 
      t.type === TransactionType.EXPENSE && 
      (t.category === 'Indireto/Adm' || t.projectId === 'global')
    );
  }, [transactions]);

  // Filtro por Mês, Ano e Busca
  const filtered = useMemo(() => {
    const periodPrefix = `${selectedYear}-${selectedMonth}`;
    return indirectExpenses
      .filter(e => e.date.startsWith(periodPrefix))
      .filter(e => e.description.toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [indirectExpenses, searchTerm, selectedMonth, selectedYear]);

  const totalMonthly = useMemo(() => 
    filtered.reduce((acc, curr) => acc + curr.amount, 0), 
  [filtered]);

  const handleAdd = () => {
    const newExpense: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: 'Novo Lançamento Adm',
      amount: 0,
      date: `${selectedYear}-${selectedMonth}-01`, // Inicia no primeiro dia do mês selecionado
      type: TransactionType.EXPENSE,
      category: 'Indireto/Adm',
      projectId: 'global',
      bankAccountId: bankAccounts[0]?.id || '1',
      status: 'pending'
    };
    setTransactions(prev => [newExpense, ...prev]);
  };

  const update = (id: string, field: keyof Transaction, value: any) => {
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  const remove = async (id: string) => {
    if(confirm('Atenção: Deseja excluir permanentemente este lançamento administrativo?')) {
      setDeletingId(id);
      try {
        await onDeleteTransaction(id);
      } catch (err) {
        alert("Erro ao excluir o item.");
      } finally {
        setDeletingId(null);
      }
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-sm border-l-[12px] border-emerald-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
            Despesas Administrativas ({months.find(m => m.value === selectedMonth)?.label} / {selectedYear})
          </p>
          <div className="flex items-center space-x-4">
            <h3 className="text-4xl font-black text-slate-900 tracking-tighter">R$ {totalMonthly.toLocaleString()}</h3>
            <ArrowDownCircle className="text-emerald-600" size={32} />
          </div>
        </div>
        <div className="bg-slate-950 p-10 rounded-[2.5rem] shadow-2xl text-white flex items-center justify-between border-r-[12px] border-emerald-600">
          <div>
            <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-1">Impacto no Fluxo</p>
            <p className="text-2xl font-black text-white">Custos da Sede</p>
            <p className="text-xs font-bold text-slate-500 mt-1 uppercase">Manutenção administrativa</p>
          </div>
          <Building size={48} className="opacity-10 text-emerald-500" />
        </div>
      </div>

      {/* Filtros de Período e Busca */}
      <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col lg:flex-row items-center gap-6">
        <div className="flex items-center space-x-4 shrink-0">
          <div className="bg-emerald-600 text-white p-3 rounded-2xl shadow-lg shadow-emerald-100">
             <Filter size={20} />
          </div>
          <div className="flex bg-slate-100 p-1.5 rounded-2xl">
            <select 
              className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-600 outline-none px-4 py-2 cursor-pointer hover:text-emerald-600 transition"
              value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
            >
              {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
            <select 
              className="bg-transparent border-none text-xs font-black uppercase tracking-widest text-slate-600 outline-none px-4 py-2 cursor-pointer hover:text-emerald-600 transition border-l border-slate-200"
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
            >
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>

        <div className="relative flex-1 w-full">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input 
            type="text" 
            placeholder="Buscar por descrição..." 
            className="w-full pl-14 pr-6 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 transition-all font-bold text-slate-800"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <button onClick={handleAdd} className="bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest flex items-center space-x-3 shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition-all shrink-0">
          <Plus size={20} />
          <span>Lançar Adm</span>
        </button>
      </div>

      <div className="bg-white rounded-[3rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-10 py-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Data</th>
                <th className="px-10 py-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Descrição</th>
                <th className="px-10 py-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right">Valor Líquido</th>
                <th className="px-10 py-6 text-[9px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                <th className="px-10 py-6 text-[9px] font-black text-slate-400 uppercase tracking-widest text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-10 py-32 text-center">
                    <CheckCircle2 size={56} className="mx-auto text-slate-100 mb-6" />
                    <p className="text-slate-300 font-black uppercase text-xs tracking-widest">Sem lançamentos para este período.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className={`group hover:bg-emerald-50/10 transition-colors ${deletingId === item.id ? 'opacity-30 bg-red-50 pointer-events-none' : ''}`}>
                    <td className="px-10 py-6">
                      <input type="date" className="bg-transparent border-none text-xs font-bold text-slate-500 p-0 outline-none" value={item.date} onChange={(e) => update(item.id, 'date', e.target.value)} />
                    </td>
                    <td className="px-10 py-6">
                      <input 
                        className="bg-transparent border-none text-sm font-bold text-slate-800 w-full p-0 outline-none focus:ring-0" 
                        value={localDescriptions[item.id] !== undefined ? localDescriptions[item.id] : item.description} 
                        onChange={(e) => setLocalDescriptions({ ...localDescriptions, [item.id]: e.target.value })}
                        onBlur={(e) => {
                          update(item.id, 'description', e.target.value);
                          const next = { ...localDescriptions };
                          delete next[item.id];
                          setLocalDescriptions(next);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                      />
                      <div className="flex items-center space-x-2 mt-1">
                        <select className="bg-transparent border-none text-[8px] font-black text-slate-400 uppercase tracking-widest p-0 cursor-pointer outline-none" value={item.bankAccountId} onChange={(e) => update(item.id, 'bankAccountId', e.target.value)}>
                            {bankAccounts.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                      </div>
                    </td>
                    <td className="px-10 py-6 text-right">
                      <div className="flex items-center justify-end">
                        <span className="text-xs mr-1 text-slate-300 font-black">R$</span>
                        <input 
                          type="number" 
                          className="bg-transparent border-none text-sm font-black text-red-600 text-right w-28 p-0 outline-none focus:ring-0" 
                          value={item.amount || ''} 
                          onChange={(e) => update(item.id, 'amount', Number(e.target.value))} 
                        />
                      </div>
                    </td>
                    <td className="px-10 py-6">
                      <select 
                        className={`text-[9px] font-black uppercase tracking-widest p-2 rounded-xl border-none outline-none ${
                          item.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}
                        value={item.status || 'pending'}
                        onChange={(e) => update(item.id, 'status', e.target.value)}
                      >
                        <option value="pending">Pendente</option>
                        <option value="paid">Pago</option>
                        <option value="scheduled">Agendado</option>
                      </select>
                    </td>
                    <td className="px-10 py-6 text-right">
                      <button 
                        onClick={() => remove(item.id)} 
                        disabled={deletingId === item.id}
                        className={`transition-all p-2 rounded-lg ${deletingId === item.id ? 'text-red-600' : 'text-slate-300 hover:text-red-500 hover:bg-red-50'}`}
                      >
                        {deletingId === item.id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default IndirectCosts;
