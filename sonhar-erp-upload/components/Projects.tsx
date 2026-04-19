
import React, { useState, useMemo } from 'react';
import { Project, CostEntry, BankAccount } from '../types';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { 
  Plus, Table as TableIcon, Settings, 
  Building2, Wallet, Hammer, FileText, Landmark, 
  TrendingUp, Camera, Ruler, MapPin, ClipboardList, Info,
  DollarSign, PieChart, ShieldCheck, Landmark as BankIcon,
  CheckCircle, Archive, History, Search, Briefcase, Download,
  CalendarDays
} from 'lucide-react';

interface ProjectsProps {
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  bankAccounts: BankAccount[];
  filterType?: 'house' | 'lot';
}

const Projects: React.FC<ProjectsProps> = ({ projects, setProjects, bankAccounts, filterType }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<'config' | 'spreadsheet' | 'notes' | 'gallery' | 'timeline'>('spreadsheet');

  const sortedAndFilteredProjects = useMemo(() => {
    let base = filterType ? projects.filter(p => p.type === filterType) : projects;

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      base = base.filter(p => 
        p.name.toLowerCase().includes(term) || 
        p.code.toLowerCase().includes(term) ||
        (p.landCode && p.landCode.toLowerCase().includes(term))
      );
    }

    return [...base].sort((a, b) => {
      const statusA = a.status === 'completed' ? 1 : 0;
      const statusB = b.status === 'completed' ? 1 : 0;
      return statusA - statusB;
    });
  }, [projects, filterType, searchTerm]);

  const [formData, setFormData] = useState<Partial<Project>>({
    code: '',
    landCode: '',
    name: '',
    address: '',
    status: 'planning',
    type: filterType || 'house',
    areaBuilt: 0,
    landArea: 0,
    budget: { land: 0, construction: 0, documentation: 0, total: 0 },
    spent: { direct: 0, indirect: 0 },
    salePrice: 0,
    client: '',
    startDate: new Date().toISOString().split('T')[0],
    expectedEndDate: '',
    costs: [],
    incomes: [],
    contractorTotalValue: 0,
    notes: ''
  });

  const handleOpenModal = (project?: Project) => {
    if (project) {
      setEditingProject(project);
      setFormData({ ...project });
      setActiveTab('spreadsheet');
    } else {
      setEditingProject(null);
      setFormData({
        code: `UN-${Math.floor(Math.random() * 999)}`,
        landCode: '',
        name: '',
        address: '',
        status: 'planning',
        type: filterType || 'house',
        areaBuilt: 0,
        landArea: 0,
        budget: { land: 0, construction: 0, documentation: 0, total: 0 },
        spent: { direct: 0, indirect: 0 },
        salePrice: 0,
        client: '',
        startDate: new Date().toISOString().split('T')[0],
        expectedEndDate: '',
        costs: [],
        incomes: [],
        contractorTotalValue: 0,
        notes: ''
      });
      setActiveTab('config');
    }
    setIsModalOpen(true);
  };

  const persistProjectChange = (updatedData: Partial<Project>) => {
    const spreadsheetTotal = (updatedData.costs || []).reduce((acc, c) => acc + c.amount, 0);
    const finalProject = {
      ...(updatedData as Project),
      id: updatedData.id || editingProject?.id || Math.random().toString(36).substr(2, 9),
      spent: { ...(updatedData.spent || { direct: 0, indirect: 0 }), direct: spreadsheetTotal }
    };

    setProjects(prev => {
      const exists = prev.find(p => p.id === finalProject.id);
      if (exists) {
        return prev.map(p => p.id === finalProject.id ? finalProject : p);
      }
      return [...prev, finalProject];
    });

    return finalProject;
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    persistProjectChange(formData);
    setIsModalOpen(false);
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const p = formData as Project;
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(16, 185, 129); // Emerald-600
    doc.text(`RELATÓRIO DE OBRA: ${p.name}`, 14, 22);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`CÓDIGO: ${p.code} | TERRENO: ${p.landCode || 'N/A'}`, 14, 30);
    doc.text(`DATA DO RELATÓRIO: ${new Date().toLocaleDateString('pt-BR')}`, 14, 35);
    
    // Summary Box
    doc.setDrawColor(241, 245, 249);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 45, 182, 40, 3, 3, 'FD');
    
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    doc.text('RESUMO FINANCEIRO', 20, 55);
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`INVESTIMENTO TOTAL: R$ ${stats.totalCostsTable.toLocaleString()}`, 20, 65);
    doc.text(`LUCRO ESTIMADO: R$ ${stats.netProfit.toLocaleString()}`, 20, 75);
    
    // Costs Table
    doc.setFontSize(14);
    doc.text('DETALHAMENTO DE CUSTOS', 14, 100);
    
    const tableData = (p.costs || []).map(c => [
      new Date(c.date).toLocaleDateString('pt-BR'),
      c.item,
      c.category,
      `R$ ${c.amount.toLocaleString()}`
    ]);
    
    (doc as any).autoTable({
      startY: 105,
      head: [['DATA', 'ITEM', 'CATEGORIA', 'VALOR']],
      body: tableData,
      headStyles: { fillColor: [16, 185, 129] },
      theme: 'striped'
    });
    
    doc.save(`Relatorio_${p.code}_${p.name}.pdf`);
  };

  const addRow = (type: 'costs' | 'incomes') => {
    const newId = Math.random().toString(36).substr(2, 9);
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const defaultBankId = bankAccounts[0]?.id || 'default-cash';

    const newEntry: CostEntry = {
      id: newId,
      item: '',
      amount: 0,
      date: today,
      status: 'paid',
      category: type === 'costs' ? 'Material' : 'Venda',
      bankAccountId: defaultBankId
    };
    setFormData(prev => ({ ...prev, [type]: [...(prev[type] || []), newEntry] }));
  };

  const updateRow = (type: 'costs' | 'incomes', id: string, field: keyof CostEntry, value: any) => {
    setFormData(prev => ({
      ...prev,
      [type]: (prev[type] || []).map(c => c.id === id ? { ...c, [field]: value } : c)
    }));
  };

  const removeRow = (type: 'costs' | 'incomes', id: string) => {
    setFormData(prev => ({
      ...prev,
      [type]: (prev[type] || []).filter(c => c.id !== id)
    }));
  };

  const stats = useMemo(() => {
    const costs = formData.costs || [];
    const incomes = formData.incomes || [];
    const totalIncomesTable = incomes.reduce((acc, i) => acc + (i.amount || 0), 0);
    const totalCostsTable = costs.reduce((acc, c) => acc + (c.amount || 0), 0);
    
    const constructionCosts = costs.filter(c => ['Material', 'Mão de Obra', 'Acabamento'].includes(c.category)).reduce((acc, c) => acc + c.amount, 0);
    const laborCosts = costs.filter(c => c.category === 'Mão de Obra').reduce((acc, c) => acc + c.amount, 0);
    const landCostsReal = costs.filter(c => c.category === 'Terreno').reduce((acc, c) => acc + c.amount, 0);
    const docCosts = costs.filter(c => c.category === 'Documentação').reduce((acc, c) => acc + c.amount, 0);
    
    const totalInvested = totalCostsTable;
    const vgv = formData.salePrice || 0;
    const netProfit = vgv - totalInvested;
    const costPerM2 = formData.areaBuilt && formData.areaBuilt > 0 ? constructionCosts / formData.areaBuilt : 0;
    
    const laborTotalContratado = formData.contractorTotalValue || 0;
    const laborPercent = laborTotalContratado > 0 ? (laborCosts / laborTotalContratado) * 100 : 0;

    return { 
      constructionCosts, laborCosts, landCostsReal, docCosts, totalInvested, 
      vgv, netProfit, costPerM2, totalIncomesTable, totalCostsTable,
      laborTotalContratado, laborPercent
    };
  }, [formData.costs, formData.incomes, formData.areaBuilt, formData.salePrice, formData.contractorTotalValue]);

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm gap-6">
        <div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">
            {filterType === 'lot' ? 'Gestão de Lotes' : 'Obras SONHAR'}
          </h2>
          <p className="text-slate-500 text-sm font-medium">Controle de custos e histórico de entregas.</p>
        </div>
        
        <div className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
          <div className="relative w-full md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar por nome, código ou terreno..." 
              className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500 outline-none transition font-bold text-sm text-slate-900"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <button onClick={() => handleOpenModal()} className="bg-emerald-600 text-white px-8 py-3.5 rounded-2xl hover:bg-emerald-700 transition flex items-center space-x-2 font-black text-xs uppercase tracking-widest shadow-xl shadow-emerald-100 w-full md:w-auto justify-center">
            <Plus size={18} />
            <span>Cadastrar Novo</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {sortedAndFilteredProjects.map((p) => {
          const isCompleted = p.status === 'completed';
          const obra = (p.costs || []).filter(c => ['Material', 'Mão de Obra', 'Acabamento'].includes(c.category)).reduce((acc, c) => acc + c.amount, 0);
          const costM2 = p.areaBuilt > 0 ? obra / p.areaBuilt : 0;
          
          return (
            <div key={p.id} className={`bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col group hover:border-emerald-400 transition-all duration-300 ${isCompleted ? 'opacity-70 grayscale-[0.3] border-dashed bg-slate-50' : ''}`}>
              <div className="h-44 bg-slate-100 relative overflow-hidden">
                <img src={p.type === 'lot' ? 'https://images.unsplash.com/photo-1500382017468-9049fee74a62?auto=format&fit=crop&q=80&w=800' : 'https://images.unsplash.com/photo-1582268611958-ebaf16156271?auto=format&fit=crop&q=80&w=800'} className="w-full h-full object-cover transition group-hover:scale-105 duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20" />
                <div className="absolute top-4 left-4 flex space-x-2">
                  <div className="bg-white/20 backdrop-blur-md text-white text-[8px] font-black px-2 py-1 rounded-lg uppercase tracking-widest border border-white/20">
                    {p.type === 'lot' ? 'Lote' : 'Obra'}
                  </div>
                </div>
                <div className={`absolute top-4 right-4 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${isCompleted ? 'bg-slate-700' : 'bg-emerald-600'}`}>
                  {isCompleted ? 'Finalizada' : p.status}
                </div>
                <div className="absolute bottom-4 left-6 text-white">
                  <h3 className="text-xl font-bold flex items-center">
                    {p.name}
                    {isCompleted && <CheckCircle size={16} className="ml-2 text-emerald-400" />}
                  </h3>
                  <p className="text-[10px] font-black opacity-60 uppercase tracking-widest">{p.code} | Terreno: {p.landCode || 'N/A'}</p>
                </div>
              </div>
              <div className="p-8">
                <div className="space-y-4 mb-6">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Custo Empreitada (Atual / Total)</p>
                    <p className="text-sm font-black text-emerald-600">
                      R$ {((p.costs || []).filter(c => c.category === 'Mão de Obra').reduce((acc, c) => acc + c.amount, 0)).toLocaleString()} / R$ {(p.contractorTotalValue || 0).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Custo Obra (Atual / Total)</p>
                    <p className="text-sm font-black text-slate-800">
                      R$ {obra.toLocaleString()} / R$ {(p.budget?.construction || 0).toLocaleString()}
                    </p>
                  </div>
                </div>
                <button onClick={() => handleOpenModal(p)} className={`w-full py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition flex items-center justify-center space-x-2 ${isCompleted ? 'bg-slate-200 text-slate-600 hover:bg-emerald-600 hover:text-white' : 'bg-slate-900 text-white hover:bg-emerald-600'}`}>
                  {isCompleted ? <History size={14} /> : <TableIcon size={14} />}
                  <span>{isCompleted ? 'Histórico' : 'Gerenciar'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-[98vw] h-[95vh] flex flex-col rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="px-10 py-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-8">
                <div className={`text-white p-3 rounded-2xl ${formData.status === 'completed' ? 'bg-slate-700' : 'bg-emerald-600'}`}><Building2 size={24} /></div>
                <div>
                  <h3 className="text-2xl font-black text-slate-900">{formData.name || 'Nova Unidade'}</h3>
                  <p className={`text-xs font-bold uppercase tracking-widest ${formData.status === 'completed' ? 'text-slate-500' : 'text-emerald-600'}`}>
                    {formData.code} — TERRENO {formData.landCode}
                  </p>
                </div>
                <div className="flex bg-slate-200/60 p-1.5 rounded-[1.2rem]">
                  <TabButton active={activeTab === 'spreadsheet'} onClick={() => setActiveTab('spreadsheet')} icon={TableIcon} label="Financeiro" />
                  <TabButton active={activeTab === 'timeline'} onClick={() => setActiveTab('timeline')} icon={CalendarDays} label="Cronograma" />
                  <TabButton active={activeTab === 'notes'} onClick={() => setActiveTab('notes')} icon={ClipboardList} label="Notas" />
                  <TabButton active={activeTab === 'config'} onClick={() => setActiveTab('config')} icon={Settings} label="Ajustes" />
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <button onClick={generatePDF} className="bg-white text-slate-900 border border-slate-200 px-6 py-3 rounded-xl text-xs font-black shadow-sm hover:bg-slate-50 transition uppercase flex items-center space-x-2">
                  <Download size={16} />
                  <span>Gerar PDF</span>
                </button>
                <button onClick={() => setIsModalOpen(false)} className="px-6 py-3 text-xs font-black text-slate-500 uppercase">Sair</button>
                <button onClick={() => handleSave()} className="bg-emerald-600 text-white px-8 py-3 rounded-xl text-xs font-black shadow-lg hover:bg-emerald-700 transition uppercase">Salvar Tudo</button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-50/30">
              {activeTab === 'spreadsheet' ? (
                <div className="max-w-[1550px] mx-auto p-10 space-y-10">
                   <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                      <SummaryItem label="Materiais/MO" value={stats.constructionCosts} icon={Hammer} color="amber" isCurrency />
                      <SummaryItem label="Custo Terreno Lançado" value={stats.landCostsReal} icon={MapPin} color="blue" isCurrency />
                      <SummaryItem label="VGV (Venda)" value={stats.vgv} icon={DollarSign} color="emerald" isCurrency />
                      <div className="p-6 rounded-[2rem] bg-white border border-slate-200 shadow-sm flex flex-col justify-center">
                         <div className="flex items-center space-x-2 opacity-60 mb-2">
                           <Briefcase size={14} className="text-emerald-600" />
                           <p className="text-[9px] font-black uppercase tracking-widest">Empreita</p>
                         </div>
                         <h4 className="text-lg font-black text-slate-900">R$ {stats.laborCosts.toLocaleString()}</h4>
                         <div className="mt-3">
                            <div className="flex justify-between text-[8px] font-black uppercase text-slate-400 mb-1">
                               <span>Pago: {stats.laborPercent.toFixed(1)}%</span>
                               <span>Total: R$ {stats.laborTotalContratado.toLocaleString()}</span>
                            </div>
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                               <div className="h-full bg-emerald-600" style={{ width: `${Math.min(stats.laborPercent, 100)}%` }} />
                            </div>
                         </div>
                      </div>
                      <div className={`p-6 rounded-[2rem] text-white flex flex-col justify-center border-b-8 ${stats.netProfit >= 0 ? 'bg-emerald-600 border-emerald-800' : 'bg-red-600 border-red-800 shadow-xl shadow-red-100'}`}>
                        <div className="flex items-center space-x-2 opacity-60 mb-1">
                          <PieChart size={16} />
                          <p className="text-[10px] font-black uppercase tracking-widest">Lucro Real</p>
                        </div>
                        <h4 className="text-2xl font-black">R$ {stats.netProfit.toLocaleString()}</h4>
                      </div>
                   </div>

                   <div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
                    <section className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-black uppercase text-slate-400 tracking-widest mb-6">Recebimentos</h4>
                      <table className="w-full text-left text-sm">
                        <tbody className="divide-y divide-slate-50">
                          {(formData.incomes || []).map(income => (
                            <tr key={income.id} className="group">
                              <td className="py-3 pr-4"><input type="date" disabled={formData.status === 'completed'} className="bg-transparent border-none p-0 text-slate-700 text-xs font-bold" value={income.date} onChange={(e) => updateRow('incomes', income.id, 'date', e.target.value)} /></td>
                              <td className="py-3">
                                <input disabled={formData.status === 'completed'} className="w-full bg-transparent border-none p-0 font-bold text-slate-900" placeholder="Nome do item..." value={income.item} onChange={(e) => updateRow('incomes', income.id, 'item', e.target.value)} />
                                <div className="flex items-center space-x-2 mt-1">
                                  <select disabled={formData.status === 'completed'} className="text-[8px] font-black uppercase tracking-widest text-slate-600 bg-slate-50 px-2 py-0.5 rounded border-none cursor-pointer outline-none" value={income.bankAccountId} onChange={(e) => updateRow('incomes', income.id, 'bankAccountId', e.target.value)}>
                                    {bankAccounts.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                  </select>
                                </div>
                              </td>
                              <td className="py-3 text-right text-emerald-600 font-black">R$ <input disabled={formData.status === 'completed'} type="number" className="w-20 bg-transparent border-none p-0 text-right text-emerald-600 font-black" value={income.amount || ''} onChange={(e) => updateRow('incomes', income.id, 'amount', Number(e.target.value))} /></td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot><tr><td colSpan={3} className="pt-4"><button onClick={() => addRow('incomes')} className="text-emerald-600 font-black text-[10px] uppercase">+ Lançar Receita</button></td></tr></tfoot>
                      </table>
                    </section>
                    
                    <section className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-black uppercase text-slate-400 tracking-widest mb-6">Custos da Unidade</h4>
                      <table className="w-full text-left text-sm">
                        <tbody className="divide-y divide-slate-50">
                          {(formData.costs || []).map(cost => (
                            <tr key={cost.id} className="group">
                              <td className="py-3 pr-4"><input disabled={formData.status === 'completed'} type="date" className="bg-transparent border-none p-0 text-slate-700 text-[10px] font-bold" value={cost.date} onChange={(e) => updateRow('costs', cost.id, 'date', e.target.value)} /></td>
                              <td className="py-3">
                                <input disabled={formData.status === 'completed'} className="w-full bg-transparent border-none p-0 font-bold text-slate-900" placeholder="Item de custo..." value={cost.item} onChange={(e) => updateRow('costs', cost.id, 'item', e.target.value)} />
                                <div className="flex items-center space-x-2 mt-1">
                                  <select disabled={formData.status === 'completed'} className="text-[8px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border-none outline-none font-black" value={cost.category} onChange={(e) => updateRow('costs', cost.id, 'category', e.target.value)}>
                                    <option value="Material">Material</option>
                                    <option value="Mão de Obra">Mão de Obra</option>
                                    <option value="Acabamento">Acabamento</option>
                                    <option value="Documentação">Documentação</option>
                                    <option value="Terreno">Terreno</option>
                                  </select>
                                  <select disabled={formData.status === 'completed'} className="text-[8px] font-black uppercase tracking-widest text-slate-600 bg-slate-50 px-2 py-0.5 rounded border-none outline-none" value={cost.bankAccountId} onChange={(e) => updateRow('costs', cost.id, 'bankAccountId', e.target.value)}>
                                    {bankAccounts.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                  </select>
                                  {cost.receiptUrl && (
                                    <button 
                                      onClick={() => window.open(cost.receiptUrl, '_blank')}
                                      className="bg-blue-50 text-blue-600 p-1 rounded hover:bg-blue-100 transition"
                                      title="Ver Comprovante"
                                    >
                                      <Camera size={10} />
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 text-right text-red-500 font-black">R$ <input disabled={formData.status === 'completed'} type="number" className="w-20 bg-transparent border-none p-0 text-right text-red-600 font-black" value={cost.amount || ''} onChange={(e) => updateRow('costs', cost.id, 'amount', Number(e.target.value))} /></td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot><tr><td colSpan={3} className="pt-4"><button onClick={() => addRow('costs')} className="text-red-500 font-black text-[10px] uppercase">+ Lançar Custo</button></td></tr></tfoot>
                      </table>
                    </section>
                   </div>
                </div>
              ) : activeTab === 'notes' ? (
                <div className="max-w-[1000px] mx-auto p-10">
                  <textarea className="w-full h-[500px] bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-sm font-medium text-slate-900 outline-none" placeholder="Notas internas..." value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} />
                </div>
              ) : activeTab === 'timeline' ? (
                <div className="max-w-[1000px] mx-auto p-10 space-y-8">
                  <div className="bg-white p-10 rounded-[2.5rem] border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-10">
                      <div>
                        <h4 className="text-lg font-black text-slate-900">Cronograma de Obra</h4>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Acompanhamento temporal da execução</p>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <p className="text-[9px] font-black text-slate-400 uppercase">Início</p>
                          <p className="text-xs font-bold">{formData.startDate ? new Date(formData.startDate).toLocaleDateString('pt-BR') : 'N/A'}</p>
                        </div>
                        <div className="w-px h-8 bg-slate-100" />
                        <div className="text-right">
                          <p className="text-[9px] font-black text-slate-400 uppercase">Previsão</p>
                          <p className="text-xs font-bold text-emerald-600">{formData.expectedEndDate ? new Date(formData.expectedEndDate).toLocaleDateString('pt-BR') : 'Definir'}</p>
                        </div>
                      </div>
                    </div>

                    <div className="relative pt-10 pb-20">
                      <div className="absolute left-0 right-0 h-1 bg-slate-100 top-[5.5rem] rounded-full" />
                      <div className="grid grid-cols-4 gap-4 relative z-10">
                        <TimelinePoint label="Fundação" active={formData.status !== 'planning'} />
                        <TimelinePoint label="Alvenaria" active={['active', 'finishing', 'completed'].includes(formData.status || '')} />
                        <TimelinePoint label="Acabamento" active={['finishing', 'completed'].includes(formData.status || '')} />
                        <TimelinePoint label="Entrega" active={formData.status === 'completed'} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-8 mt-10 p-8 bg-slate-50 rounded-3xl border border-slate-100">
                      <div>
                        <label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Data de Início Real</label>
                        <input type="date" className="w-full bg-white border-none p-4 rounded-xl font-bold text-slate-900" value={formData.startDate} onChange={(e) => setFormData({...formData, startDate: e.target.value})} />
                      </div>
                      <div>
                        <label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Previsão de Entrega</label>
                        <input type="date" className="w-full bg-white border-none p-4 rounded-xl font-bold text-slate-900" value={formData.expectedEndDate} onChange={(e) => setFormData({...formData, expectedEndDate: e.target.value})} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="max-w-[1200px] mx-auto p-10 space-y-8">
                  <div className="bg-white p-10 rounded-3xl border border-slate-200">
                    <h4 className="text-xs font-black uppercase text-slate-400 mb-8 flex items-center"><Info size={18} className="mr-3" /> Configuração Estratégica</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                      <div className="space-y-6">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Identificação</p>
                        <div><label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Código da Obra</label><input className="w-full bg-slate-50 border-none p-4 rounded-xl font-bold text-slate-900" value={formData.code} onChange={(e) => setFormData({...formData, code: e.target.value})} /></div>
                        <div><label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Nome/Apelido</label><input className="w-full bg-slate-50 border-none p-4 rounded-xl font-bold text-slate-900" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} /></div>
                      </div>
                      <div className="space-y-6">
                        <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Engenharia</p>
                        <div><label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Cód. do Terreno</label><input className="w-full bg-slate-50 border-none p-4 rounded-xl font-bold text-slate-900" value={formData.landCode} onChange={(e) => setFormData({...formData, landCode: e.target.value})} /></div>
                        <div className="grid grid-cols-2 gap-4">
                          <div><label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Área Constr. (m²)</label><input type="number" className="w-full bg-slate-50 border-none p-4 rounded-xl font-bold text-slate-900" value={formData.areaBuilt} onChange={(e) => setFormData({...formData, areaBuilt: Number(e.target.value)})} /></div>
                        </div>
                      </div>
                      <div className="space-y-6">
                        <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Financeiro Estratégico</p>
                        <div><label className="text-[9px] font-black uppercase text-emerald-600 block mb-2">Valor de Venda (VGV)</label><input type="number" className="w-full bg-emerald-50 border-2 border-emerald-100 p-4 rounded-xl font-black text-emerald-700" value={formData.salePrice} onChange={(e) => setFormData({...formData, salePrice: Number(e.target.value)})} /></div>
                        <div><label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Custo Lote (Valor Terreno)</label><input type="number" className="w-full bg-slate-50 border-none p-4 rounded-xl font-bold text-slate-900" value={formData.budget?.land} onChange={(e) => setFormData({...formData, budget: { ...formData.budget!, land: Number(e.target.value) }})} /></div>
                        <div><label className="text-[9px] font-black uppercase text-slate-400 block mb-2">Total Empreitada (Mão de Obra)</label><input type="number" className="w-full bg-slate-50 border-none p-4 rounded-xl font-bold text-slate-900" value={formData.contractorTotalValue} onChange={(e) => setFormData({...formData, contractorTotalValue: Number(e.target.value)})} /></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SummaryItem = ({ label, value, icon: Icon, color, isCurrency }: any) => {
  const colors: any = {
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    blue: 'bg-blue-50 text-blue-700'
  };
  return (
    <div className={`p-6 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col justify-center ${colors[color]}`}>
      <div className="flex items-center space-x-2 opacity-60 mb-2">
        <Icon size={14} />
        <p className="text-[9px] font-black uppercase tracking-widest">{label}</p>
      </div>
      <h4 className="text-xl font-black">{isCurrency ? `R$ ${value.toLocaleString()}` : value}</h4>
    </div>
  );
};

const TabButton = ({ active, onClick, icon: Icon, label }: any) => (
  <button onClick={onClick} className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl text-[10px] font-black transition-all ${active ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>
    <Icon size={14} /><span className="uppercase tracking-widest">{label}</span>
  </button>
);

const TimelinePoint = ({ label, active }: { label: string, active: boolean }) => (
  <div className="flex flex-col items-center">
    <div className={`w-12 h-12 rounded-full flex items-center justify-center border-4 transition-all duration-500 ${active ? 'bg-emerald-600 border-emerald-100 text-white shadow-lg shadow-emerald-100' : 'bg-white border-slate-50 text-slate-300'}`}>
      {active ? <CheckCircle size={20} /> : <div className="w-2 h-2 bg-slate-200 rounded-full" />}
    </div>
    <p className={`mt-4 text-[10px] font-black uppercase tracking-widest ${active ? 'text-slate-900' : 'text-slate-300'}`}>{label}</p>
  </div>
);

export default Projects;
