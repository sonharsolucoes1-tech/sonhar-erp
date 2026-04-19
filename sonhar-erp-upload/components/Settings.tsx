import React, { useState, useEffect } from 'react';
import { sendTelegramNotification } from '../services/telegramService';
import { 
  Bell, Send, CheckCircle2, AlertCircle, 
  Settings as SettingsIcon, Shield, Info,
  ExternalLink, Building2, RefreshCw
} from 'lucide-react';

const Settings: React.FC = () => {
  const [testMessage, setTestMessage] = useState('🔔 Teste de Notificação do ERP Sonhar!');
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'loading' | null, message: string }>({ type: null, message: '' });
  const [interStatus, setInterStatus] = useState<{ configured: boolean, clientId?: string }>({ configured: false });
  const [telegramConfig, setTelegramConfig] = useState<{ tokenSet: boolean, chatIdSet: boolean }>({ tokenSet: false, chatIdSet: false });
  const [webhookInfo, setWebhookInfo] = useState<any>(null);
  const [isCheckingWebhook, setIsCheckingWebhook] = useState(false);
  const [isSettingUpWebhook, setIsSettingUpWebhook] = useState(false);
  const [pixKey, setPixKey] = useState('');
  const [isSendingReport, setIsSendingReport] = useState(false);
  const [base64Result, setBase64Result] = useState<{ name: string, content: string } | null>(null);

  useEffect(() => {
    fetchInterStatus();
    fetchTelegramStatus();
  }, []);

  const fetchInterStatus = async () => {
    try {
      const response = await fetch('/api/inter/status');
      const data = await response.json();
      setInterStatus(data);
    } catch (error) {
      console.error("Erro ao buscar status Inter:", error);
    }
  };

  const fetchTelegramStatus = async () => {
    try {
      const response = await fetch('/api/telegram/status');
      const data = await response.json();
      setTelegramConfig(data);
    } catch (error) {
      console.error("Erro ao buscar status Telegram:", error);
    }
  };

  const handleSetupWebhook = async () => {
    if (!pixKey) {
      setStatus({ type: 'error', message: "Por favor, informe sua Chave PIX." });
      return;
    }
    setIsSettingUpWebhook(true);
    try {
      const response = await fetch('/api/inter/setup-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          webhookUrl: `${window.location.origin}/api/inter/webhook`,
          pixKey: pixKey
        })
      });
      const data = await response.json();
      if (data.success) {
        setStatus({ type: 'success', message: data.message });
      } else {
        setStatus({ type: 'error', message: data.error });
      }
    } catch (error) {
      setStatus({ type: 'error', message: "Erro ao configurar webhook." });
    } finally {
      setIsSettingUpWebhook(false);
    }
  };

  const handleSetupTelegramWebhook = async () => {
    setStatus({ type: 'loading', message: 'Configurando Webhook do Telegram...' });
    try {
      const webhookUrl = `${window.location.origin}/api/telegram/webhook`;
      const response = await fetch('/api/telegram/setup-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl })
      });
      const data = await response.json();
      
      if (data.success) {
        setStatus({ type: 'success', message: data.message });
      } else {
        setStatus({ type: 'error', message: `Erro ao configurar Webhook: ${data.error}` });
      }
    } catch (error: any) {
      setStatus({ type: 'error', message: `Erro: ${error.message}` });
    }
  };

  const handleCheckWebhook = async () => {
    setIsCheckingWebhook(true);
    try {
      const response = await fetch('/api/telegram/webhook-info');
      const data = await response.json();
      setWebhookInfo(data);
      if (data.ok && data.result) {
        if (!data.result.url) {
          setStatus({ type: 'error', message: "Atenção: Webhook não está configurado no Telegram." });
        } else {
          setStatus({ type: 'success', message: "Webhook está ativo e configurado!" });
        }
      }
    } catch (error) {
      console.error("Erro ao verificar webhook:", error);
    } finally {
      setIsCheckingWebhook(false);
    }
  };

  const handleTestTelegram = async () => {
    setStatus({ type: 'loading', message: 'Enviando teste...' });
    const result = await sendTelegramNotification(testMessage);
    
    if (result.success) {
      setStatus({ type: 'success', message: 'Notificação enviada com sucesso para o Telegram!' });
    } else {
      setStatus({ type: 'error', message: `Erro: ${result.error}` });
    }
  };

  const handleSendDailyReport = async () => {
    setIsSendingReport(true);
    setStatus({ type: 'loading', message: 'Gerando relatório diário...' });
    try {
      const response = await fetch('/api/reports/daily', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        setStatus({ type: 'success', message: 'Relatório diário enviado com sucesso!' });
      } else {
        setStatus({ type: 'error', message: `Erro: ${data.error}` });
      }
    } catch (error: any) {
      setStatus({ type: 'error', message: `Erro: ${error.message}` });
    } finally {
      setIsSendingReport(false);
    }
  };

  const handleFileToBase64 = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      // Remove data:application/x-x509-ca-cert;base64, or similar prefixes
      const base64 = content.split(',')[1] || content;
      setBase64Result({ name: file.name, content: base64 });
    };
    reader.readAsDataURL(file);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setStatus({ type: 'success', message: 'Copiado para a área de transferência!' });
    setTimeout(() => setStatus({ type: null, message: '' }), 3000);
  };

  return (
    <div className="p-8 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between mb-10">
        <div>
          <h2 className="text-3xl font-black text-slate-900 tracking-tight flex items-center space-x-3">
            <SettingsIcon className="text-emerald-600" size={32} />
            <span>Configurações do Sistema</span>
          </h2>
          <p className="text-slate-500 font-medium mt-1">Gerencie integrações e notificações do seu ERP.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Telegram Integration Card */}
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-sky-50 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110 duration-500" />
          
          <div className="relative z-10">
            <div className="flex items-center space-x-4 mb-6">
              <div className="bg-sky-500 p-3 rounded-2xl text-white shadow-lg shadow-sky-200">
                <Send size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Bot do Telegram</h3>
                <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                  telegramConfig.tokenSet ? 'bg-sky-50 text-sky-600' : 'bg-red-50 text-red-600'
                }`}>
                  {telegramConfig.tokenSet ? 'Conectado' : 'Token Ausente'}
                </span>
              </div>
            </div>

            <p className="text-xs font-medium text-slate-500 leading-relaxed mb-8">
              Conecte seu ERP ao Telegram para receber alertas de novas receitas, custos de obras e <b>consultar informações via chat</b> (mesmo com o sistema fechado).
            </p>

            <div className="space-y-6">
              <div>
                <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block tracking-widest">Mensagem de Teste</label>
                <input 
                  type="text" 
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="w-full bg-slate-50 border-none p-4 rounded-2xl font-black text-slate-800 focus:ring-2 focus:ring-sky-500 outline-none transition-all"
                  placeholder="Digite algo para testar..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={handleSetupTelegramWebhook}
                  disabled={status.type === 'loading'}
                  className="bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-slate-800 transition-all shadow-lg flex items-center justify-center space-x-3 disabled:opacity-50"
                >
                  <Shield size={16} />
                  <span>Ativar Webhook</span>
                </button>

                <button 
                  onClick={handleTestTelegram}
                  disabled={status.type === 'loading'}
                  className="bg-sky-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-sky-600 transition-all shadow-lg shadow-sky-100 flex items-center justify-center space-x-3 disabled:opacity-50"
                >
                  {status.type === 'loading' && !isSendingReport ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send size={16} />
                  )}
                  <span>Enviar Teste</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={handleCheckWebhook}
                  disabled={isCheckingWebhook}
                  className="bg-slate-100 text-slate-600 py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-slate-200 transition-all flex items-center justify-center space-x-3 disabled:opacity-50"
                >
                  {isCheckingWebhook ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <Shield size={16} />
                  )}
                  <span>Verificar Status</span>
                </button>

                <button 
                  onClick={() => {}}
                  className="hidden" // Placeholder to maintain grid
                />
              </div>

              {webhookInfo && webhookInfo.result && (
                <div className="p-4 bg-slate-900 rounded-2xl border border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">URL Registrada</span>
                    <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full ${webhookInfo.result.url ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                      {webhookInfo.result.url ? 'ATIVA' : 'FALTANDO'}
                    </span>
                  </div>
                  <p className="text-[9px] font-mono text-slate-500 break-all mb-3 leading-tight">
                    {webhookInfo.result.url || 'Nenhuma URL configurada'}
                  </p>

                  {!webhookInfo.result.url?.includes('ais-pre') && (
                    <div className="mb-3 p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                      <p className="text-[8px] text-amber-500 leading-tight font-medium">
                        ⚠️ <b>AVISO:</b> O Telegram pode não conseguir acessar URLs de desenvolvimento (ais-dev). 
                        Garanta que você clicou em <b>"Share"</b> no AI Studio e use a URL que começa com <b>"ais-pre"</b>.
                      </p>
                    </div>
                  )}
                  
                  {webhookInfo.result.last_error_message && (
                    <div className="pt-2 border-t border-slate-800">
                      <span className="text-[8px] font-black text-red-400 uppercase tracking-widest block mb-1">Último Erro do Telegram:</span>
                      <p className="text-[9px] text-red-300 italic">{webhookInfo.result.last_error_message}</p>
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-slate-800">
                    <p className="text-[9px] text-slate-400 leading-relaxed italic">
                      💡 <b>Dica:</b> Se o bot não responder, mande a mensagem <b>/id</b> para ele no Telegram. Se você receber uma resposta com seu ID, a conexão está saudável!
                    </p>
                  </div>
                </div>
              )}

              <button 
                onClick={handleSendDailyReport}
                disabled={status.type === 'loading'}
                className="w-full bg-emerald-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center space-x-3 disabled:opacity-50"
              >
                {isSendingReport ? (
                  <RefreshCw size={16} className="animate-spin" />
                ) : (
                  <RefreshCw size={16} />
                )}
                <span>Enviar Relatório Diário Agora</span>
              </button>

              {status.type && (
                <div className={`p-4 rounded-2xl flex items-center space-x-3 animate-in fade-in zoom-in-95 duration-300 ${
                  status.type === 'success' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 
                  status.type === 'error' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-slate-50 text-slate-600'
                }`}>
                  {status.type === 'success' ? <CheckCircle2 size={18} /> : 
                   status.type === 'error' ? <AlertCircle size={18} /> : <Info size={18} />}
                  <span className="text-[10px] font-black uppercase tracking-tight">{status.message}</span>
                </div>
              )}
            </div>

            <div className="mt-10 pt-8 border-t border-slate-100">
              <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center space-x-2">
                <Info size={14} className="text-sky-500" />
                <span>Como configurar?</span>
              </h4>
              <ol className="space-y-3">
                <li className="flex items-start space-x-3">
                  <span className="bg-sky-100 text-sky-600 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0">1</span>
                  <p className="text-[10px] font-medium text-slate-500">Fale com o <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-sky-600 font-bold hover:underline">@BotFather</a> no Telegram e crie um novo bot para obter o <b>Token</b>.</p>
                </li>
                <li className="flex items-start space-x-3">
                  <span className="bg-sky-100 text-sky-600 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0">2</span>
                  <p className="text-[10px] font-medium text-slate-500">Obtenha seu <b>Chat ID</b> enviando uma mensagem para o seu novo bot e consultando o <a href="https://t.me/userinfobot" target="_blank" rel="noreferrer" className="text-sky-600 font-bold hover:underline">@userinfobot</a>.</p>
                </li>
                <li className="flex items-start space-x-3">
                  <span className="bg-sky-100 text-sky-600 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0">3</span>
                  <p className="text-[10px] font-medium text-slate-500">Configure as variáveis <b>TELEGRAM_BOT_TOKEN</b> e <b>TELEGRAM_CHAT_ID</b> no painel de controle do sistema.</p>
                </li>
              </ol>
            </div>
          </div>
        </div>

        {/* Banco Inter Integration Card */}
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-orange-50 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110 duration-500" />
          
          <div className="relative z-10">
            <div className="flex items-center space-x-4 mb-6">
              <div className="bg-orange-500 p-3 rounded-2xl text-white shadow-lg shadow-orange-200">
                <Building2 size={24} />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Banco Inter</h3>
                <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${
                  interStatus.configured ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'
                }`}>
                  {interStatus.configured ? 'Configurado' : 'Aguardando Config.'}
                </span>
              </div>
            </div>

            <p className="text-xs font-medium text-slate-500 leading-relaxed mb-8">
              Integração via API para detecção automática de pagamentos e recebimentos via PIX e Extrato.
            </p>

            <div className="space-y-6">
              {interStatus.configured ? (
                <>
                  <div className="p-4 bg-slate-50 rounded-2xl">
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-1 block tracking-widest">Client ID Conectado</label>
                    <p className="text-xs font-black text-slate-800 font-mono">{interStatus.clientId}</p>
                  </div>

                  <div>
                    <label className="text-[9px] font-black uppercase text-slate-400 mb-2 block tracking-widest">Sua Chave PIX (Inter)</label>
                    <input 
                      type="text" 
                      value={pixKey}
                      onChange={(e) => setPixKey(e.target.value)}
                      className="w-full bg-slate-50 border-none p-4 rounded-2xl font-black text-slate-800 focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                      placeholder="Ex: CPF, E-mail ou Aleatória"
                    />
                  </div>
                  
                  <button 
                    onClick={handleSetupWebhook}
                    disabled={isSettingUpWebhook}
                    className="w-full bg-orange-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[11px] hover:bg-orange-600 transition-all shadow-lg shadow-orange-100 flex items-center justify-center space-x-3 disabled:opacity-50"
                  >
                    {isSettingUpWebhook ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <RefreshCw size={16} />
                    )}
                    <span>Registrar Webhook Agora</span>
                  </button>
                </>
              ) : (
                <div className="bg-orange-50 p-6 rounded-3xl border border-orange-100">
                  <h4 className="text-[10px] font-black text-orange-700 uppercase tracking-widest mb-3">Requisitos Necessários:</h4>
                  <ul className="space-y-2">
                    <li className="flex items-center space-x-2 text-[10px] font-bold text-orange-600">
                      <AlertCircle size={14} />
                      <span>Client ID & Client Secret</span>
                    </li>
                    <li className="flex items-center space-x-2 text-[10px] font-bold text-orange-600">
                      <AlertCircle size={14} />
                      <span>Certificado (.crt e .key)</span>
                    </li>
                  </ul>
                  <p className="mt-4 text-[9px] font-medium text-orange-600 leading-relaxed">
                    Você deve obter esses dados no Portal do Desenvolvedor do Banco Inter e configurá-los nas variáveis de ambiente do sistema.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-10 pt-8 border-t border-slate-100">
              <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest mb-4 flex items-center space-x-2">
                <Info size={14} className="text-orange-500" />
                <span>Como integrar?</span>
              </h4>
              <ol className="space-y-3">
                <li className="flex items-start space-x-3">
                  <span className="bg-orange-100 text-orange-600 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0">1</span>
                  <p className="text-[10px] font-medium text-slate-500">Acesse o <a href="https://developers.inter.co/" target="_blank" rel="noreferrer" className="text-orange-600 font-bold hover:underline">Portal Inter</a> e crie uma nova aplicação.</p>
                </li>
                <li className="flex items-start space-x-3">
                  <span className="bg-orange-100 text-orange-600 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0">2</span>
                  <p className="text-[10px] font-medium text-slate-500">Baixe os certificados e converta-os para <b>Base64</b>.</p>
                </li>
                <li className="flex items-start space-x-3">
                  <span className="bg-orange-100 text-orange-600 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0">3</span>
                  <p className="text-[10px] font-medium text-slate-500">Configure as variáveis <b>INTER_CLIENT_ID</b>, <b>INTER_CLIENT_SECRET</b>, <b>INTER_CERT_CRT</b> e <b>INTER_CERT_KEY</b>.</p>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* Base64 Converter Tool */}
      <div className="mt-12 bg-slate-900 p-8 rounded-[40px] shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full -mr-32 -mt-32 blur-3xl" />
        
        <div className="relative z-10">
          <div className="flex items-center space-x-4 mb-6">
            <div className="bg-emerald-500 p-3 rounded-2xl text-white">
              <Shield size={24} />
            </div>
            <div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight">Conversor de Certificados (Base64)</h3>
              <p className="text-emerald-400/70 text-[10px] font-bold uppercase tracking-widest">Utilitário de Configuração</p>
            </div>
          </div>

          <p className="text-xs font-medium text-slate-400 leading-relaxed mb-8 max-w-2xl">
            O Banco Inter exige que os certificados (.crt e .key) sejam enviados em formato Base64. 
            Use esta ferramenta para converter seus arquivos e cole o resultado nas variáveis de ambiente do AI Studio.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <label className="group cursor-pointer block">
                <div className="border-2 border-dashed border-slate-700 rounded-3xl p-8 text-center transition-all group-hover:border-emerald-500/50 group-hover:bg-slate-800/50">
                  <Building2 className="mx-auto text-slate-600 mb-4 group-hover:text-emerald-500 transition-colors" size={40} />
                  <span className="text-xs font-black text-slate-300 uppercase tracking-widest block mb-1">Selecionar Arquivo</span>
                  <span className="text-[10px] text-slate-500 font-medium">Arraste ou clique para carregar .crt ou .key</span>
                  <input type="file" className="hidden" onChange={handleFileToBase64} accept=".crt,.key,.pem" />
                </div>
              </label>
            </div>

            {base64Result && (
              <div className="bg-slate-800/50 rounded-3xl p-6 border border-slate-700 animate-in zoom-in-95 duration-300">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Resultado: {base64Result.name}</span>
                  <button 
                    onClick={() => copyToClipboard(base64Result.content)}
                    className="bg-emerald-500 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 transition-all"
                  >
                    Copiar Código
                  </button>
                </div>
                <div className="bg-slate-900 p-4 rounded-xl h-32 overflow-y-auto custom-scrollbar">
                  <code className="text-[10px] text-slate-400 break-all font-mono leading-tight">
                    {base64Result.content}
                  </code>
                </div>
                <p className="mt-4 text-[9px] text-slate-500 font-medium italic">
                  * Copie este código e cole na variável correspondente no menu Settings do AI Studio.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
