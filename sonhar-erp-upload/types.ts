
export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE'
}

export type UserRole = 'admin' | 'commercial' | 'operational' | 'viewer';

export type CategoryType = 
  | 'Material' | 'Mão de Obra' | 'Impostos/Taxas' | 'Documentação' 
  | 'Acabamento' | 'Indireto/Adm' | 'Terreno' | 'Venda' | 'Comissão'
  | 'Pintor' | 'Aluguel' | 'Marceneiro' | 'Portão' | 'Portas' 
  | 'Esquadrias' | 'Eletricista' | 'Gesso';

export interface BankAccount {
  id: string;
  name: string;
  initialBalance: number;
  balance: number;
  type: 'Caixa' | 'Investimento' | 'Corrente';
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  date: string;
  type: TransactionType;
  category: CategoryType;
  projectId: string;
  bankAccountId: string;
  status?: 'paid' | 'pending' | 'scheduled';
}

export interface Installment {
  id: string;
  dueDate: string;
  value: number;
  status: 'pending' | 'received' | 'overdue';
  type: 'Entrada' | 'Mensal' | 'Intermediaria' | 'Financiamento' | 'Outros';
}

export interface CostEntry {
  id: string;
  item: string;
  amount: number;
  date: string;
  status: 'paid' | 'pending' | 'scheduled';
  category: CategoryType;
  bankAccountId?: string;
  receiptUrl?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minQuantity: number;
  lastRestock: string;
  unitPrice: number;
}

export interface Equipment {
  id: string;
  name: string;
  category: 'Ferramenta' | 'Máquina' | 'Andaime/Eshcoramento' | 'Outros';
  status: 'available' | 'in_use' | 'maintenance' | 'lost';
  currentProjectId: string | 'storage';
  quantity: number;
  lastMovement: string;
  code?: string;
}

export interface BureaucracyStage {
  id: string;
  name: string;
  items: BureaucracyItem[];
  status: 'pending' | 'in_progress' | 'completed';
}

export interface BureaucracyItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface Project {
  id: string;
  code: string;
  landCode?: string;
  name: string;
  address: string;
  status: 'planning' | 'active' | 'finishing' | 'completed';
  type: 'house' | 'lot';
  areaBuilt: number;
  landArea: number;
  budget: {
    land: number;
    construction: number;
    documentation: number;
    total: number;
  };
  spent: {
    direct: number;
    indirect: number;
  };
  salePrice: number;
  client?: string;
  startDate?: string;
  expectedEndDate?: string;
  costs: CostEntry[];
  incomes: CostEntry[];
  contractorTotalValue?: number;
  notes?: string;
  bureaucracy?: BureaucracyStage[];
}

export interface CommercialLead {
  id: string;
  name: string;
  status: 'lead' | 'analysis' | 'approved' | 'signed' | 'lost';
  source: string;
  targetProjectId: string;
  value: number;
  commissionValue?: number;
  workAddress?: string;
  notes?: string;
  date: string;
  installments?: Installment[];
}

export interface AppState {
  transactions: Transaction[];
  inventory: InventoryItem[];
  projects: Project[];
  leads: CommercialLead[];
  bankAccounts: BankAccount[];
  equipment: Equipment[];
  userRole?: UserRole;
}
