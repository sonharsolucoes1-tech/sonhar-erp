
import React, { useState, useMemo } from 'react';
import { Transaction, TransactionType, BankAccount, CategoryType } from '../types';
import { 
  ArrowUpCircle, Plus, Search, Filter, 
  TrendingUp, Wallet, CheckCircle2, Clock 
} from 'lucide-react';

interface IncomesProps {
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  bankAccounts: BankAccount[];
}

const Incomes: React.FC<IncomesProps> = ({ transactions, setTransactions, bankAccounts }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const incomes = useMemo(() => {
    return transactions.filter(t => t.type === TransactionType.INCOME);
  }, [transactions]);

  const filteredIncomes = useMemo(() => {
    return incomes.filter(i => 
      i.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.category.toLowerCase().includes(searchTerm.toLowerCase())
    ).sort((a, b) => b.date.localeCompare(a.date));
  }, [incomes, searchTerm]);

  const totalReceived = useMemo(() => 
    incomes.reduce((acc, curr) => acc + curr.amount, 0), 
  [incomes]);

  const handleAddIncome = () => {
    const newIncome: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: 'Novo Recebimento SONHAR',
      amount: 0,
      date: new Date().toISOString().split('T')[0],
      type: TransactionType.INCOME,
      category: 'Venda',
      projectId: 'global',
      bankAccountId: bankAccounts[0]?.id || '1'
    };
    setTransactions(prev => [newIncome, ...prev]);
  };

  const updateIncome = (id: string, field: keyof Transaction, value: any) => {
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, [field]: value } : t));
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm border-l-8 border-emerald-500">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Total Arrecadado</p>
          <div className="flex items-center space-x-3">
            <h3 className="text-3xl font-black text-slate-900">R$ {totalReceived.toLocaleString()}</h3>
          </div>
        </div>
        <div className="bg-emerald-50 p-8 rounded-[2rem] border border-emerald-100 shadow-sm flex items-center space-x-4">
          <div className="bg-white p-3 rounded-2xl text-emerald-600 shadow-sm">
            <TrendingUp size={24} />
          </div>
          <div>
            <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Status de Entradas</p>
            <p className="text-xl font-black text-emerald-900">Fluxo Saudável</p>
          </div>
        </div>
        <div className="bg-slate-900 p-8 rounded-[2rem] shadow-xl text-white flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Média por Lançamento</p>
            <p className="text-xl font-black text-emerald-400">R$ {(totalReceived / (incomes.length || 1)).toLocaleString()}</p>
          </div>
          <Wallet size={32} className="text-emerald-500/20" />
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="Filtrar recebimentos..." 
            className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl focus:ring-4 focus:ring-emerald-50 outline-none transition font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <button 
          onClick={handleAddIncome}
          className="bg-emerald-600 text-white px-10 py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition w-full md:w-auto flex items-center justify-center space-x-2"
        >
          <Plus size={18} />
          <span>Lançar Receita</span>
        </button>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Data</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Identificação</th>
                <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Valor Líquido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredIncomes.map((income) => (
                <tr key={income.id} className="group hover:bg-emerald-50/10 transition-colors">
                  <td className="px-8 py-5">
                    <input type="date" className="bg-transparent border-none text-xs font-bold text-slate-500 p-0" value={income.date} onChange={(e) => updateIncome(income.id, 'date', e.target.value)} />
                  </td>
                  <td className="px-8 py-5">
                    <input className="bg-transparent border-none text-sm font-bold text-slate-800 p-0 w-full" value={income.description} onChange={(e) => updateIncome(income.id, 'description', e.target.value)} />
                    <p className="text-[9px] font-black text-emerald-600 uppercase tracking-tighter mt-1">{income.category}</p>
                  </td>
                  <td className="px-8 py-5 text-right font-black text-emerald-600">
                    <div className="flex items-center justify-end">
                      <span className="text-xs mr-1 opacity-50">R$</span>
                      <input type="number" className="bg-transparent border-none text-sm font-black text-right w-28 p-0" value={income.amount || ''} onChange={(e) => updateIncome(income.id, 'amount', Number(e.target.value))} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Incomes;
