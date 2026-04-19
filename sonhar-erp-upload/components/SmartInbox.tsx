
import React, { useState, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { Project, CategoryType, BankAccount, CostEntry, Transaction } from '../types';
import { 
  Upload, FileText, Check, X, Loader2, 
  Image as ImageIcon, AlertCircle, Building2, 
  DollarSign, Calendar, Tag, Search, Table
} from 'lucide-react';
import StatementImport from './StatementImport';

interface SmartInboxProps {
  projects: Project[];
  setProjects: (action: any) => void;
  setTransactions: (action: any) => void;
  bankAccounts: BankAccount[];
}

interface ExtractedData {
  date: string;
  amount: number;
  description: string;
  category: CategoryType;
}

const SmartInbox: React.FC<SmartInboxProps> = ({ projects, setProjects, setTransactions, bankAccounts }) => {
  const [activeTab, setActiveTab] = useState<'receipt' | 'statement'>('receipt');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedData | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(bankAccounts[0]?.id || '');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(selectedFile);
      setExtractedData(null);
      setError(null);
      setSuccess(false);
    }
  };

  const handleManualEntry = () => {
    setPreview('manual');
    setExtractedData({
      date: new Date().toISOString().split('T')[0],
      amount: 0,
      description: '',
      category: 'Material',
    });
    setError(null);
    setSuccess(false);
  };

  const processReceipt = async () => {
    if (!preview) return;

    setIsProcessing(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      
      // Remove data URL prefix
      const base64Data = preview.split(',')[1];

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: file?.type || "image/jpeg",
                  data: base64Data,
                },
              },
              {
                text: `Analise este comprovante de pagamento e extraia as seguintes informações em formato JSON:
                - date: Data do pagamento no formato YYYY-MM-DD.
                - amount: Valor total pago como número.
                - description: Descrição curta do que foi pago (ex: "Compra de Cimento", "Pagamento Pedreiro").
                - category: Uma das seguintes categorias: 'Material', 'Mão de Obra', 'Impostos/Taxas', 'Documentação', 'Acabamento', 'Indireto/Adm', 'Terreno', 'Pintor', 'Aluguel', 'Marceneiro', 'Portão', 'Portas', 'Esquadrias', 'Eletricista', 'Gesso'.
                
                Responda APENAS o JSON puro.`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              description: { type: Type.STRING },
              category: { type: Type.STRING },
            },
            required: ["date", "amount", "description", "category"],
          },
        },
      });

      const result = JSON.parse(response.text || '{}');
      setExtractedData({
        date: result.date || new Date().toISOString().split('T')[0],
        amount: result.amount || 0,
        description: result.description || 'Pagamento via Comprovante',
        category: (result.category as CategoryType) || 'Material',
      });
    } catch (err) {
      console.error("Erro ao processar comprovante:", err);
      setError("Não foi possível ler o comprovante. Tente novamente ou preencha manualmente.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = () => {
    if (!extractedData || !selectedProjectId) return;

    const newEntry: CostEntry = {
      id: Math.random().toString(36).substr(2, 9),
      item: extractedData.description,
      amount: extractedData.amount,
      date: extractedData.date,
      status: 'paid',
      category: extractedData.category,
      bankAccountId: selectedBankAccountId,
      receiptUrl: preview === 'manual' ? undefined : preview
    };

    setProjects((prev: Project[]) => {
      return prev.map(p => {
        if (p.id === selectedProjectId) {
          return {
            ...p,
            costs: [...(p.costs || []), newEntry]
          };
        }
        return p;
      });
    });

    setSuccess(true);
    setExtractedData(null);
    setFile(null);
    setPreview(null);
    setSelectedProjectId('');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            <div className="bg-emerald-600 p-3 rounded-2xl text-white shadow-lg shadow-emerald-100">
              <ImageIcon size={24} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">Inbox Inteligente</h2>
              <p className="text-slate-500 font-medium">Organize suas finanças com o poder da IA.</p>
            </div>
          </div>

          <div className="bg-slate-100 p-1.5 rounded-2xl flex items-center space-x-1">
            <button 
              onClick={() => setActiveTab('receipt')}
              className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center space-x-2 ${
                activeTab === 'receipt' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <ImageIcon size={14} />
              <span>Comprovante Único</span>
            </button>
            <button 
              onClick={() => setActiveTab('statement')}
              className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center space-x-2 ${
                activeTab === 'statement' ? 'bg-white text-sky-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              <Table size={14} />
              <span>Importar Extrato</span>
            </button>
          </div>
        </div>

        {activeTab === 'receipt' ? (
          <>
            {!preview ? (
              <div className="space-y-4">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="border-4 border-dashed border-slate-100 rounded-[2rem] p-16 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-200 hover:bg-emerald-50/30 transition-all group"
                >
                  <div className="bg-slate-50 p-6 rounded-full group-hover:bg-emerald-100 transition-colors mb-4">
                    <Upload size={40} className="text-slate-400 group-hover:text-emerald-600" />
                  </div>
                  <p className="text-slate-500 font-bold uppercase tracking-widest text-xs text-center">Clique para selecionar ou arraste o comprovante</p>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    className="hidden" 
                    accept="image/*,application/pdf"
                  />
                </div>
                
                <button 
                  onClick={handleManualEntry}
                  className="w-full py-6 border-2 border-slate-100 rounded-[2rem] text-slate-400 font-black uppercase text-[10px] tracking-[0.2em] hover:bg-slate-50 hover:text-slate-600 transition-all flex items-center justify-center space-x-3"
                >
                  <FileText size={18} />
                  <span>Lançamento Manual (Sem Comprovante / Dinheiro)</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="relative rounded-[2rem] overflow-hidden border border-slate-200 bg-slate-50 aspect-[3/4] flex items-center justify-center">
                  {preview === 'manual' ? (
                    <div className="flex flex-col items-center text-slate-300">
                      <AlertCircle size={64} strokeWidth={1} />
                      <p className="mt-4 font-black uppercase text-[10px] tracking-widest">Sem Comprovante Anexado</p>
                    </div>
                  ) : (
                    <img src={preview} alt="Comprovante" className="max-w-full max-h-full object-contain" />
                  )}
                  <button 
                    onClick={() => { setFile(null); setPreview(null); setExtractedData(null); }}
                    className="absolute top-4 right-4 bg-white/90 backdrop-blur p-2 rounded-full text-red-500 shadow-lg hover:bg-red-50 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="space-y-6">
                  {!extractedData && !isProcessing && (
                    <div className="h-full flex flex-col items-center justify-center space-y-4 text-center p-8">
                      <div className="bg-emerald-50 p-6 rounded-full text-emerald-600">
                        <FileText size={48} />
                      </div>
                      <h3 className="text-lg font-black text-slate-900">Pronto para processar</h3>
                      <p className="text-slate-500 text-sm">Nossa IA vai ler os valores, data e categoria do seu comprovante.</p>
                      <button 
                        onClick={processReceipt}
                        className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl shadow-emerald-100 hover:bg-emerald-700 transition"
                      >
                        Começar Leitura IA
                      </button>
                    </div>
                  )}

                  {isProcessing && (
                    <div className="h-full flex flex-col items-center justify-center space-y-4 text-center p-8">
                      <Loader2 size={48} className="text-emerald-600 animate-spin" />
                      <h3 className="text-lg font-black text-slate-900">Lendo Comprovante...</h3>
                      <p className="text-slate-500 text-sm">Estamos identificando os dados bancários e valores.</p>
                    </div>
                  )}

                  {extractedData && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                      <div className={`${preview === 'manual' ? 'bg-slate-50 border-slate-200' : 'bg-emerald-50 border-emerald-100'} p-6 rounded-3xl border`}>
                        <div className={`flex items-center space-x-2 ${preview === 'manual' ? 'text-slate-500' : 'text-emerald-600'} mb-4`}>
                          {preview === 'manual' ? <AlertCircle size={18} /> : <Check size={18} />}
                          <span className="text-[10px] font-black uppercase tracking-widest">
                            {preview === 'manual' ? 'Lançamento Manual' : 'Dados Extraídos com Sucesso'}
                          </span>
                        </div>
                        
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Data</label>
                              <div className="flex items-center space-x-2 bg-white p-3 rounded-xl border border-emerald-200">
                                <Calendar size={14} className="text-slate-400" />
                                <input 
                                  type="date" 
                                  className="bg-transparent border-none p-0 text-xs font-bold text-slate-900 outline-none w-full"
                                  value={extractedData.date}
                                  onChange={(e) => setExtractedData({...extractedData, date: e.target.value})}
                                />
                              </div>
                            </div>
                            <div>
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Valor</label>
                              <div className="flex items-center space-x-2 bg-white p-3 rounded-xl border border-emerald-200">
                                <DollarSign size={14} className="text-emerald-600" />
                                <input 
                                  type="number" 
                                  className="bg-transparent border-none p-0 text-xs font-black text-slate-900 outline-none w-full"
                                  value={extractedData.amount}
                                  onChange={(e) => setExtractedData({...extractedData, amount: Number(e.target.value)})}
                                />
                              </div>
                            </div>
                          </div>

                          <div>
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Descrição</label>
                            <div className="flex items-center space-x-2 bg-white p-3 rounded-xl border border-emerald-200">
                              <FileText size={14} className="text-slate-400" />
                              <input 
                                type="text" 
                                className="bg-transparent border-none p-0 text-xs font-bold text-slate-900 outline-none w-full"
                                value={extractedData.description}
                                onChange={(e) => setExtractedData({...extractedData, description: e.target.value})}
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Categoria</label>
                            <div className="flex items-center space-x-2 bg-white p-3 rounded-xl border border-emerald-200">
                              <Tag size={14} className="text-slate-400" />
                              <select 
                                className="bg-transparent border-none p-0 text-xs font-bold text-slate-900 outline-none w-full appearance-none"
                                value={extractedData.category}
                                onChange={(e) => setExtractedData({...extractedData, category: e.target.value as CategoryType})}
                              >
                                <option value="Material">Material</option>
                                <option value="Mão de Obra">Mão de Obra</option>
                                <option value="Acabamento">Acabamento</option>
                                <option value="Documentação">Documentação</option>
                                <option value="Impostos/Taxas">Impostos/Taxas</option>
                                <option value="Terreno">Terreno</option>
                                <option value="Pintor">Pintor</option>
                                <option value="Aluguel">Aluguel</option>
                                <option value="Marceneiro">Marceneiro</option>
                                <option value="Portão">Portão</option>
                                <option value="Portas">Portas</option>
                                <option value="Esquadrias">Esquadrias</option>
                                <option value="Eletricista">Eletricista</option>
                                <option value="Gesso">Gesso</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Vincular à Obra</label>
                          <div className="flex items-center space-x-2 bg-white p-4 rounded-2xl border border-slate-200 focus-within:ring-2 focus-within:ring-emerald-500 transition-all">
                            <Building2 size={18} className="text-slate-400" />
                            <select 
                              className="bg-transparent border-none p-0 text-sm font-bold text-slate-900 outline-none w-full appearance-none"
                              value={selectedProjectId}
                              onChange={(e) => setSelectedProjectId(e.target.value)}
                            >
                              <option value="">Selecione a obra...</option>
                              {projects.map(p => (
                                <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">Conta de Saída</label>
                          <div className="flex items-center space-x-2 bg-white p-4 rounded-2xl border border-slate-200">
                            <Search size={18} className="text-slate-400" />
                            <select 
                              className="bg-transparent border-none p-0 text-sm font-bold text-slate-900 outline-none w-full appearance-none"
                              value={selectedBankAccountId}
                              onChange={(e) => setSelectedBankAccountId(e.target.value)}
                            >
                              {bankAccounts.map(b => (
                                <option key={b.id} value={b.id}>{b.name}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <button 
                          onClick={handleSave}
                          disabled={!selectedProjectId}
                          className={`w-full py-5 rounded-3xl font-black uppercase text-xs tracking-widest shadow-2xl transition flex items-center justify-center space-x-3 ${
                            selectedProjectId 
                            ? 'bg-slate-900 text-white hover:bg-emerald-600 shadow-slate-200' 
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Check size={20} />
                          <span>Confirmar e Lançar na Obra</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {error && (
                    <div className="bg-red-50 p-6 rounded-3xl border border-red-100 flex items-start space-x-3 text-red-600">
                      <AlertCircle size={20} className="shrink-0" />
                      <p className="text-xs font-bold">{error}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <StatementImport 
            projects={projects} 
            setProjects={setProjects} 
            setTransactions={setTransactions}
            bankAccounts={bankAccounts} 
          />
        )}
      </div>

      {success && (
        <div className="bg-emerald-600 p-8 rounded-[2.5rem] text-white flex items-center justify-between shadow-2xl shadow-emerald-100 animate-in slide-in-from-top-4 duration-500">
          <div className="flex items-center space-x-4">
            <div className="bg-white/20 p-3 rounded-2xl">
              <Check size={24} />
            </div>
            <div>
              <h4 className="text-lg font-black">Lançamento Realizado!</h4>
              <p className="text-emerald-100 text-xs font-bold uppercase tracking-widest">O gasto foi adicionado ao financeiro da obra com sucesso.</p>
            </div>
          </div>
          <button 
            onClick={() => setSuccess(false)}
            className="bg-white text-emerald-600 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-50 transition-colors"
          >
            Novo Upload
          </button>
        </div>
      )}
    </div>
  );
};

export default SmartInbox;
