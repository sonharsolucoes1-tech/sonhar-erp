
import React, { useState, useMemo, useEffect } from 'react';
import { InventoryItem, Project, CostEntry, BankAccount, UserRole } from '../types';
import { sendTelegramNotification } from '../services/telegramService';
import { Package, Search, Plus, Trash2, ArrowRightLeft, X, Save, AlertCircle } from 'lucide-react';

interface InventoryProps {
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  projects: Project[];
  setProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  bankAccounts: BankAccount[];
  userRole?: UserRole;
}

const Inventory: React.FC<InventoryProps> = ({ inventory, setInventory, projects, setProjects, bankAccounts, userRole }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  
  const [transferData, setTransferData] = useState({
    projectId: '',
    quantity: 0,
    bankAccountId: bankAccounts[0]?.id || ''
  });

  const canEdit = userRole === 'admin' || userRole === 'operational';

  useEffect(() => {
    if (isTransferModalOpen && projects.length > 0 && !transferData.projectId) {
      setTransferData(prev => ({ ...prev, projectId: projects[0].id }));
    }
  }, [isTransferModalOpen, projects]);

  const totalStockValue = useMemo(() => {
    return inventory.reduce((acc, item) => acc + (Number(item.quantity || 0) * Number(item.unitPrice || 0)), 0);
  }, [inventory]);

  const handleAddItem = () => {
    if (!canEdit) return;
    const newItem: InventoryItem = {
      id: Math.random().toString(36).substr(2, 9),
      name: 'Novo Material',
      category: 'Básico',
      quantity: 0,
      unit: 'Unid',
      minQuantity: 5,
      lastRestock: new Date().toISOString().split('T')[0],
      unitPrice: 0
    };
    setInventory(prev => [...prev, newItem]);
  };

  const updateItem = (id: string, field: keyof InventoryItem, value: any) => {
    if (!canEdit) return;
    setInventory(prev => prev.map(item => item.id === id ? { ...item, [field]: value } : item));
  };

  const handleOpenTransfer = (item: InventoryItem) => {
    if (!canEdit) return;
    setSelectedItem(item);
    setTransferData({ 
      projectId: projects[0]?.id || '', 
      quantity: 1,
      bankAccountId: bankAccounts[0]?.id || ''
    });
    setIsTransferModalOpen(true);
  };

  const handleConfirmTransfer = () => {
    if (!canEdit || !selectedItem || !transferData.projectId || transferData.quantity <= 0) {
      alert("Por favor, selecione uma obra e uma quantidade válida.");
      return;
    }
    
    if (transferData.quantity > selectedItem.quantity) {
      alert('Estoque insuficiente para esta movimentação!');
      return;
    }

    const totalAmount = transferData.quantity * selectedItem.unitPrice;
    const newCost: CostEntry = {
      id: Math.random().toString(36).substr(2, 9),
      item: `ESTOQUE: ${selectedItem.name} (${transferData.quantity} ${selectedItem.unit})`,
      amount: totalAmount,
      date: new Date().toISOString().split('T')[0],
      status: 'paid',
      category: 'Material',
      bankAccountId: transferData.bankAccountId
    };

    setInventory(prev => prev.map(item => 
      item.id === selectedItem.id ? { ...item, quantity: item.quantity - transferData.quantity } : item
    ));

    // Notificação Telegram se o estoque ficar baixo
    const remainingQuantity = selectedItem.quantity - transferData.quantity;
    if (remainingQuantity <= selectedItem.minQuantity) {
      sendTelegramNotification(`⚠️ <b>Estoque Crítico!</b>\n\n<b>Material:</b> ${selectedItem.name}\n<b>Quantidade Atual:</b> ${remainingQuantity} ${selectedItem.unit}\n<b>Mínimo Desejado:</b> ${selectedItem.minQuantity} ${selectedItem.unit}\n\n<i>Favor providenciar reposição.</i>`);
    }

    setProjects(prev => prev.map(p => {
      if (p.id === transferData.projectId) {
        const updatedCosts = [...(p.costs || []), newCost];
        return { 
          ...p, 
          costs: updatedCosts,
          spent: { ...p.spent, direct: (p.spent.direct || 0) + totalAmount }
        };
      }
      return p;
    }));

    setIsTransferModalOpen(false);
    alert(`Sucesso! Material destinado à obra selecionada.`);
  };

  const filtered = inventory.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 pb-12 w-full">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 flex flex-col justify-center">
          <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-none uppercase">Estoque Consolidado</h2>
          <p className="text-slate-500 font-medium mt-2">Gestão centralizada de insumos para as obras da SONHAR.</p>
        </div>
        <div className="bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl text-white border-b-8 border-emerald-600">
           <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 mb-2">Patrimônio Imobilizado</p>
           <h3 className="text-4xl font-black tracking-tighter">R$ {totalStockValue.toLocaleString()}</h3>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm">
        <div className="flex items-center space-x-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Buscar material..." 
              className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition font-bold text-slate-900"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {canEdit && (
            <button onClick={handleAddItem} className="bg-emerald-600 text-white p-3.5 rounded-xl shadow-lg hover:bg-emerald-700 transition">
              <Plus size={24} />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-6">
        {filtered.map((item) => {
          const isCritical = item.quantity <= item.minQuantity;
          const itemValue = Number(item.quantity || 0) * Number(item.unitPrice || 0);
          
          return (
            <div key={item.id} className={`bg-white p-8 rounded-[2.5rem] border shadow-sm relative overflow-hidden group hover:border-emerald-400 transition-all ${isCritical ? 'border-red-200 bg-red-50/10' : 'border-slate-200'}`}>
              {isCritical && <div className="absolute top-0 right-0 bg-red-600 text-white text-[9px] font-black px-4 py-1.5 rounded-bl-xl uppercase tracking-widest flex items-center"><AlertCircle size={10} className="mr-1" /> Reposição Urgente</div>}
              
              <div className="flex items-start justify-between mb-6">
                <div className={`p-4 rounded-2xl ${isCritical ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}><Package size={28} /></div>
                <div className="flex space-x-2">
                  {canEdit && (
                    <>
                      <button onClick={() => handleOpenTransfer(item)} className="bg-slate-900 text-white p-2.5 rounded-xl hover:bg-emerald-600 transition shadow-sm flex items-center space-x-2">
                        <ArrowRightLeft size={16} /><span className="text-[10px] font-black uppercase tracking-widest">Destinar</span>
                      </button>
                      <button onClick={() => { if(confirm('Remover item?')) setInventory(prev => prev.filter(i => i.id !== item.id)); }} className="text-slate-300 hover:text-red-500 p-2.5 transition"><Trash2 size={20} /></button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <input readOnly={!canEdit} className="text-xl font-black text-slate-900 bg-transparent border-none p-0 w-full focus:ring-0" value={item.name} onChange={e => updateItem(item.id, 'name', e.target.value)} />
                <div className="flex items-center space-x-2">
                   <input readOnly={!canEdit} className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2 py-0.5 rounded border-none w-fit" value={item.category} onChange={e => updateItem(item.id, 'category', e.target.value)} />
                   <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{item.unit}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mt-8 pt-6 border-t border-slate-50">
                <div>
                  <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest mb-1">Qtd Atual</p>
                  <input readOnly={!canEdit} type="number" className="text-xl font-black bg-transparent border-none p-0 w-full text-slate-900 focus:ring-0" value={item.quantity} onChange={e => updateItem(item.id, 'quantity', Number(e.target.value))} />
                </div>
                <div>
                  <p className="text-[8px] text-red-400 font-black uppercase tracking-widest mb-1">Mínimo</p>
                  <input readOnly={!canEdit} type="number" className="text-xl font-black bg-transparent border-none p-0 w-full text-red-600 focus:ring-0" value={item.minQuantity} onChange={e => updateItem(item.id, 'minQuantity', Number(e.target.value))} />
                </div>
                <div className="text-right">
                  <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest mb-1">Unitário</p>
                  <div className="flex items-center justify-end">
                    <span className="text-[10px] text-slate-400 mr-1">R$</span>
                    <input readOnly={!canEdit} type="number" className="bg-transparent border-none p-0 w-full text-right text-slate-900 focus:ring-0 font-black text-sm" value={item.unitPrice} onChange={e => updateItem(item.id, 'unitPrice', Number(e.target.value))} />
                  </div>
                </div>
              </div>

              <div className="mt-4 p-4 bg-slate-50 rounded-2xl flex justify-between items-center text-slate-900 font-black text-[10px]">
                 <span className="opacity-40 uppercase tracking-widest">Patrimônio:</span>
                 <span className="text-emerald-700">R$ {itemValue.toLocaleString()}</span>
              </div>
            </div>
          );
        })}
      </div>

      {isTransferModalOpen && selectedItem && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-6 bg-slate-900/95 backdrop-blur-md animate-in fade-in duration-300">
           <div className="bg-white w-full max-w-md rounded-[3.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95">
              <div className="p-10 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div className="flex items-center space-x-4">
                  <div className="bg-slate-900 text-white p-4 rounded-2xl"><ArrowRightLeft size={24} /></div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Destinar para Obra</h3>
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">{selectedItem.name}</p>
                  </div>
                </div>
                <button onClick={() => setIsTransferModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600"><X size={24} /></button>
              </div>
              <div className="p-10 space-y-8">
                <div>
                  <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Selecione a Obra ({projects.length} locais disponíveis)</label>
                  <select className="w-full bg-slate-50 border-none p-5 rounded-2xl font-black text-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none" value={transferData.projectId} onChange={e => setTransferData({...transferData, projectId: e.target.value})}>
                    <option value="">Escolher destino...</option>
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
                </div>
                <div className="grid grid-cols-2 gap-8">
                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Quantidade</label>
                    <input type="number" className="w-full bg-slate-50 border-none p-5 rounded-2xl font-black text-2xl text-slate-900" value={transferData.quantity} onChange={e => setTransferData({...transferData, quantity: Number(e.target.value)})} />
                  </div>
                  <div className="text-right flex flex-col justify-center">
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block">Custo p/ Obra</label>
                    <p className="text-2xl font-black text-emerald-600 leading-none">R$ {(transferData.quantity * selectedItem.unitPrice).toLocaleString()}</p>
                  </div>
                </div>
                <button onClick={handleConfirmTransfer} className="w-full bg-emerald-600 text-white py-6 rounded-2xl font-black uppercase text-xs tracking-widest shadow-2xl hover:bg-emerald-700 transition flex items-center justify-center space-x-3">
                  <Save size={18} />
                  <span>Sincronizar Lançamento</span>
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Inventory;
