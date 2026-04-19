
import React, { useMemo } from 'react';
import { Transaction, InventoryItem, Project, TransactionType, CommercialLead, BankAccount } from '../types';
import { sendTelegramNotification } from '../services/telegramService';
import { 
  TrendingUp, ArrowUpRight, ArrowDownRight, Wallet, 
  AlertTriangle, Clock, Bell, Target, ShoppingCart, 
  PieChart, Activity, ShieldAlert, Boxes, Calendar, Sparkles
} from 'lucide-react';

import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, Cell, AreaChart, Area, CartesianGrid
} from 'recharts';
import { useNavigate } from 'react-router-dom';

interface DashboardProps {
  transactions: Transaction[];
  inventory: InventoryItem[];
  projects: Project[];
  leads: CommercialLead[];
  bankAccounts: BankAccount[];
}

const Dashboard: React.FC<DashboardProps> = ({ transactions, inventory, projects, leads, bankAccounts }) => {
  const now = new Date();
  const navigate = useNavigate();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentYearStr = `${now.getFullYear()}`;

  // 1. CÁLCULOS FINANCEIROS E CAPITAL DE GIRO
  const financeStats = useMemo(() => {
    let incomes = 0;
    let expenses = 0;
    const monthlyExpensesMap: Record<string, number> = {};

    transactions.forEach(t => {
      const monthStr = t.date.substring(0, 7);
      if (t.date.startsWith(currentMonthStr)) {
        if (t.type === TransactionType.INCOME) incomes += t.amount;
        else expenses += t.amount;
      }
      if (t.type === TransactionType.EXPENSE) {
        monthlyExpensesMap[monthStr] = (monthlyExpensesMap[monthStr] || 0) + t.amount;
      }
    });

    projects.forEach(project => {
      (project.costs || []).forEach(cost => {
        const monthStr = cost.date.substring(0, 7);
        if (cost.date.startsWith(currentMonthStr)) expenses += cost.amount;
        monthlyExpensesMap[monthStr] = (monthlyExpensesMap[monthStr] || 0) + cost.amount;
      });
      (project.incomes || []).forEach(income => {
        if (income.date.startsWith(currentMonthStr)) incomes += income.amount;
      });
    });

    const totalCash = bankAccounts.reduce((acc, b) => acc + b.balance, 0);
    const expenseValues = Object.values(monthlyExpensesMap);
    const avgMonthlyExpense = expenseValues.length > 0 
      ? expenseValues.reduce((a, b) => a + b, 0) / expenseValues.length 
      : expenses;

    return { 
      incomes, 
      expenses, 
      net: incomes - expenses, 
      totalCash,
      avgMonthlyExpense,
      avgWeeklyExpense: avgMonthlyExpense / 4,
      projection3Months: avgMonthlyExpense * 3
    };
  }, [transactions, projects, bankAccounts, currentMonthStr]);

  // 2. CÁLCULOS COMERCIAIS
  const commercialStats = useMemo(() => {
    const leadsMonth = leads.filter(l => l.date.startsWith(currentMonthStr));
    const leadsYear = leads.filter(l => l.date.startsWith(currentYearStr));
    const salesMonth = leadsMonth.filter(l => l.status === 'signed').reduce((acc, l) => acc + l.value, 0);
    const salesYear = leadsYear.filter(l => l.status === 'signed').reduce((acc, l) => acc + l.value, 0);
    const funnelMonth = leadsMonth.length;
    const funnelYear = leadsYear.length;
    const conversionMonth = funnelMonth > 0 ? (leadsMonth.filter(l => l.status === 'signed').length / funnelMonth) * 100 : 0;

    return { salesMonth, salesYear, funnelMonth, funnelYear, conversionMonth };
  }, [leads, currentMonthStr, currentYearStr]);

  const handleSendSummary = async () => {
    const totalCash = bankAccounts.reduce((acc, b) => acc + b.balance, 0);
    const summary = `📊 <b>Resumo Executivo SONHAR</b>\n\n` +
      `📅 <b>Data:</b> ${new Date().toLocaleDateString('pt-BR')}\n\n` +
      `💰 <b>Saldo em Contas:</b> R$ ${totalCash.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `📈 <b>Receitas (Mês):</b> R$ ${financeStats.incomes.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `📉 <b>Despesas (Mês):</b> R$ ${financeStats.expenses.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `⚖️ <b>Resultado:</b> R$ ${financeStats.net.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n\n` +
      `🚀 <b>Vendas (Mês):</b> R$ ${commercialStats.salesMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n` +
      `🎯 <b>Novos Leads:</b> ${commercialStats.funnelMonth}\n\n` +
      `<i>Enviado via ERP Sonhar</i>`;
    
    const result = await sendTelegramNotification(summary);
    if (result.success) {
      alert('Resumo enviado com sucesso para o Telegram!');
    } else {
      alert('Erro ao enviar resumo: ' + result.error);
    }
  };

  // 3. PROJEÇÃO DE FLUXO DE CAIXA (PRÓXIMOS 30 DIAS)
  const cashFlowProjection = useMemo(() => {
    const data = [];
    let runningBalance = bankAccounts.reduce((acc, b) => acc + b.balance, 0);
    const today = new Date();
    
    // Get all pending/scheduled transactions for the next 30 days
    const futureTransactions = [
      ...transactions.filter(t => t.status !== 'paid'),
      ...projects.flatMap(p => (p.costs || []).filter(c => c.status !== 'paid')),
      ...projects.flatMap(p => (p.incomes || []).filter(c => c.status !== 'paid'))
    ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    for (let i = 0; i <= 30; i += 5) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];
      
      // Calculate balance up to this date
      const balanceAtDate = futureTransactions
        .filter(t => t.date <= dateStr)
        .reduce((acc, t) => {
          const isIncome = 'type' in t ? t.type === TransactionType.INCOME : false; // Simplification
          const amount = Number(t.amount);
          return isIncome ? acc + amount : acc - amount;
        }, runningBalance);

      data.push({
        name: date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }),
        saldo: balanceAtDate
      });
    }
    return data;
  }, [bankAccounts, transactions, projects]);

  // 4. ALERTAS
  const alerts = useMemo(() => {
    const lowStock = inventory.filter(item => item.quantity <= item.minQuantity);
    const today = now.toISOString().split('T')[0];
    const dueToday = transactions.filter(t => t.date === today && t.type === TransactionType.EXPENSE && t.status !== 'paid');
    return { lowStock, dueToday };
  }, [inventory, transactions]);

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-700">
      
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight flex items-center space-x-3">
            <Sparkles className="text-emerald-600" size={32} />
            <span>Painel Estratégico</span>
          </h2>
          <p className="text-slate-500 font-medium mt-1">Visão geral da saúde financeira e comercial da SONHAR.</p>
        </div>
        <div className="flex items-center space-x-4">
          <button 
            onClick={handleSendSummary}
            className="bg-sky-500 text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-sky-600 transition-all shadow-lg shadow-sky-100 flex items-center space-x-2"
          >
            <Bell size={16} />
            <span>Enviar Resumo Telegram</span>
          </button>
          <div className="bg-white p-3 rounded-2xl border border-slate-100 shadow-sm flex items-center space-x-3">
            <Calendar className="text-emerald-600" size={20} />
            <span className="text-xs font-black text-slate-800 uppercase tracking-widest">{new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</span>
          </div>
        </div>
      </div>

      {/* ROW 1: FINANCEIRO (4 BOXES VERTICAIS OTIMIZADOS E COMPACTOS) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <OptimizedMetricCard 
          label="Arrecadação Mensal" 
          value={financeStats.incomes} 
          icon={ArrowUpRight} 
          color="emerald" 
          subtitle={`REF: ${now.toLocaleString('pt-BR', { month: 'long' }).toUpperCase()}`}
        />
        <OptimizedMetricCard 
          label="Custo Total Mensal" 
          value={financeStats.expenses} 
          icon={ArrowDownRight} 
          color="red" 
          subtitle="Obra + Administrativo"
        />
        <OptimizedMetricCard 
          label="Lucro Líquido" 
          value={financeStats.net} 
          icon={PieChart} 
          color={financeStats.net >= 0 ? "emerald" : "red"} 
          subtitle="Resultado Operacional"
        />
        
        {/* Card de Fluxo de Caixa Compacto */}
        <div className="bg-white p-6 rounded-[2.5rem] border border-slate-200 shadow-xl flex flex-col transition-all border-b-8 border-b-slate-950 min-h-[220px]">
          <div className="flex justify-between items-start mb-4">
            <div className="bg-slate-950 text-white p-2.5 rounded-xl shadow-md"><Wallet size={18} /></div>
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-[0.2em]">Fluxo de Caixa</span>
          </div>
          
          <div className="flex-1">
            <h4 className="text-2xl font-black tracking-tighter text-slate-900 leading-none">R$ {financeStats.totalCash.toLocaleString()}</h4>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">Saldo Total</p>
          </div>
          
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2">
            <div className="bg-slate-50 p-2 rounded-lg">
              <span className="text-[8px] font-black text-slate-400 uppercase block">Giro Médio</span>
              <span className="text-[10px] font-black text-slate-700">R$ {financeStats.avgMonthlyExpense.toLocaleString()}</span>
            </div>
            <div className="bg-emerald-50 p-2 rounded-lg border border-emerald-100">
              <span className="text-[8px] font-black text-emerald-600 uppercase block">Reserva 3m</span>
              <span className="text-[10px] font-black text-emerald-700">R$ {financeStats.projection3Months.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: GRÁFICO DE FLUXO E AÇÕES RÁPIDAS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest">Projeção de Fluxo de Caixa</h3>
              <p className="text-[10px] font-bold text-slate-400 mt-1">Saldo projetado para os próximos 30 dias.</p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-emerald-500 rounded-full" />
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Saldo Estimado</span>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashFlowProjection}>
                <defs>
                  <linearGradient id="colorSaldo" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fontSize: 10, fontWeight: 700, fill: '#94a3b8'}}
                  dy={10}
                />
                <YAxis 
                  hide 
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '16px', color: '#fff' }}
                  itemStyle={{ color: '#10b981', fontWeight: 900 }}
                  labelStyle={{ color: '#94a3b8', marginBottom: '4px', fontWeight: 700 }}
                  formatter={(value: number) => [`R$ ${value.toLocaleString()}`, 'Saldo']}
                />
                <Area 
                  type="monotone" 
                  dataKey="saldo" 
                  stroke="#10b981" 
                  strokeWidth={4}
                  fillOpacity={1} 
                  fill="url(#colorSaldo)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl text-white">
          <h3 className="text-xs font-black uppercase text-emerald-400 tracking-widest mb-8 flex items-center">
            <Sparkles size={18} className="mr-3" /> Ações Rápidas
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <QuickActionBtn 
              icon={ShoppingCart} 
              label="Novo Gasto" 
              onClick={() => navigate('/payable')} 
              color="bg-red-500/10 text-red-400 border-red-500/20"
            />
            <QuickActionBtn 
              icon={TrendingUp} 
              label="Nova Receita" 
              onClick={() => navigate('/receivable')} 
              color="bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
            />
            <QuickActionBtn 
              icon={Sparkles} 
              label="Inbox IA" 
              onClick={() => navigate('/inbox')} 
              color="bg-blue-500/10 text-blue-400 border-blue-500/20"
            />
            <QuickActionBtn 
              icon={Boxes} 
              label="Estoque" 
              onClick={() => navigate('/inventory')} 
              color="bg-amber-500/10 text-amber-400 border-amber-500/20"
            />
          </div>
          <div className="mt-8 p-6 bg-white/5 rounded-3xl border border-white/10">
            <div className="flex items-center space-x-3 mb-3">
              <Activity size={16} className="text-emerald-400" />
              <span className="text-[10px] font-black uppercase tracking-widest">Status do Sistema</span>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-slate-400">Obras Ativas</span>
                <span>{projects.filter(p => p.status === 'active').length}</span>
              </div>
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-slate-400">Total de Projetos</span>
                <span>{projects.length}</span>
              </div>
              <div className="flex justify-between text-[10px] font-bold">
                <span className="text-slate-400">Leads Quentes</span>
                <span>{leads.filter(l => l.status === 'analysis' || l.status === 'approved').length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: COMERCIAL */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col h-[220px] group hover:border-emerald-500 transition-all">
          <div className="flex justify-between items-start mb-4">
            <div className="bg-emerald-50 p-2.5 rounded-xl text-emerald-600"><ShoppingCart size={18} /></div>
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Vendas</span>
          </div>
          <div className="space-y-3">
            <div className="flex items-end justify-between">
              <p className="text-[9px] font-bold text-slate-400 uppercase">No Mês</p>
              <p className="text-xl font-black text-slate-900 leading-none">R$ {commercialStats.salesMonth.toLocaleString()}</p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-end justify-between">
              <p className="text-[9px] font-bold text-slate-400 uppercase">No Ano</p>
              <p className="text-xl font-black text-emerald-600 leading-none">R$ {commercialStats.salesYear.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm flex flex-col h-[220px] group hover:border-emerald-500 transition-all">
          <div className="flex justify-between items-start mb-4">
            <div className="bg-blue-50 p-2.5 rounded-xl text-blue-600"><Target size={18} /></div>
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Leads</span>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div className="bg-slate-50 p-4 rounded-xl text-center">
              <p className="text-xl font-black text-slate-900 leading-none">{commercialStats.funnelMonth}</p>
              <p className="text-[8px] font-bold text-slate-400 uppercase mt-1">Mês</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl text-center">
              <p className="text-xl font-black text-slate-900 leading-none">{commercialStats.funnelYear}</p>
              <p className="text-[8px] font-bold text-slate-400 uppercase mt-1">Ano</p>
            </div>
          </div>
        </div>

        <div className="bg-slate-950 p-6 rounded-[2rem] shadow-xl text-white flex flex-col h-[220px] relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-5"><Activity size={80} /></div>
          <div className="relative z-10">
            <div className="flex justify-between items-start mb-4">
              <div className="bg-emerald-500/20 p-2.5 rounded-xl text-emerald-400 border border-emerald-500/20"><TrendingUp size={18} /></div>
              <span className="text-[9px] font-black uppercase text-emerald-500/60 tracking-widest">Conversão</span>
            </div>
            <div className="mt-2">
              {/* Fix: use commercialStats.conversionMonth instead of conversionMonth directly */}
              <p className="text-4xl font-black leading-none mb-4">{commercialStats.conversionMonth.toFixed(1)}%</p>
              <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                {/* Fix: use commercialStats.conversionMonth instead of conversionMonth directly */}
                <div className="h-full bg-emerald-500 transition-all duration-1000" style={{ width: `${commercialStats.conversionMonth}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: AVISOS E ALERTAS */}
      <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5 text-emerald-600"><ShieldAlert size={100} /></div>
        <h3 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.4em] mb-8 flex items-center">
          <Bell size={16} className="mr-3 text-emerald-600" />
          ALERTAS E AVISOS DE ENGENHARIA
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
          <div className="space-y-3">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center mb-1">
              <Boxes size={12} className="mr-2" /> Estoque
            </p>
            {alerts.lowStock.length > 0 ? (
              alerts.lowStock.slice(0, 3).map(item => (
                <div key={item.id} className="flex items-center justify-between p-4 bg-amber-50 rounded-2xl border border-amber-100">
                  <span className="text-xs font-black text-slate-800 uppercase">{item.name}</span>
                  <span className="text-[10px] font-black text-amber-700">{item.quantity} {item.unit}</span>
                </div>
              ))
            ) : (
              <p className="text-[10px] font-bold text-slate-300 uppercase italic">Suprimentos em dia</p>
            )}
          </div>

          <div className="space-y-3">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center mb-1">
              <Calendar size={12} className="mr-2" /> Vencimentos
            </p>
            {alerts.dueToday.length > 0 ? (
              alerts.dueToday.slice(0, 3).map(t => (
                <div key={t.id} className="flex items-center justify-between p-4 bg-red-50 rounded-2xl border border-red-100">
                  <span className="text-xs font-black text-slate-800 uppercase">{t.description}</span>
                  <span className="text-[10px] font-black text-red-700">R$ {t.amount.toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="text-[10px] font-bold text-slate-300 uppercase italic">Nenhum pagamento urgente</p>
            )}
          </div>
        </div>
      </div>

    </div>
  );
};

const OptimizedMetricCard = ({ label, value, icon: Icon, color, subtitle }: any) => {
  const isEmerald = color === 'emerald';
  const colorClass = isEmerald ? 'border-emerald-200 bg-emerald-50/20 border-b-emerald-600' : 'border-red-200 bg-red-50/20 border-b-red-600';
  const iconBg = isEmerald ? 'bg-emerald-600' : 'bg-red-600';

  return (
    <div className={`p-6 rounded-[2.5rem] border shadow-xl transition-all hover:scale-[1.01] flex flex-col justify-between border-b-8 min-h-[220px] ${colorClass}`}>
      <div className="flex justify-between items-start mb-4">
        <div className={`p-2.5 rounded-xl text-white shadow-md ${iconBg}`}>
          <Icon size={18} />
        </div>
        <span className="text-[9px] font-black uppercase text-slate-400 tracking-[0.2em]">{label}</span>
      </div>
      <div className="flex-1 flex flex-col justify-center">
        <h4 className="text-2xl font-black tracking-tighter text-slate-900 leading-none">R$ {value.toLocaleString()}</h4>
        <p className="text-[9px] font-black text-slate-400 uppercase mt-1.5 tracking-widest">{subtitle}</p>
      </div>
      <div className="mt-4 pt-3 border-t border-slate-900/5">
        <div className="flex items-center space-x-1.5">
           <div className={`w-1.5 h-1.5 rounded-full ${isEmerald ? 'bg-emerald-500' : 'bg-red-500'} animate-pulse`} />
           <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Sincronizado</span>
        </div>
      </div>
    </div>
  );
};

const QuickActionBtn = ({ icon: Icon, label, onClick, color }: any) => (
  <button 
    onClick={onClick}
    className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all hover:scale-105 active:scale-95 ${color}`}
  >
    <Icon size={20} className="mb-2" />
    <span className="text-[9px] font-black uppercase tracking-widest">{label}</span>
  </button>
);

export default Dashboard;
