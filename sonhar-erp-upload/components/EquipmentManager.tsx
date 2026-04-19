
import React, { useState, useMemo } from 'react';
import { Equipment, Project } from '../types';
import { 
  Wrench, Plus, Search, ArrowRightLeft, 
  Trash2, Building2, LayoutGrid, List,
  Hammer, Drill, Truck, CheckCircle, Clock,
  AlertTriangle, X, Save, History
} from 'lucide-react';

interface EquipmentManagerProps {
  equipment: Equipment[];
  setEquipment: React.Dispatch<React.SetStateAction<Equipment[]>>;
  projects: Project[];
}

const EquipmentManager: React.FC<EquipmentManagerProps> = ({ equipment, setEquipment, projects }) => {
  const [viewMode, setViewMode] = useState<'all' | 'by_project'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Equipment | null>(null);
  const [selectedItem, setSelectedItem] = useState<Equipment | null>(null);

  const [formData, setFormData] = useState<Partial<Equipment>>({
    name: '',
    category: 'Ferramenta',
    status: 'available',
    currentProjectId: 'storage',
    quantity: 1,
    code: ''
  });

  const [transferProjectId, setTransferProjectId] = useState('storage');

  const filteredEquipment = useMemo(() => {
    return equipment.filter(e => 
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (e.code && e.code.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [equipment, searchTerm]);

  const stats = useMemo(() => {
    return {
      total: equipment.reduce((acc, e) => acc + e.quantity, 0),
      inUse: equipment.filter(e => e.status === 'in_use').reduce((acc, e) => acc + e.quantity, 0),
      maintenance: equipment.filter(e => e.status === 'maintenance').reduce((acc, e) => acc + e.quantity, 0),
      storage: equipment.filter(e => e.currentProjectId === 'storage').reduce((acc, e) => acc + e.quantity, 0)
    };
  }, [equipment]);

  const handleOpenModal = (item?: Equipment) => {
    if (item) {
      setEditingItem(item);
      setFormData(item);
    } else {
      setEditingItem(null);
      setFormData({
        name: '',
        category: 'Ferramenta',
        status: 'available',
        currentProjectId: 'storage',
        quantity: 1,
        code: `PAT-${Math.floor(Math.random() * 9999)}`
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = () => {
    const newItem = {
      ...(formData as Equipment),
      id: editingItem ? editingItem.id : Math.random().toString(36).substr(2, 9),
      lastMovement: new Date().toISOString().split('T')[0]
    };
    setEquipment(prev => editingItem 
      ? prev.map(e => e.id === editingItem.id ? newItem : e)
      : [...prev, newItem]
    );
    setIsModalOpen(false);
  };

  const handleTransfer = () => {
    if (!selectedItem) return;
    const updatedStatus = transferProjectId === 'storage' ? 'available' : 'in_use';
    const updatedItem: Equipment = {
      ...selectedItem,
      currentProjectId: transferProjectId,
      status: updatedStatus as any,
      lastMovement: new Date().toISOString().split('T')[0]
    };
    setEquipment(prev => prev.map(e => e.id === selectedItem.id ? updatedItem : e));
    setIsTransferModalOpen(false);
  };

  const deleteItem = (id: string) => {
    if (confirm('Deseja excluir este item do patrimônio?')) {
      setEquipment(prev => prev.filter(e => e.id !== id));
    }
  };

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-500">
      {/* Header com Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <StatCard label="Total Geral" value={stats.total} icon={Hammer} color="emerald" />
        <StatCard label="Em Obra" value={stats.inUse} icon={Truck} color="blue" />
        <StatCard label="Almoxarifado" value={stats.storage} icon={Building2} color="slate" />
        <StatCard label="Manutenção" value={stats.maintenance} icon={AlertTriangle} color="amber" />
      </div>

      {/* Controles e Busca */}
      <div className="flex flex-col md:flex-row justify-between items-center gap-6 bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-4 bg-slate-100 p-1.5 rounded-2xl">
          <button 
            onClick={() => setViewMode('all')}
            className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${viewMode === 'all' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <LayoutGrid size={14} />
            <span>Todos Itens</span>
          </button>
          <button 
            onClick={() => setViewMode('by_project')}
            className={`flex items-center space-x-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${viewMode === 'by_project' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            <Building2 size={14} />
            <span>Por Localização</span>
          </button>
        </div>

        <div className="flex items-center space-x-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              placeholder="Buscar por nome ou código..." 
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 transition-all font-bold"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <button 
            onClick={() => handleOpenModal()}
            className="bg-emerald-600 text-white px-8 py-3.5 rounded-xl font-black uppercase text-[10px] tracking-widest shadow-xl shadow-emerald-100 flex items-center space-x-2 hover:bg-emerald-700 transition"
          >
            <Plus size={18} />
            <span>Cadastrar Ativo</span>
          </button>
        </div>
      </div>

      {viewMode === 'all' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEquipment.map(item => (
            <div key={item.id} className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm group hover:border-emerald-400 transition-all">
              <div className="flex justify-between items-start mb-6">
                <div className={`p-4 rounded-2xl ${
                  item.status === 'available' ? 'bg-emerald-50 text-emerald-600' :
                  item.status === 'in_use' ? 'bg-blue-50 text-blue-600' : 'bg-amber-50 text-amber-600'
                }`}>
                  {item.category === 'Ferramenta' ? <Wrench size={24} /> :
                   item.category === 'Máquina' ? <Truck size={24} /> : <Drill size={24} />}
                </div>
                <div className="flex space-x-2">
                   <button 
                     onClick={() => { setSelectedItem(item); setIsTransferModalOpen(true); }}
                     className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-emerald-600 hover:text-white transition"
                     title="Mover Localização"
                   >
                     <ArrowRightLeft size={18} />
                   </button>
                   <button 
                     onClick={() => handleOpenModal(item)}
                     className="p-2.5 text-slate-300 hover:text-blue-500 transition"
                   >
                     <History size={18} />
                   </button>
                   <button 
                     onClick={() => deleteItem(item.id)}
                     className="p-2.5 text-slate-300 hover:text-red-500 transition"
                   >
                     <Trash2 size={18} />
                   </button>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="text-lg font-black text-slate-900 leading-tight">{item.name}</h4>
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">{item.code || 'S/ Patrimônio'}</p>
                </div>

                <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-100">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Local Atual</p>
                    <div className="flex items-center space-x-2">
                      <Building2 size={12} className="text-emerald-500" />
                      <span className="text-[10px] font-black text-slate-700 uppercase">
                        {item.currentProjectId === 'storage' ? 'Almoxarifado Central' : projects.find(p => p.id === item.currentProjectId)?.name || 'Obra Desconhecida'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Quantidade</p>
                    <span className="text-lg font-black text-slate-900">{item.quantity} un</span>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest ${
                    item.status === 'available' ? 'bg-emerald-100 text-emerald-700' :
                    item.status === 'in_use' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {item.status === 'available' ? 'Disponível' : 
                     item.status === 'in_use' ? 'Em Obra' : 'Em Manutenção'}
                  </div>
                  <span className="text-[8px] font-bold text-slate-400 uppercase">Mov: {item.lastMovement}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-10">
          <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200">
            <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest mb-8 flex items-center">
              <Building2 size={16} className="mr-3" /> Almoxarifado Central (Disponível)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {equipment.filter(e => e.currentProjectId === 'storage').map(e => (
                <div key={e.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-slate-800 uppercase">{e.name}</p>
                    <p className="text-[9px] font-bold text-slate-400">{e.quantity} unidades</p>
                  </div>
                  <button onClick={() => { setSelectedItem(e); setIsTransferModalOpen(true); }} className="text-emerald-600 hover:bg-white p-2 rounded-lg transition shadow-sm">
                    <ArrowRightLeft size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {projects.map(p => (
            <div key={p.id} className="bg-white p-8 rounded-[2.5rem] border border-slate-200">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest flex items-center">
                  <Building2 size={16} className="mr-3 text-emerald-600" /> Ferramental em: {p.name} ({p.code})
                </h3>
                <div className="flex items-center space-x-2">
                  <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${
                    p.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                    p.status === 'completed' ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {p.status}
                  </span>
                  <span className="text-[9px] font-black text-emerald-600 uppercase bg-emerald-50 px-3 py-1 rounded-lg">
                    {equipment.filter(e => e.currentProjectId === p.id).length} Itens Alocados
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {equipment.filter(e => e.currentProjectId === p.id).map(e => (
                  <div key={e.id} className="p-5 bg-emerald-50/30 rounded-2xl border border-emerald-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-black text-slate-800 uppercase">{e.name}</p>
                      <p className="text-[9px] font-bold text-emerald-600">{e.quantity} unidades</p>
                    </div>
                    <button onClick={() => { setSelectedItem(e); setIsTransferModalOpen(true); }} className="text-slate-400 hover:text-emerald-600 p-2 rounded-lg transition">
                      <ArrowRightLeft size={16} />
                    </button>
                  </div>
                ))}
                {equipment.filter(e => e.currentProjectId === p.id).length === 0 && (
                  <p className="col-span-full py-6 text-[10px] font-black text-slate-300 uppercase italic text-center">Nenhum equipamento alocado nesta obra.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Cadastro */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-slate-900/90 backdrop-blur-md">
           <div className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="p-10 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">{editingItem ? 'Editar Ativo' : 'Novo Patrimônio'}</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600"><X size={24} /></button>
              </div>
              <div className="p-10 space-y-6">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Nome da Ferramenta / Máquina</label>
                  <input placeholder="Ex: Betoneira 400L CSM" className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Cód. Patrimônio</label>
                    <input className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold" value={formData.code} onChange={e => setFormData({...formData, code: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Quantidade</label>
                    <input type="number" className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold" value={formData.quantity} onChange={e => setFormData({...formData, quantity: Number(e.target.value)})} />
                  </div>
                </div>
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Categoria</label>
                  <select className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value as any})}>
                    <option value="Ferramenta">Ferramenta Manual (Pás, etc)</option>
                    <option value="Máquina">Máquina Pesada (Betoneiras)</option>
                    <option value="Andaime/Eshcoramento">Andaimes / Escoras</option>
                  </select>
                </div>
                <button onClick={handleSave} className="w-full bg-emerald-600 text-white py-5 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl flex items-center justify-center space-x-3 hover:bg-emerald-700 transition">
                  <Save size={18} />
                  <span>Sincronizar Patrimônio</span>
                </button>
              </div>
           </div>
        </div>
      )}

      {/* Modal de Transferência */}
      {isTransferModalOpen && selectedItem && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-slate-950/95 backdrop-blur-md">
           <div className="bg-white w-full max-w-sm rounded-[3rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="p-10 border-b border-slate-100 text-center">
                <div className="bg-emerald-100 text-emerald-600 w-16 h-16 rounded-3xl flex items-center justify-center mx-auto mb-6">
                  <ArrowRightLeft size={32} />
                </div>
                <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Mover Localização</h3>
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-[0.2em] mt-2">{selectedItem.name}</p>
              </div>
              <div className="p-10 space-y-6">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Destinar para ({projects.length} locais disponíveis):</label>
                  <div className="relative">
                    <select 
                      className="w-full bg-slate-50 border-none p-4 rounded-2xl font-bold appearance-none"
                      value={transferProjectId}
                      onChange={e => setTransferProjectId(e.target.value)}
                    >
                      <option value="storage">Almoxarifado Central</option>
                      <optgroup label="Obras e Lotes Ativos">
                        {projects.filter(p => p.status !== 'completed').map(p => (
                          <option key={p.id} value={p.id}>{p.code} - {p.name} ({p.status})</option>
                        ))}
                      </optgroup>
                      <optgroup label="Finalizados / Arquivados">
                        {projects.filter(p => p.status === 'completed').map(p => (
                          <option key={p.id} value={p.id}>{p.code} - {p.name} (Finalizada)</option>
                        ))}
                      </optgroup>
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <List size={16} />
                    </div>
                  </div>
                </div>
                <button onClick={handleTransfer} className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl flex items-center justify-center space-x-3 hover:bg-emerald-600 transition">
                  <CheckCircle size={18} />
                  <span>Confirmar Movimentação</span>
                </button>
                <button onClick={() => setIsTransferModalOpen(false)} className="w-full text-[10px] font-black text-slate-400 uppercase tracking-widest py-2">Cancelar</button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ label, value, icon: Icon, color }: any) => {
  const colors: any = {
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    slate: 'bg-slate-50 text-slate-600 border-slate-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100'
  };
  return (
    <div className={`p-8 rounded-[2.5rem] border shadow-sm flex flex-col justify-center ${colors[color]}`}>
      <div className="flex items-center space-x-2 opacity-60 mb-2">
        <Icon size={14} />
        <p className="text-[9px] font-black uppercase tracking-widest">{label}</p>
      </div>
      <h4 className="text-3xl font-black text-slate-900 tracking-tighter">{value} <span className="text-xs font-bold text-slate-400">unid</span></h4>
    </div>
  );
};

export default EquipmentManager;
