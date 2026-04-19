
import React, { useState, useEffect, useMemo } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { 
  LayoutDashboard, Wallet, Boxes, HardHat, Sparkles, 
  Menu, X, UserCheck, ArrowUpCircle, Briefcase, Map as MapIcon, Building,
  LogOut, User, Bell, RefreshCw, ArrowRight, CloudCheck, CloudOff,
  ArrowDownCircle, ListTodo, FileText, Wrench, TrendingUp, Receipt, MapPin, Shield,
  Maximize, Minimize, LayoutGrid, Settings as SettingsIcon
} from 'lucide-react';
import { supabase } from './supabase';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import Finance from './components/Finance';
import Inventory from './components/Inventory';
import Projects from './components/Projects';
import AIConsultant from './components/AIConsultant';
import Commercial from './components/Commercial';
import Incomes from './components/Incomes';
import IndirectCosts from './components/IndirectCosts';
import AccountsPayable from './components/AccountsPayable';
import AccountsReceivable from './components/AccountsReceivable';
import Bureaucracy from './components/Bureaucracy';
import EquipmentManager from './components/EquipmentManager';
import ContractorsManager from './components/ContractorsManager';
import SmartInbox from './components/SmartInbox';
import Settings from './components/Settings';
import { Transaction, InventoryItem, Project, CommercialLead, BankAccount, TransactionType, Equipment, UserRole } from './types';

const App: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [userRole, setUserRole] = useState<UserRole>('viewer');
  const [userName, setUserName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [leads, setLeads] = useState<CommercialLead[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [equipment, setEquipment] = useState<Equipment[]>([]);

  const isReadOnly = userRole === 'viewer';

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((e) => {
        console.error(`Erro ao ativar tela cheia: ${e.message}`);
      });
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };


  const fetchUserRole = async (user: any) => {
    const metadata = user.user_metadata || {};
    const savedRole = metadata.role || localStorage.getItem(`sonhar_role_${user.id}`) as UserRole;
    const savedName = metadata.name || localStorage.getItem(`sonhar_name_${user.id}`);
    setUserRole(savedRole || 'viewer');
    setUserName(savedName || 'Usuário');
  };

  const saveToSupabase = async (table: string, id: string, data: any) => {
    if (isReadOnly) return;
    setIsSyncing(true);
    try {
      await supabase.from(table).upsert({ id, data, updated_at: new Date() });
    } catch (err) {
      console.error(`Erro ao salvar em ${table}:`, err);
    } finally {
      setTimeout(() => setIsSyncing(false), 500);
    }
  };

  const reconciledBankAccounts = useMemo(() => {
    const totalInventoryValue = inventory.reduce((acc, item) => acc + (Number(item.quantity || 0) * Number(item.unitPrice || 0)), 0);
    
    // Pre-calculate totals per bank account to avoid nested loops
    const accountAdjustments: Record<string, number> = {};

    const addAdjustment = (id: string | undefined, amount: number) => {
      if (!id) return;
      accountAdjustments[id] = (accountAdjustments[id] || 0) + amount;
    };

    transactions.forEach(t => {
      if (t.status === 'paid') {
        const amount = Number(t.amount);
        addAdjustment(t.bankAccountId, t.type === TransactionType.INCOME ? amount : -amount);
      }
    });

    projects.forEach(project => {
      (project.costs || []).forEach(cost => {
        if (cost.status === 'paid') addAdjustment(cost.bankAccountId, -Number(cost.amount));
      });
      (project.incomes || []).forEach(income => {
        if (income.status === 'paid') addAdjustment(income.bankAccountId, Number(income.amount));
      });
    });

    const realAccounts = bankAccounts.map(account => ({
      ...account,
      balance: (Number(account.initialBalance) || 0) + (accountAdjustments[account.id] || 0)
    }));

    return [...realAccounts, { id: 'virtual-inventory', name: 'PATRIMÔNIO (ESTOQUE)', balance: totalInventoryValue, type: 'Investimento', initialBalance: 0 } as BankAccount];
  }, [bankAccounts, transactions, projects, inventory]);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      const [p, t, i, l, b, e] = await Promise.all([
        supabase.from('projects').select('data'),
        supabase.from('transactions').select('data'),
        supabase.from('inventory').select('data'),
        supabase.from('leads').select('data'),
        supabase.from('bank_accounts').select('data'),
        supabase.from('equipment').select('data')
      ]);

      if (p.data) setProjects(p.data.map(d => d.data));
      if (t.data) setTransactions(t.data.map(d => d.data));
      if (i.data) setInventory(i.data.map(d => d.data));
      if (l.data) setLeads(l.data.map(d => d.data));
      if (b.data) setBankAccounts(b.data.map(d => d.data));
      if (e.data) setEquipment(e.data.map(d => d.data));
    } catch (err) {
      console.error("Erro ao carregar dados:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) {
        fetchUserRole(session.user);
        fetchAllData();
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) {
        fetchUserRole(session.user);
        fetchAllData();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    if (session?.user) {
      localStorage.removeItem(`sonhar_role_${session.user.id}`);
      localStorage.removeItem(`sonhar_name_${session.user.id}`);
    }
    await supabase.auth.signOut();
  };

  if (!session) {
    return <Auth onSuccess={() => {}} />;
  }

  const canAccess = (path: string) => {
    if (userRole === 'admin' || userRole === 'viewer') return true;
    if (userRole === 'commercial') return ['/', '/ai', '/commercial'].includes(path);
    if (userRole === 'operational') return ['/', '/projects', '/lots', '/all-projects', '/inventory', '/equipment', '/bureaucracy', '/contractors', '/inbox'].includes(path);
    return false;
  };

  return (
    <Router>
      <div className="flex h-screen bg-slate-50 overflow-hidden">
        <aside className={`${isSidebarOpen ? 'w-72' : 'w-24'} bg-slate-950 h-full transition-all duration-500 flex flex-col z-50 border-r border-slate-800 shadow-2xl`}>
          <div className="p-8 flex items-center justify-between">
            <div className={`flex items-center space-x-4 text-white transition-all ${!isSidebarOpen && 'opacity-0 scale-0 w-0'}`}>
              <div className="bg-emerald-600 p-2.5 rounded-xl"><HardHat size={28} /></div>
              <span className="text-2xl font-black tracking-tighter text-white">SONHAR</span>
            </div>
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-slate-500 hover:text-emerald-400 p-2 hover:bg-slate-900 rounded-lg">
              {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
          
          <div className={`px-8 mb-6 ${!isSidebarOpen && 'hidden'}`}>
             <div className="flex items-center space-x-3 bg-slate-900 p-3 rounded-2xl border border-slate-800">
                <Shield size={16} className="text-emerald-500" />
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{userRole} access</span>
             </div>
          </div>

          <nav className="flex-1 px-5 space-y-1.5 overflow-y-auto custom-scrollbar">
            {canAccess('/') && <SidebarLocationAwareLink to="/" icon={LayoutDashboard} label="Painel" isOpen={isSidebarOpen} />}
            
            {(userRole === 'admin' || userRole === 'commercial' || userRole === 'viewer') && (
              <>
                <div className="pt-6 pb-2 text-[10px] font-black text-slate-600 uppercase tracking-widest px-3">Estratégia</div>
                <SidebarLocationAwareLink to="/ai" icon={Sparkles} label="Consultor IA" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/commercial" icon={Briefcase} label="Comercial (CRM)" isOpen={isSidebarOpen} />
              </>
            )}

            {(userRole === 'admin' || userRole === 'viewer') && (
              <>
                <div className="pt-6 pb-2 text-[10px] font-black text-slate-600 uppercase tracking-widest px-3">Financeiro</div>
                <SidebarLocationAwareLink to="/inbox" icon={Sparkles} label="Inbox Inteligente" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/payable" icon={ArrowDownCircle} label="Contas a Pagar" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/receivable" icon={ArrowUpCircle} label="Contas a Receber" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/contractors" icon={Briefcase} label="Empreitadas" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/incomes" icon={TrendingUp} label="Receitas" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/indirect" icon={Receipt} label="Custos Indiretos" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/finance" icon={Wallet} label="Bancos" isOpen={isSidebarOpen} />
              </>
            )}
            
            {(userRole === 'admin' || userRole === 'operational' || userRole === 'viewer') && (
              <>
                <div className="pt-6 pb-2 text-[10px] font-black text-slate-600 uppercase tracking-widest px-3">Operacional</div>
                <SidebarLocationAwareLink to="/projects" icon={HardHat} label="Obras" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/lots" icon={MapPin} label="Lotes" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/inventory" icon={Boxes} label="Estoque Mat." isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/equipment" icon={Wrench} label="Patrimônio" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/bureaucracy" icon={FileText} label="Burocracia" isOpen={isSidebarOpen} />
                <SidebarLocationAwareLink to="/settings" icon={SettingsIcon} label="Configurações" isOpen={isSidebarOpen} />
              </>
            )}
          </nav>
          
          <div className="p-5 border-t border-slate-800">
            <button onClick={handleSignOut} className="flex items-center space-x-3 w-full p-3 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all font-bold text-xs uppercase tracking-widest">
              <LogOut size={18} />
              {isSidebarOpen && <span>Sair do Sistema</span>}
            </button>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto bg-slate-50">
          <header className="sticky top-0 bg-white/70 backdrop-blur-xl border-b border-slate-200 h-20 flex items-center justify-between px-10 z-40">
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">SONHAR ERP — {userRole.toUpperCase()}</span>
              <h1 className="text-xl font-black text-slate-900 tracking-tight"><RouteTitle /></h1>
            </div>
            <div className="flex items-center space-x-4 md:space-x-6">
               <button 
                 onClick={toggleFullscreen}
                 className="p-3 bg-slate-100 text-slate-600 rounded-xl hover:bg-emerald-600 hover:text-white transition-all shadow-sm flex items-center space-x-2"
                 title="Alternar Tela Cheia"
               >
                 {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                 <span className="text-[10px] font-black uppercase tracking-widest hidden md:block">{isFullscreen ? 'Sair Fullscreen' : 'Tela Cheia'}</span>
               </button>

               <div className="flex items-center">
                 {isSyncing ? (
                   <div className="flex items-center space-x-2 bg-blue-50 text-blue-600 px-4 py-2 rounded-xl border border-blue-100 animate-pulse">
                     <RefreshCw size={14} className="animate-spin" />
                     <span className="text-[9px] font-black uppercase tracking-widest">Sincronizando...</span>
                   </div>
                 ) : isReadOnly ? (
                   <div className="flex items-center space-x-2 bg-slate-100 text-slate-500 px-4 py-2 rounded-xl border border-slate-200">
                     <FileText size={14} />
                     <span className="text-[9px] font-black uppercase tracking-widest">Modo Visualização</span>
                   </div>
                 ) : (
                   <div className="flex items-center space-x-2 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl border border-emerald-100">
                     <CloudCheck size={14} />
                     <span className="text-[9px] font-black uppercase tracking-widest">Cloud Online</span>
                   </div>
                 )}
               </div>
               <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white font-black text-xs border-2 border-white shadow-lg">
                 {userName.charAt(0).toUpperCase()}
               </div>
            </div>
          </header>

          <div className="p-10 w-full">
            {isLoading ? (
               <div className="h-[60vh] flex flex-col items-center justify-center space-y-4">
                 <RefreshCw className="animate-spin text-emerald-600" size={48} />
                 <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Sincronizando SONHAR Cloud...</p>
               </div>
            ) : (
              <Routes>
                <Route path="/" element={<Dashboard transactions={transactions} inventory={inventory} projects={projects} leads={leads} bankAccounts={reconciledBankAccounts} />} />
                {canAccess('/ai') && <Route path="/ai" element={<AIConsultant transactions={transactions} inventory={inventory} projects={projects} leads={leads} bankAccounts={reconciledBankAccounts} equipment={equipment} />} />}
                {canAccess('/commercial') && <Route path="/commercial" element={<Commercial leads={leads} setLeads={(action: any) => {
                   setLeads(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('leads', item.id, item));
                     return next;
                   });
                }} projects={projects} readOnly={isReadOnly} />} />}
                
                {(userRole === 'admin' || userRole === 'viewer') && (
                  <>
                    <Route path="/payable" element={<AccountsPayable transactions={transactions} setTransactions={(action: any) => {
                       setTransactions(prev => {
                         const next = typeof action === 'function' ? action(prev) : action;
                         next.forEach((item: any) => saveToSupabase('transactions', item.id, item));
                         return next;
                       });
                    }} onDeleteTransaction={async (id) => {
                      if (isReadOnly) return;
                      setTransactions(prev => prev.filter(t => t.id !== id));
                      await supabase.from('transactions').delete().eq('id', id);
                    }} bankAccounts={reconciledBankAccounts} 
                       projects={projects} 
                       setProjects={(action: any) => {
                        setProjects(prev => {
                          const next = typeof action === 'function' ? action(prev) : action;
                          next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                          return next;
                        });
                      }}
                    />} />
                    
                    <Route path="/receivable" element={<AccountsReceivable 
                      leads={leads} 
                      setLeads={(action: any) => {
                        setLeads(prev => {
                          const next = typeof action === 'function' ? action(prev) : action;
                          next.forEach((item: any) => saveToSupabase('leads', item.id, item));
                          return next;
                        });
                      }} 
                      projects={projects}
                      setProjects={(action: any) => {
                        setProjects(prev => {
                          const next = typeof action === 'function' ? action(prev) : action;
                          next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                          return next;
                        });
                      }}
                      setTransactions={(action: any) => {
                        setTransactions(prev => {
                          const next = typeof action === 'function' ? action(prev) : action;
                          next.forEach((item: any) => saveToSupabase('transactions', item.id, item));
                          return next;
                        });
                      }}
                      bankAccounts={reconciledBankAccounts}
                    />} />

                    <Route path="/inbox" element={canAccess('/inbox') ? <SmartInbox 
                      projects={projects} 
                      setProjects={(action: any) => {
                        setProjects(prev => {
                          const next = typeof action === 'function' ? action(prev) : action;
                          next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                          return next;
                        });
                      }} 
                      bankAccounts={reconciledBankAccounts} 
                      setTransactions={(action: any) => {
                        setTransactions(prev => {
                          const next = typeof action === 'function' ? action(prev) : action;
                          next.forEach((item: any) => saveToSupabase('transactions', item.id, item));
                          return next;
                        });
                      }}
                    /> : <Navigate to="/" />} />

                    <Route path="/incomes" element={<Incomes transactions={transactions} setTransactions={(action: any) => {
                       setTransactions(prev => {
                         const next = typeof action === 'function' ? action(prev) : action;
                         next.forEach((item: any) => saveToSupabase('transactions', item.id, item));
                         return next;
                       });
                    }} bankAccounts={reconciledBankAccounts} />} />
                    <Route path="/indirect" element={<IndirectCosts transactions={transactions} setTransactions={(action: any) => {
                       setTransactions(prev => {
                         const next = typeof action === 'function' ? action(prev) : action;
                         next.forEach((item: any) => saveToSupabase('transactions', item.id, item));
                         return next;
                       });
                    }} onDeleteTransaction={async (id) => {
                      if (isReadOnly) return;
                      setTransactions(prev => prev.filter(t => t.id !== id));
                      await supabase.from('transactions').delete().eq('id', id);
                    }} bankAccounts={reconciledBankAccounts} />} />
                    <Route path="/finance" element={<Finance transactions={transactions} bankAccounts={reconciledBankAccounts} setBankAccounts={(action: any) => {
                       setBankAccounts(prev => {
                         const next = typeof action === 'function' ? action(prev) : action;
                         next.forEach((item: any) => saveToSupabase('bank_accounts', item.id, item));
                         return next;
                       });
                    }} projects={projects} />} />
                  </>
                )}

                {canAccess('/projects') && <Route path="/projects" element={<Projects projects={projects} setProjects={(action: any) => {
                   setProjects(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                     return next;
                   });
                }} bankAccounts={reconciledBankAccounts} filterType="house" />} />}
                {canAccess('/lots') && <Route path="/lots" element={<Projects projects={projects} setProjects={(action: any) => {
                   setProjects(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                     return next;
                   });
                }} bankAccounts={reconciledBankAccounts} filterType="lot" />} />}
                {canAccess('/all-projects') && <Route path="/all-projects" element={<Projects projects={projects} setProjects={(action: any) => {
                   setProjects(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                     return next;
                   });
                }} bankAccounts={reconciledBankAccounts} />} />}
                {canAccess('/inventory') && <Route path="/inventory" element={<Inventory inventory={inventory} setInventory={(action: any) => {
                   setInventory(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('inventory', item.id, item));
                     return next;
                   });
                }} projects={projects} setProjects={(action: any) => {
                   setProjects(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                     return next;
                   });
                }} bankAccounts={reconciledBankAccounts} userRole={userRole} />} />}
                {canAccess('/equipment') && <Route path="/equipment" element={<EquipmentManager equipment={equipment} setEquipment={(action: any) => {
                   setEquipment(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('equipment', item.id, item));
                     return next;
                   });
                }} projects={projects} />} />}
                {canAccess('/bureaucracy') && <Route path="/bureaucracy" element={<Bureaucracy projects={projects} setProjects={(action: any) => {
                   setProjects(prev => {
                     const next = typeof action === 'function' ? action(prev) : action;
                     next.forEach((item: any) => saveToSupabase('projects', item.id, item));
                     return next;
                   });
                }} />} />}
                {canAccess('/contractors') && <Route path="/contractors" element={<ContractorsManager projects={projects} />} />}
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            )}
          </div>
        </main>
      </div>
    </Router>
  );
};

const SidebarItem = ({ to, icon: Icon, label, active, isOpen }: any) => (
  <Link to={to} className={`flex items-center space-x-3 p-3 rounded-lg transition-all ${active ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
    <Icon size={20} className={active ? 'text-white' : 'text-emerald-500/50'} />
    {isOpen && <span className="font-semibold whitespace-nowrap text-sm">{label}</span>}
  </Link>
);

const SidebarLocationAwareLink = ({ to, icon, label, isOpen }: any) => {
  const location = useLocation();
  return <SidebarItem to={to} icon={icon} label={label} active={location.pathname === to} isOpen={isOpen} />;
};

const RouteTitle = () => {
  const location = useLocation();
  switch (location.pathname) {
    case '/': return 'Painel SONHAR';
    case '/ai': return 'Consultoria Estratégica IA';
    case '/commercial': return 'Gestão Comercial / CRM';
    case '/payable': return 'Contas a Pagar';
    case '/receivable': return 'Contas a Receber';
    case '/incomes': return 'Gestão de Receitas';
    case '/indirect': return 'Custos Indiretos/Adm';
    case '/finance': return 'Bancos e Tesouraria';
    case '/projects': return 'Gestão de Obras (Casas)';
    case '/lots': return 'Gestão de Lotes (Terrenos)';
    case '/all-projects': return 'Estoque de Obras (Geral)';
    case '/inventory': return 'Estoque de Materiais';
    case '/equipment': return 'Patrimônio e Ferramental';
    case '/bureaucracy': return 'Checklist Burocrático';
    case '/contractors': return 'Gestão de Empreitadas';
    case '/inbox': return 'Inbox Inteligente IA';
    case '/settings': return 'Configurações do Sistema';
    default: return 'Sistema de Gestão';
  }
};

export default App;
