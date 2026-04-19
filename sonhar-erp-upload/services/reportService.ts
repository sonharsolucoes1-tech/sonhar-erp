
import { supabase } from "../supabase";
import { Transaction, TransactionType, CommercialLead, Project, BankAccount, InventoryItem, Equipment } from "../types";

export const generateDailyReport = async () => {
  const today = new Date().toISOString().split('T')[0];
  const next7Days = new Date();
  next7Days.setDate(next7Days.getDate() + 7);
  const next7DaysStr = next7Days.toISOString().split('T')[0];
  
  try {
    // Fetch data from Supabase
    const [transactionsRes, leadsRes, projectsRes, accountsRes, inventoryRes, equipmentRes] = await Promise.all([
      supabase.from('transactions').select('data'),
      supabase.from('leads').select('data'),
      supabase.from('projects').select('data'),
      supabase.from('bank_accounts').select('data'),
      supabase.from('inventory').select('data'),
      supabase.from('equipment').select('data')
    ]);

    const transactions: Transaction[] = (transactionsRes.data || []).map(d => d.data);
    const leads: CommercialLead[] = (leadsRes.data || []).map(d => d.data);
    const projects: Project[] = (projectsRes.data || []).map(d => d.data);
    const accounts: BankAccount[] = (accountsRes.data || []).map(d => d.data);
    const inventory: InventoryItem[] = (inventoryRes.data || []).map(d => d.data);
    const equipment: Equipment[] = (equipmentRes.data || []).map(d => d.data);

    // Financial Stats
    const todayTransactions = transactions.filter(t => t.date === today && t.status === 'paid');
    const incomeToday = todayTransactions
      .filter(t => t.type === TransactionType.INCOME)
      .reduce((acc, t) => acc + t.amount, 0);
    const expenseToday = todayTransactions
      .filter(t => t.type === TransactionType.EXPENSE)
      .reduce((acc, t) => acc + t.amount, 0);

    const pendingPayable = transactions.filter(t => 
      t.type === TransactionType.EXPENSE && 
      t.status === 'pending' && 
      t.date <= today
    );

    // Cash Flow Forecast (Next 7 Days)
    const futurePayable = transactions.filter(t => 
      t.type === TransactionType.EXPENSE && 
      t.status === 'pending' && 
      t.date > today && t.date <= next7DaysStr
    ).reduce((acc, t) => acc + t.amount, 0);

    const futureReceivable = transactions.filter(t => 
      t.type === TransactionType.INCOME && 
      t.status === 'pending' && 
      t.date > today && t.date <= next7DaysStr
    ).reduce((acc, t) => acc + t.amount, 0);

    // Commercial Stats
    const newLeadsToday = leads.filter(l => l.date === today);
    const signedLeadsToday = leads.filter(l => l.status === 'signed' && l.date === today);
    const totalInNegotiation = leads
      .filter(l => ['lead', 'analysis', 'approved'].includes(l.status))
      .reduce((acc, l) => acc + (l.value || 0), 0);

    // Inventory Alerts
    const lowStock = inventory.filter(i => i.quantity <= i.minQuantity);

    // Equipment Alerts
    const maintenanceEquipment = equipment.filter(e => e.status === 'maintenance');

    // Format Message
    let message = `📊 <b>RELATÓRIO DIÁRIO - SONHAR ERP</b>\n`;
    message += `📅 Data: ${today.split('-').reverse().join('/')}\n\n`;

    message += `💰 <b>FINANCEIRO (HOJE)</b>\n`;
    message += `🟢 Entradas: R$ ${incomeToday.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
    message += `🔴 Saídas: R$ ${expenseToday.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
    message += `⚖️ Saldo do Dia: R$ ${(incomeToday - expenseToday).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
    
    if (pendingPayable.length > 0) {
      const totalPending = pendingPayable.reduce((acc, t) => acc + t.amount, 0);
      message += `⚠️ <b>A Pagar (Vencidos/Hoje):</b> R$ ${totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (${pendingPayable.length} itens)\n`;
    }

    message += `\n🏦 <b>SALDOS BANCÁRIOS</b>\n`;
    accounts.forEach(acc => {
      message += `• ${acc.name}: R$ ${acc.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
    });
    const totalLiquidity = accounts.reduce((acc, a) => acc + a.balance, 0);
    message += `💵 <b>Liquidez Total:</b> R$ ${totalLiquidity.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;

    message += `\n📅 <b>PREVISÃO (PRÓX. 7 DIAS)</b>\n`;
    message += `📈 A Receber: R$ ${futureReceivable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
    message += `📉 A Pagar: R$ ${futurePayable.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;

    message += `\n🤝 <b>COMERCIAL</b>\n`;
    message += `🆕 Novos Leads: ${newLeadsToday.length}\n`;
    message += `✍️ Contratos Assinados: ${signedLeadsToday.length}\n`;
    message += `📈 Pipeline: R$ ${totalInNegotiation.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;

    if (lowStock.length > 0) {
      message += `\n📦 <b>ALERTA DE ESTOQUE (${lowStock.length})</b>\n`;
      lowStock.slice(0, 3).forEach(i => {
        message += `• ${i.name}: ${i.quantity} ${i.unit} (Mín: ${i.minQuantity})\n`;
      });
      if (lowStock.length > 3) message += `• ... e mais ${lowStock.length - 3} itens.\n`;
    }

    if (maintenanceEquipment.length > 0) {
      message += `\n🛠️ <b>EQUIPAMENTOS EM MANUTENÇÃO</b>\n`;
      message += `• Total: ${maintenanceEquipment.length} itens indisponíveis.\n`;
    }

    message += `\n🏗️ <b>OBRAS ATIVAS</b>\n`;
    const activeProjects = projects.filter(p => p.status === 'active');
    message += `👷 Total: ${activeProjects.length} obras em andamento\n`;

    message += `\n<i>Relatório gerado automaticamente pelo sistema às 06:00.</i>`;

    return message;
  } catch (error) {
    console.error("Error generating daily report:", error);
    throw error;
  }
};
