import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { interService } from "./services/interService";
import { supabase } from "./supabase";
import { generateDailyReport } from "./services/reportService";
import cron from "node-cron";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // API Route for Telegram Notifications (Simple)
  app.post("/api/telegram/send", async (req, res) => {
    const { message } = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return res.status(500).json({ error: "Configurações do Telegram ausentes" });
    }

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "HTML"
        }),
      });
      const data = await response.json();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API Route for Interactive Telegram Messages (with buttons)
  app.post("/api/telegram/send-interactive", async (req, res) => {
    const { message, buttons } = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return res.status(500).json({ error: "Configurações do Telegram ausentes" });
    }

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: buttons
          }
        }),
      });
      const data = await response.json();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Telegram Webhook Handler
  app.post("/api/telegram/webhook", async (req, res) => {
    console.log("Telegram Webhook Received:", JSON.stringify(req.body, null, 2));
    const { message, callback_query } = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;

    if (!token) return res.sendStatus(200);

    // Handle button clicks (already implemented)
    if (callback_query) {
      const { data, message: msg } = callback_query;
      const [action, transactionId, projectId] = data.split(':');

      await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callback_query_id: callback_query.id, text: "Processando..." }),
      });

      if (action === 'classify') {
        try {
          const { data: txData, error: fetchError } = await supabase
            .from('transactions')
            .select('data')
            .eq('id', transactionId)
            .single();

          if (fetchError || !txData) throw new Error("Transação não encontrada");

          const transaction = txData.data;
          transaction.projectId = projectId;
          transaction.status = 'paid';

          await supabase.from('transactions').upsert({ id: transactionId, data: transaction, updated_at: new Date() });

          if (projectId !== 'global') {
            const { data: projectData } = await supabase.from('projects').select('data').eq('id', projectId).single();
            if (projectData) {
              const project = projectData.data;
              const newCost = {
                id: transactionId,
                item: transaction.description,
                amount: transaction.amount,
                date: transaction.date,
                status: 'paid',
                category: transaction.category,
                bankAccountId: transaction.bankAccountId
              };
              project.costs = [...(project.costs || []), newCost];
              await supabase.from('projects').upsert({ id: projectId, data: project, updated_at: new Date() });
            }
          }

          await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: msg.chat.id,
              message_id: msg.message_id,
              text: `${msg.text}\n\n✅ <b>Lançado com sucesso!</b>\nDestino: ${projectId === 'global' ? 'Custo Indireto' : 'Obra'}`,
              parse_mode: "HTML"
            }),
          });
        } catch (err: any) {
          console.error("Erro no webhook:", err);
        }
      }
      return res.sendStatus(200);
    }

    // Handle incoming text messages
    if (message && message.text) {
      const chatId = message.chat.id;
      const text = message.text.toLowerCase();
      
      console.log(`Telegram Bot recebeu: "${text}" do Chat ID: ${chatId}`);

      // Auto-update Chat ID detection (temporary log for user)
      if (text === "/id") {
        await sendTelegramMessageDirect(token, chatId, `Seu Chat ID é: <code>${chatId}</code>\n\nCertifique-se de que este ID está configurado no AI Studio como TELEGRAM_CHAT_ID.`);
        return res.sendStatus(200);
      }

      try {
        if (text.startsWith("/start")) {
          await sendTelegramMessageDirect(token, chatId, "🚀 <b>Bem-vindo ao Assistente Sonhar ERP!</b>\n\nEu respondo mesmo quando o sistema está fechado. Experimente perguntar por:\n\n• 💰 <i>Saldo</i>\n• 👷 <i>Obras</i>\n• 📦 <i>Estoque</i>\n• 📋 <i>Contas a pagar</i>");
        } else if (text.includes("saldo") || text.includes("banco") || text.includes("financeiro")) {
          const { data: accountsData } = await supabase.from('bank_accounts').select('data');
          const accounts = (accountsData || []).map(d => d.data);
          let response = "🏦 <b>SALDOS ATUAIS:</b>\n\n";
          let total = 0;
          accounts.forEach((acc: any) => {
            response += `• ${acc.name}: R$ ${acc.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n`;
            total += acc.balance;
          });
          response += `\n💵 <b>Total em Caixa:</b> R$ ${total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
          await sendTelegramMessageDirect(token, chatId, response);
        } else if (text.includes("obra") || text.includes("projeto") || text.includes("construção")) {
          const { data: projectsData } = await supabase.from('projects').select('data');
          const projects = (projectsData || []).map(d => d.data).filter(p => p.status === 'active');
          let response = `👷 <b>OBRAS ATIVAS (${projects.length}):</b>\n\n`;
          projects.forEach((p: any) => {
            const spent = (p.costs || []).reduce((acc: number, c: any) => acc + Number(c.amount), 0);
            response += `• ${p.name}: R$ ${spent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} investidos\n`;
          });
          await sendTelegramMessageDirect(token, chatId, response);
        } else if (text.includes("estoque") || text.includes("material") || text.includes("comprar")) {
          const { data: invData } = await supabase.from('inventory').select('data');
          const inventory = (invData || []).map(d => d.data);
          const lowStock = inventory.filter((i: any) => i.quantity <= i.minQuantity);
          let response = lowStock.length > 0 ? `📦 <b>ALERTA DE ESTOQUE (${lowStock.length} itens baixos):</b>\n\n` : "✅ <b>Estoque OK!</b> Todos os itens acima do mínimo.\n\n";
          lowStock.slice(0, 10).forEach((i: any) => {
            response += `• ${i.name}: ${i.quantity} ${i.unit} (Mín: ${i.minQuantity})\n`;
          });
          await sendTelegramMessageDirect(token, chatId, response);
        } else if (text.includes("pagar") || text.includes("vence") || text.includes("saída")) {
          const { data: txData } = await supabase.from('transactions').select('data');
          const today = new Date().toISOString().split('T')[0];
          const pending = (txData || []).map(d => d.data).filter((t: any) => t.type === 'EXPENSE' && t.status === 'pending' && t.date <= today);
          let response = `🔴 <b>PENDÊNCIAS FINANCEIRAS (${pending.length}):</b>\n\n`;
          const total = pending.reduce((acc: number, t: any) => acc + t.amount, 0);
          pending.slice(0, 5).forEach((t: any) => {
            response += `• ${t.description}: R$ ${t.amount.toLocaleString('pt-BR')}\n`;
          });
          if (pending.length > 5) response += `• ... e mais ${pending.length - 5} itens.\n`;
          response += `\n⚠️ <b>Total Vencido/Hoje:</b> R$ ${total.toLocaleString('pt-BR')}`;
          await sendTelegramMessageDirect(token, chatId, response);
        } else {
          await sendTelegramMessageDirect(token, chatId, "🤔 Desculpe, não entendi. Tente perguntar sobre: <b>saldo</b>, <b>obras</b>, <b>estoque</b> ou <b>contas a pagar</b>.");
        }
      } catch (err) {
        console.error("Erro ao processar mensagem do bot:", err);
      }
    }

    res.sendStatus(200);
  });

  // Helper function for Telegram (Internal)
  async function sendTelegramMessageDirect(token: string, chatId: number | string, text: string) {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
  }

  // Banco Inter Webhook Handler
  app.post("/api/inter/webhook", async (req, res) => {
    const payload = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    console.log("Banco Inter Webhook Payload:", JSON.stringify(payload, null, 2));

    // Inter Webhook can be for PIX, Billing, etc.
    // Simplified logic for PIX payments received/sent
    if (payload.data && payload.data.length > 0) {
      for (const trans of payload.data) {
        const txId = trans.id || Math.random().toString(36).substr(2, 9);
        
        // Create a pending transaction object
        const newTransaction = {
          id: txId,
          description: trans.favorecido || trans.pagador || "Transação Banco Inter",
          amount: Math.abs(trans.valor),
          date: new Date().toISOString().split('T')[0],
          type: trans.valor < 0 ? 'EXPENSE' : 'INCOME',
          category: 'Indireto/Adm',
          projectId: 'global',
          bankAccountId: 'inter-api',
          status: 'pending'
        };

        // 1. Save to Supabase as pending
        await supabase
          .from('transactions')
          .upsert({ id: txId, data: newTransaction, updated_at: new Date() });

        // 2. Fetch real projects for buttons
        const { data: projectsData } = await supabase.from('projects').select('id, data');
        const projects = (projectsData || []).map(p => ({ id: p.id, name: p.data.name }));

        // 3. Build buttons
        const inline_keyboard = [];
        
        // Add projects in pairs
        for (let i = 0; i < projects.length; i += 2) {
          const row = [];
          row.push({ text: projects[i].name, callback_data: `classify:${txId}:${projects[i].id}` });
          if (projects[i + 1]) {
            row.push({ text: projects[i + 1].name, callback_data: `classify:${txId}:${projects[i + 1].id}` });
          }
          inline_keyboard.push(row);
        }

        // Add Global option
        inline_keyboard.push([{ text: "🏢 Custo Indireto / Global", callback_data: `classify:${txId}:global` }]);

        const message = `🔔 <b>Nova Transação Detectada!</b>\n\n` +
                        `💰 Valor: R$ ${newTransaction.amount}\n` +
                        `👤 Detalhe: ${newTransaction.description}\n` +
                        `📅 Data: ${newTransaction.date}\n\n` +
                        `Onde devo lançar este valor no ERP?`;

        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            parse_mode: "HTML",
            reply_markup: { inline_keyboard }
          }),
        });
      }
    }

    res.sendStatus(200);
  });

  // API Route to setup Telegram Webhook
  app.post("/api/telegram/setup-webhook", async (req, res) => {
    const { webhookUrl } = req.body;
    const token = process.env.TELEGRAM_BOT_TOKEN;
    
    if (!token) {
      return res.status(500).json({ success: false, error: "Token do Telegram não configurado no servidor." });
    }

    try {
      console.log(`Setting Telegram Webhook to: ${webhookUrl}`);
      const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook?url=${webhookUrl}`);
      const data = await response.json();
      console.log("Telegram setWebhook response:", data);
      if (data.ok) {
        res.json({ success: true, message: `Webhook configurado com sucesso! URL: ${webhookUrl}` });
      } else {
        res.status(400).json({ success: false, error: data.description });
      }
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // API Route to check Inter Status
  app.get("/api/inter/status", async (req, res) => {
    const clientId = process.env.INTER_CLIENT_ID;
    const certCrt = process.env.INTER_CERT_CRT;
    
    if (!clientId || !certCrt) {
      return res.json({ configured: false });
    }
    res.json({ configured: true, clientId: clientId.substring(0, 8) + "..." });
  });

  app.get("/api/telegram/webhook-info", async (req, res) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) return res.status(400).json({ error: "Token não configurado" });

    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`);
      const data = await response.json();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/telegram/status", async (req, res) => {
    res.json({ 
      tokenSet: !!process.env.TELEGRAM_BOT_TOKEN, 
      chatIdSet: !!process.env.TELEGRAM_CHAT_ID 
    });
  });

  // API Route to generate and send daily report
  app.post("/api/reports/daily", async (req, res) => {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return res.status(500).json({ success: false, error: "Configurações do Telegram ausentes" });
    }

    try {
      const message = await generateDailyReport();
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "HTML"
        }),
      });
      const data = await response.json();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Schedule Daily Report at 06:00 AM (America/Sao_Paulo)
  cron.schedule('0 6 * * *', async () => {
    console.log("Running scheduled daily report at 06:00 AM...");
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (token && chatId) {
      try {
        const message = await generateDailyReport();
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            parse_mode: "HTML"
          }),
        });
        console.log("Scheduled daily report sent successfully.");
      } catch (error) {
        console.error("Error sending scheduled daily report:", error);
      }
    }
  }, {
    timezone: "America/Sao_Paulo"
  });

  // API Route to setup Inter Webhook
  app.post("/api/inter/setup-webhook", async (req, res) => {
    const { webhookUrl, pixKey } = req.body;
    if (!pixKey) {
      return res.status(400).json({ success: false, error: "Chave PIX é obrigatória para o Banco Inter." });
    }
    try {
      await interService.registerWebhook(webhookUrl, pixKey);
      res.json({ success: true, message: "Webhook registrado com sucesso no Banco Inter!" });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message || "Erro ao configurar webhook." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
