
import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { GoogleGenAI, Type } from "@google/genai";
import { Project, CategoryType, BankAccount, Transaction, TransactionType } from '../types';
import { 
  Upload, FileText, Check, X, Loader2, 
  Table, AlertCircle, Building2, 
  DollarSign, Calendar, Tag, ChevronRight,
  ArrowRight, Save, Filter
} from 'lucide-react';

interface StatementImportProps {
  projects: Project[];
  setProjects: (action: any) => void;
  setTransactions: (action: any) => void;
  bankAccounts: BankAccount[];
}

interface StatementEntry {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: CategoryType;
  projectId: string;
  bankAccountId: string;
  status: 'paid' | 'pending' | 'scheduled';
  suggested?: boolean;
}

const StatementImport: React.FC<StatementImportProps> = ({ projects, setProjects, setTransactions, bankAccounts }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [entries, setEntries] = useState<StatementEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>(bankAccounts[0]?.id || '');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setIsProcessing(true);
    setError(null);
    setEntries([]);

    try {
      const extension = selectedFile.name.split('.').pop()?.toLowerCase();
      let rawData: any[] = [];

      if (extension === 'csv') {
        rawData = await parseCSV(selectedFile);
      } else if (extension === 'xlsx' || extension === 'xls') {
        rawData = await parseExcel(selectedFile);
      } else if (extension === 'pdf') {
        // For PDF, we'll send it to Gemini to extract the table
        rawData = await parsePDFWithGemini(selectedFile);
      } else {
        throw new Error("Formato de arquivo não suportado. Use CSV, Excel ou PDF.");
      }

      if (rawData.length > 0 && extension !== 'pdf') {
        // Analyze with Gemini to suggest categories and projects
        await analyzeEntriesWithGemini(rawData);
      } else if (extension === 'pdf') {
        // Gemini already returned structured data
        setEntries(rawData);
      }

    } catch (err: any) {
      console.error("Erro ao processar arquivo:", err);
      setError(err.message || "Erro ao processar o arquivo. Verifique o formato.");
    } finally {
      setIsProcessing(false);
    }
  };

  const parseCSV = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => resolve(results.data),
        error: (err) => reject(err)
      });
    });
  };

  const parseExcel = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet);
          resolve(json);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(file);
    });
  };

  const parsePDFWithGemini = async (file: File): Promise<StatementEntry[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    const base64Data = await fileToBase64(file);

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: "application/pdf",
                data: base64Data,
              },
            },
            {
              text: `Analise este extrato bancário em PDF e extraia todas as transações (entradas e saídas) em formato JSON.
              Para cada transação, identifique:
              - date: Data no formato YYYY-MM-DD.
              - description: Descrição da transação.
              - amount: Valor numérico (positivo para entradas, negativo para saídas).
              - type: 'INCOME' para entradas, 'EXPENSE' para saídas.
              - category: Sugira uma categoria entre: 'Material', 'Mão de Obra', 'Impostos/Taxas', 'Documentação', 'Acabamento', 'Indireto/Adm', 'Terreno', 'Venda', 'Pintor', 'Aluguel', 'Marceneiro', 'Portão', 'Portas', 'Esquadrias', 'Eletricista', 'Gesso'.
              - projectId: Sugira um ID de obra se a descrição mencionar algo relacionado a: ${projects.map(p => `${p.code} (${p.name})`).join(', ')}. Se não identificar, use 'global'.
              
              Responda APENAS o JSON como uma lista de objetos.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING },
              description: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              type: { type: Type.STRING },
              category: { type: Type.STRING },
              projectId: { type: Type.STRING },
            },
            required: ["date", "description", "amount", "type", "category", "projectId"],
          },
        },
      },
    });

    const result = JSON.parse(response.text || '[]');
    return result.map((item: any) => ({
      id: Math.random().toString(36).substr(2, 9),
      ...item,
      amount: Math.abs(item.amount),
      bankAccountId: selectedBankAccountId,
      status: 'paid',
      suggested: true
    }));
  };

  const analyzeEntriesWithGemini = async (rawData: any[]) => {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    
    // We take a sample or the whole list if it's small
    const entriesToAnalyze = rawData.slice(0, 50); 

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            {
              text: `Analise esta lista de transações bancárias e classifique-as para um ERP de Construtora.
              Dados: ${JSON.stringify(entriesToAnalyze)}
              
              Obras disponíveis (ID e Nome): ${projects.map(p => `${p.id}: ${p.name}`).join(', ')}
              Categorias permitidas: 'Material', 'Mão de Obra', 'Impostos/Taxas', 'Documentação', 'Acabamento', 'Indireto/Adm', 'Terreno', 'Venda', 'Pintor', 'Aluguel', 'Marceneiro', 'Portão', 'Portas', 'Esquadrias', 'Eletricista', 'Gesso'.
              
              Para cada item, retorne um objeto JSON com:
              - date: Data original (formatada YYYY-MM-DD).
              - description: Descrição original.
              - amount: Valor absoluto (número).
              - type: 'INCOME' (se for entrada/crédito) ou 'EXPENSE' (se for saída/débito).
              - category: A categoria mais provável.
              - projectId: O ID da obra mais provável ou 'global' se for administrativo.
              
              Responda APENAS o JSON como uma lista de objetos.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              date: { type: Type.STRING },
              description: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              type: { type: Type.STRING },
              category: { type: Type.STRING },
              projectId: { type: Type.STRING },
            },
            required: ["date", "description", "amount", "type", "category", "projectId"],
          },
        },
      },
    });

    const result = JSON.parse(response.text || '[]');
    setEntries(result.map((item: any) => ({
      id: Math.random().toString(36).substr(2, 9),
      ...item,
      bankAccountId: selectedBankAccountId,
      status: 'paid',
      suggested: true
    })));
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleSaveAll = () => {
    const incomes = entries.filter(e => e.type === TransactionType.INCOME);
    const expenses = entries.filter(e => e.type === TransactionType.EXPENSE);

    // 1. Save to Global Transactions
    setTransactions((prev: Transaction[]) => {
      const newTransactions = entries.map(e => ({
        id: e.id,
        description: e.description,
        amount: e.amount,
        date: e.date,
        type: e.type,
        category: e.category,
        projectId: e.projectId,
        bankAccountId: e.bankAccountId,
        status: 'paid' as const
      }));
      return [...newTransactions, ...prev];
    });

    // 2. Save to Project Costs/Incomes if linked
    setProjects((prev: Project[]) => {
      return prev.map(p => {
        const projectExpenses = expenses.filter(e => e.projectId === p.id);
        const projectIncomes = incomes.filter(e => e.projectId === p.id);

        if (projectExpenses.length === 0 && projectIncomes.length === 0) return p;

        return {
          ...p,
          costs: [
            ...(p.costs || []),
            ...projectExpenses.map(e => ({
              id: e.id,
              item: e.description,
              amount: e.amount,
              date: e.date,
              status: 'paid' as const,
              category: e.category,
              bankAccountId: e.bankAccountId
            }))
          ],
          incomes: [
            ...(p.incomes || []),
            ...projectIncomes.map(e => ({
              id: e.id,
              item: e.description,
              amount: e.amount,
              date: e.date,
              status: 'paid' as const,
              category: e.category,
              bankAccountId: e.bankAccountId
            }))
          ]
        };
      });
    });

    setSuccess(true);
    setEntries([]);
    setFile(null);
  };

  const updateEntry = (id: string, field: keyof StatementEntry, value: any) => {
    setEntries(prev => prev.map(e => e.id === id ? { ...e, [field]: value, suggested: false } : e));
  };

  const removeEntry = (id: string) => {
    setEntries(prev => prev.filter(e => e.id !== id));
  };

  return (
    <div className="space-y-6">
      {!file && !entries.length && (
        <div 
          onClick={() => fileInputRef.current?.click()}
          className="border-4 border-dashed border-slate-100 rounded-[2.5rem] p-20 flex flex-col items-center justify-center cursor-pointer hover:border-sky-200 hover:bg-sky-50/30 transition-all group bg-white"
        >
          <div className="bg-slate-50 p-8 rounded-full group-hover:bg-sky-100 transition-colors mb-6">
            <Table size={48} className="text-slate-400 group-hover:text-sky-600" />
          </div>
          <h3 className="text-xl font-black text-slate-900 mb-2">Importar Extrato Bancário</h3>
          <p className="text-slate-500 font-bold uppercase tracking-widest text-xs text-center max-w-md leading-relaxed">
            Selecione um arquivo PDF, Excel ou CSV. Nossa IA vai identificar cada lançamento e sugerir a obra correta.
          </p>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            className="hidden" 
            accept=".pdf,.xlsx,.xls,.csv"
          />
        </div>
      )}

      {isProcessing && (
        <div className="bg-white p-20 rounded-[2.5rem] border border-slate-200 flex flex-col items-center justify-center text-center space-y-6">
          <div className="relative">
            <Loader2 size={64} className="text-sky-600 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Table size={24} className="text-sky-400" />
            </div>
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-900">Processando Extrato com IA</h3>
            <p className="text-slate-500 font-medium mt-2">Estamos lendo as linhas e classificando as obras automaticamente...</p>
          </div>
        </div>
      )}

      {entries.length > 0 && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-sky-500 p-2 rounded-xl text-white">
                  <Filter size={18} />
                </div>
                <h3 className="font-black text-slate-900 uppercase tracking-tight">Revisão de Lançamentos ({entries.length})</h3>
              </div>
              
              <div className="flex items-center space-x-4">
                <select 
                  className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-sky-500"
                  value={selectedBankAccountId}
                  onChange={(e) => setSelectedBankAccountId(e.target.value)}
                >
                  {bankAccounts.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <button 
                  onClick={handleSaveAll}
                  className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-emerald-700 transition shadow-lg shadow-emerald-100 flex items-center space-x-2"
                >
                  <Save size={14} />
                  <span>Confirmar Tudo</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Data</th>
                    <th className="p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest w-1/3">Descrição</th>
                    <th className="p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Valor</th>
                    <th className="p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Categoria</th>
                    <th className="p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Obra / Destino</th>
                    <th className="p-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map(entry => (
                    <tr key={entry.id} className={`hover:bg-slate-50/50 transition-colors ${entry.suggested ? 'bg-sky-50/20' : ''}`}>
                      <td className="p-4">
                        <input 
                          type="date" 
                          className="bg-transparent border-none p-0 text-xs font-bold text-slate-900 outline-none"
                          value={entry.date}
                          onChange={(e) => updateEntry(entry.id, 'date', e.target.value)}
                        />
                      </td>
                      <td className="p-4">
                        <textarea 
                          className="bg-transparent border-none p-0 text-xs font-bold text-slate-900 outline-none w-full resize-none min-h-[40px]"
                          value={entry.description}
                          onChange={(e) => updateEntry(entry.id, 'description', e.target.value)}
                          rows={2}
                        />
                      </td>
                      <td className="p-4">
                        <div className="flex items-center space-x-1">
                          <span className={entry.type === TransactionType.INCOME ? 'text-emerald-600' : 'text-red-600'}>
                            {entry.type === TransactionType.INCOME ? '+' : '-'}
                          </span>
                          <input 
                            type="number" 
                            className={`bg-transparent border-none p-0 text-xs font-black outline-none w-24 ${entry.type === TransactionType.INCOME ? 'text-emerald-600' : 'text-red-600'}`}
                            value={entry.amount}
                            onChange={(e) => updateEntry(entry.id, 'amount', Number(e.target.value))}
                          />
                        </div>
                      </td>
                      <td className="p-4">
                        <select 
                          className="bg-transparent border-none p-0 text-xs font-bold text-slate-700 outline-none appearance-none"
                          value={entry.category}
                          onChange={(e) => updateEntry(entry.id, 'category', e.target.value)}
                        >
                          <option value="Material">Material</option>
                          <option value="Mão de Obra">Mão de Obra</option>
                          <option value="Acabamento">Acabamento</option>
                          <option value="Documentação">Documentação</option>
                          <option value="Impostos/Taxas">Impostos/Taxas</option>
                          <option value="Indireto/Adm">Indireto/Adm</option>
                          <option value="Terreno">Terreno</option>
                          <option value="Venda">Venda</option>
                          <option value="Pintor">Pintor</option>
                          <option value="Aluguel">Aluguel</option>
                          <option value="Marceneiro">Marceneiro</option>
                          <option value="Portão">Portão</option>
                          <option value="Portas">Portas</option>
                          <option value="Esquadrias">Esquadrias</option>
                          <option value="Eletricista">Eletricista</option>
                          <option value="Gesso">Gesso</option>
                        </select>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center space-x-2">
                          <select 
                            className={`bg-transparent border-none p-0 text-xs font-black outline-none appearance-none ${entry.projectId === 'global' ? 'text-slate-400' : 'text-sky-600'}`}
                            value={entry.projectId}
                            onChange={(e) => updateEntry(entry.id, 'projectId', e.target.value)}
                          >
                            <option value="global">Administrativo</option>
                            {projects.map(p => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                          {entry.suggested && (
                            <span className="text-[8px] font-black bg-sky-100 text-sky-600 px-1.5 py-0.5 rounded-full uppercase tracking-tighter">Sugerido</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <button 
                          onClick={() => removeEntry(entry.id)}
                          className="text-slate-300 hover:text-red-500 transition-colors"
                        >
                          <X size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          <div className="flex justify-end">
            <button 
              onClick={() => { setEntries([]); setFile(null); }}
              className="text-slate-400 font-black uppercase text-[10px] tracking-widest hover:text-slate-600 px-6"
            >
              Cancelar Importação
            </button>
          </div>
        </div>
      )}

      {success && (
        <div className="bg-emerald-600 p-8 rounded-[2.5rem] text-white flex items-center justify-between shadow-2xl shadow-emerald-100 animate-in slide-in-from-top-4 duration-500">
          <div className="flex items-center space-x-4">
            <div className="bg-white/20 p-3 rounded-2xl">
              <Check size={24} />
            </div>
            <div>
              <h4 className="text-lg font-black">Importação Concluída!</h4>
              <p className="text-emerald-100 text-xs font-bold uppercase tracking-widest">Todos os lançamentos foram processados e vinculados às obras.</p>
            </div>
          </div>
          <button 
            onClick={() => setSuccess(false)}
            className="bg-white text-emerald-600 px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-50 transition-colors"
          >
            Nova Importação
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 p-6 rounded-3xl border border-red-100 flex items-start space-x-3 text-red-600">
          <AlertCircle size={20} className="shrink-0" />
          <p className="text-xs font-bold">{error}</p>
        </div>
      )}
    </div>
  );
};

export default StatementImport;
