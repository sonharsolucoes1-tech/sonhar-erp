
import React, { useMemo, useState } from 'react';
import { CommercialLead, Project } from '../types';
import { sendTelegramNotification } from '../services/telegramService';
import { 
  Users, Target, CheckCircle2, AlertCircle, 
  Search, TrendingUp, BarChart3, Building2,
  Plus, X, Save, Trash2, Phone, Mail, DollarSign,
  MapPin, Receipt, ClipboardList, Info
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, Cell
} from 'recharts';

interface CommercialProps {
  leads: CommercialLead[];
  setLeads: React.Dispatch<React.SetStateAction<CommercialLead[]>>;
  projects: Project[];
  readOnly?: boolean;
}

const Commercial: React.FC<CommercialProps> = ({ leads, setLeads, projects, readOnly }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CommercialLead | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [formData, setFormData] = useState<Partial<CommercialLead>>({
    name: '',
    status: 'lead',
    source: 'Indicação',
    targetProjectId: '',
    value: 0,
    commissionValue: 0,
    workAddress: '',
    notes: '',
    date: new Date().toISOString().split('T')[0]
  });

  const stats = useMemo(() => {
    const counts = {
      lead: leads.filter(l => l.status === 'lead').length,
      analysis: leads.filter(l => l.status === 'analysis').length,
      approved: leads.filter(l => l.status === 'approved').length,
      signed: leads.filter(l => l.status === 'signed').length,
      lost: leads.filter(l => l.status === 'lost').length,
      total: leads.length
    };
    const conversionRate = counts.total > 0 ? (counts.signed / counts.total) * 100 : 0;
    const totalCommissions = leads.filter(l => l.status === 'signed').reduce((acc, l) => acc + (l.commissionValue || 0), 0);
    const totalSales = leads.filter(l => l.status === 'signed').reduce((acc, l) => acc + l.value, 0);
    
    // Monthly breakdown
    const monthlyData: Record<string, { leads: number, signed: number, value: number }> = {};
    leads.forEach(l => {
      const month = l.date.substring(0, 7); // YYYY-MM
      if (!monthlyData[month]) {
        monthlyData[month] = { leads: 0, signed: 0, value: 0 };
      }
      monthlyData[month].leads++;
      if (l.status === 'signed') {
        monthlyData[month].signed++;
        monthlyData[month].value += l.value;
      }
    });

    const monthlyReport = Object.entries(monthlyData)
      .map(([month, data]) => ({
        month,
        ...data,
        conversion: data.leads > 0 ? (data.signed / data.leads) * 100 : 0
      }))
      .sort((a, b) => b.month.localeCompare(a.month));

    return { ...counts, conversionRate, totalCommissions, totalSales, monthlyReport };
  }, [leads]);

  const handleOpenModal = (lead?: CommercialLead) => {
    if (readOnly && !lead) return;
    if (lead) {
      setEditingLead(lead);
      setFormData(lead);
    } else {
      setEditingLead(null);
      setFormData({
        name: '',
        status: 'lead',
        source: 'Instagram',
        targetProjectId: projects[0]?.id || '',
        value: 0,
        commissionValue: 0,
        workAddress: '',
        notes: '',
        date: new Date().toISOString().split('T')[0]
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (readOnly) return;
    const isNew = !editingLead;
    const newLead = {
      ...(formData as CommercialLead),
      id: editingLead ? editingLead.id : Math.random().toString(36).substr(2, 9)
    };
    setLeads(prev => editingLead 
      ? prev.map(l => l.id === editingLead.id ? newLead : l)
      : [newLead, ...prev]
    );

    if (isNew) {
      sendTelegramNotification(`🚀 <b>Novo Lead Cadastrado!</b>\n\n<b>Cliente:</b> ${newLead.name}\n<b>Origem:</b> ${newLead.source}\n<b>Valor Estimado:</b> R$ ${newLead.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n<b>Status:</b> ${newLead.status}`);
    }

    setIsModalOpen(false);
  };

  const deleteLead = (id: string) => {
    if (readOnly) return;
    if(confirm('Excluir este lead permanentemente?')) {
      setLeads(prev => prev.filter(l => l.id !== id));
    }
  };

  const chartData = [
    { name: 'Leads', value: stats.lead, color: '#10b981' },
    { name: 'Análise', value: stats.analysis, color: '#f59e0b' },
    { name: 'Aprovados', value: stats.approved, color: '#059669' },
    { name: 'Fechados', value: stats.signed, color: '#064e3b' },
    { name: 'Perdidos', value: stats.lost, color: '#ef4444' }
  ];

  return (
    <div className="space-y-10 pb-20">
      <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-8">
        <div>
          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.3em] mb-2 block">Célula de Vendas</span>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-none">Gestão de Contratos</h2>
          <p className="text-slate-500 font-medium mt-2">Acompanhe do primeiro contato ao fechamento da obra.</p>
        </div>
        {!readOnly && (
          <button onClick={() => handleOpenModal()} className="bg-emerald-600 text-white px-8 py-4 rounded-2xl font-black uppercase text-xs tracking-widest flex items-center space-x-3 shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition transform hover:scale-105">
            <Plus size={20} />
            <span>Cadastrar Novo</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        <MiniStat label="Leads Ativos" value={stats.lead} color="bg-emerald-50 text-emerald-600" />
        <MiniStat label="Conversão" value={`${stats.conversionRate.toFixed(1)}%`} color="bg-slate-900 text-emerald-400" />
        <MiniStat label="Contratos" value={stats.signed} color="bg-emerald-900 text-white" />
        <MiniStat label="VGV Total" value={`R$ ${stats.totalSales.toLocaleString()}`} color="bg-white border-slate-200" />
        <div className="p-6 rounded-2xl border border-amber-200 bg-amber-50 text-center shadow-sm">
           <p className="text-[8px] font-black uppercase tracking-[0.2em] mb-1 text-amber-600">Comissões Previstas</p>
           <p className="text-lg font-black tracking-tighter text-amber-800">R$ {stats.totalCommissions.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        <div className="xl:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
           <div className="flex items-center justify-between mb-8">
              <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest">Base de Clientes</h3>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                <input placeholder="Filtrar por nome..." className="w-full pl-10 pr-4 py-2 bg-slate-50 border-none rounded-xl text-xs font-bold text-slate-900" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
              </div>
           </div>
           <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                    <th className="pb-4">Identificação</th>
                    <th className="pb-4">Status</th>
                    <th className="pb-4">VGV / Comissão</th>
                    <th className="pb-4">Localização Obra</th>
                    <th className="pb-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {leads.filter(l => l.name.toLowerCase().includes(searchTerm.toLowerCase())).map(lead => (
                    <tr key={lead.id} className="group hover:bg-slate-50 transition-colors">
                      <td className="py-5">
                        <p className="text-sm font-black text-slate-800">{lead.name}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">{lead.source}</p>
                      </td>
                      <td className="py-5">
                        <span className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest ${
                          lead.status === 'signed' ? 'bg-emerald-900 text-white' :
                          lead.status === 'lost' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
                        }`}>
                          {lead.status}
                        </span>
                      </td>
                      <td className="py-5">
                        <p className="text-xs font-black text-slate-900">R$ {lead.value.toLocaleString()}</p>
                        <p className="text-[9px] font-bold text-amber-600 mt-0.5">Com: R$ {lead.commissionValue?.toLocaleString()}</p>
                      </td>
                      <td className="py-5">
                         <div className="flex items-center space-x-2 text-[10px] text-slate-500 font-bold truncate max-w-[150px]">
                            <MapPin size={12} className="text-slate-300 shrink-0" />
                            <span>{lead.workAddress || 'A definir'}</span>
                         </div>
                      </td>
                      <td className="py-5 text-right space-x-2">
                        <button onClick={() => handleOpenModal(lead)} className="p-2 text-slate-300 hover:text-emerald-600 transition">
                           {readOnly ? <Info size={16} /> : <Target size={16} />}
                        </button>
                        {!readOnly && <button onClick={() => deleteLead(lead.id)} className="p-2 text-slate-300 hover:text-red-500 transition"><Trash2 size={16} /></button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
           </div>
        </div>

        <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl text-white">
          <h3 className="text-xs font-black uppercase text-emerald-400 tracking-widest mb-10 flex items-center">
            <BarChart3 size={18} className="mr-3" /> Distribuição do Funil
          </h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" hide />
                <Tooltip cursor={{fill: '#1e293b'}} contentStyle={{ backgroundColor: '#0f172a', border: 'none', borderRadius: '12px', fontSize: '10px' }} />
                <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                  {chartData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-8 space-y-4">
            {chartData.map((item, i) => (
              <div key={i} className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest">
                <div className="flex items-center">
                  <div className="w-2 h-2 rounded-full mr-3" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-400">{item.name}</span>
                </div>
                <span>{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white p-10 rounded-[3rem] border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest">Relatório Mensal CRM</h3>
            <p className="text-[10px] font-bold text-slate-400 mt-1">Levantamento histórico de performance comercial.</p>
          </div>
          <BarChart3 size={20} className="text-emerald-600" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[9px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                <th className="pb-4">Mês Referência</th>
                <th className="pb-4">Novos Leads</th>
                <th className="pb-4">Contratos Fechados</th>
                <th className="pb-4">VGV Vendido</th>
                <th className="pb-4 text-right">Taxa Conversão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {stats.monthlyReport.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="py-4">
                    <span className="text-xs font-black text-slate-900 uppercase">
                      {new Date(row.month + '-02').toLocaleString('pt-BR', { month: 'long', year: 'numeric' })}
                    </span>
                  </td>
                  <td className="py-4">
                    <span className="text-xs font-bold text-slate-600">{row.leads} leads</span>
                  </td>
                  <td className="py-4">
                    <span className="text-xs font-bold text-emerald-600">{row.signed} fechamentos</span>
                  </td>
                  <td className="py-4">
                    <span className="text-xs font-black text-slate-900">R$ {row.value.toLocaleString()}</span>
                  </td>
                  <td className="py-4 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-600" style={{ width: `${Math.min(row.conversion, 100)}%` }} />
                      </div>
                      <span className="text-[10px] font-black text-slate-900">{row.conversion.toFixed(1)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {stats.monthlyReport.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 font-bold italic">Nenhum dado histórico disponível.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-900/90 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
            <div className="p-10 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                 <h3 className="text-2xl font-black text-slate-900 uppercase tracking-tight">{editingLead ? 'Ajustar Contrato' : 'Novo Interessado'}</h3>
                 <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mt-1">Detalhamento de Venda</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600"><X size={24} /></button>
            </div>
            
            <div className="p-10 overflow-y-auto max-h-[70vh] custom-scrollbar">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest border-b border-slate-100 pb-2">Identificação do Cliente</p>
                    <div>
                      <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Nome Completo</label>
                      <input readOnly={readOnly} className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold text-slate-900" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Origem do Contato</label>
                      <select disabled={readOnly} className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold text-slate-900" value={formData.source} onChange={e => setFormData({...formData, source: e.target.value})}>
                        <option value="Instagram">Instagram Ads</option>
                        <option value="Facebook">Facebook Ads</option>
                        <option value="Indicação">Indicação de Terceiros</option>
                        <option value="Placa">Placa no Terreno</option>
                        <option value="Imobiliária">Parceria Imobiliária</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Status Funil</label>
                      <select disabled={readOnly} className={`w-full p-4 rounded-2xl font-black uppercase text-xs tracking-widest outline-none border-none ${
                        formData.status === 'signed' ? 'bg-emerald-900 text-white' : 'bg-slate-50 text-slate-900'
                      }`} value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}>
                        <option value="lead">Lead Inicial</option>
                        <option value="analysis">Análise de Crédito</option>
                        <option value="approved">Crédito Aprovado</option>
                        <option value="signed">CONTRATO ASSINADO</option>
                        <option value="lost">Venda Perdida</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest border-b border-emerald-50 pb-2">Valores e Localização</p>
                    <div>
                      <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Unidade Referência</label>
                      <select disabled={readOnly} className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold text-slate-900" value={formData.targetProjectId} onChange={e => setFormData({...formData, targetProjectId: e.target.value})}>
                        <option value="">Geral / Sem Unidade</option>
                        {projects.map(p => <option key={p.id} value={p.id}>{p.code} - {p.name}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                       <div>
                         <label className="text-[9px] font-black uppercase text-emerald-600 block mb-2">Valor Venda (VGV)</label>
                         <input readOnly={readOnly} type="number" className="w-full bg-emerald-50 border-none p-4 rounded-2xl font-black text-emerald-700" value={formData.value} onChange={e => setFormData({...formData, value: Number(e.target.value)})} />
                       </div>
                       <div>
                         <label className="text-[9px] font-black uppercase text-amber-600 block mb-2">Valor Comissão</label>
                         <input readOnly={readOnly} type="number" className="w-full bg-amber-50 border-none p-4 rounded-2xl font-black text-amber-700" value={formData.commissionValue} onChange={e => setFormData({...formData, commissionValue: Number(e.target.value)})} />
                       </div>
                    </div>
                    <div>
                      <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Endereço Exato da Obra</label>
                      <div className="relative">
                         <MapPin size={16} className="absolute left-4 top-4 text-slate-400" />
                         <input readOnly={readOnly} placeholder="Rua, Número, Bairro, Lote..." className="w-full bg-slate-50 border-none p-4 pl-12 rounded-2xl font-bold text-slate-900" value={formData.workAddress} onChange={e => setFormData({...formData, workAddress: e.target.value})} />
                      </div>
                    </div>
                  </div>

                  <div className="col-span-full">
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block flex items-center">
                       <ClipboardList size={14} className="mr-2" /> Notas de Negociação e Detalhes de Pagamento
                    </label>
                    <textarea 
                      readOnly={readOnly}
                      placeholder="Detalhes sobre parcelamento da entrada, exigências do cliente ou pendências documentais..."
                      className="w-full bg-slate-50 border-none p-6 rounded-[2rem] font-medium h-32 focus:ring-2 focus:ring-emerald-500 transition-all resize-none text-slate-900"
                      value={formData.notes}
                      onChange={e => setFormData({...formData, notes: e.target.value})}
                    />
                  </div>
               </div>
               
               {!readOnly && (
                 <button onClick={handleSave} className="w-full bg-emerald-600 text-white py-6 rounded-3xl font-black uppercase text-xs tracking-widest shadow-2xl shadow-emerald-100 flex items-center justify-center space-x-3 hover:bg-emerald-700 transition mt-10">
                   <Save size={20} />
                   <span>Atualizar Ficha do Cliente</span>
                 </button>
               )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MiniStat = ({ label, value, color }: any) => (
  <div className={`p-6 rounded-2xl border border-slate-200 text-center shadow-sm ${color}`}>
    <p className="text-[8px] font-black uppercase tracking-[0.2em] mb-1 opacity-60">{label}</p>
    <p className="text-lg font-black tracking-tighter">{value}</p>
  </div>
);

export default Commercial;
