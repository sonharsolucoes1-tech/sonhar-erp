
import React, { useState } from 'react';
import { supabase } from '../supabase';
import { HardHat, ArrowRight, Loader2, Mail, Lock, ShieldCheck, UserCircle2 } from 'lucide-react';
import { UserRole } from '../types';

interface AuthProps {
  onSuccess: () => void;
}

const Auth: React.FC<AuthProps> = ({ onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const users = [
    { id: 'anderson', name: 'Anderson', email: 'sonharsolucoes1@gmail.com', role: 'admin' as UserRole, color: 'bg-emerald-600' },
    { id: 'caio', name: 'Caio', email: 'caio@sonhar.com', role: 'admin' as UserRole, color: 'bg-blue-600' },
    { id: 'ranna', name: 'Ranna', email: 'ranna@sonhar.com', role: 'admin' as UserRole, color: 'bg-purple-600' },
  ];

  const handleResetPassword = async () => {
    if (!selectedUser) return;
    const user = users.find(u => u.id === selectedUser);
    if (!user) return;

    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setResetSent(true);
    } catch (err: any) {
      setError(err.message || 'Erro ao enviar e-mail de recuperação');
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    
    setLoading(true);
    setError(null);

    const user = users.find(u => u.id === selectedUser);
    if (!user) return;

    try {
      // Tenta fazer login com o e-mail pré-definido
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ 
        email: user.email, 
        password: password 
      });

      if (signInError) {
        // Se o e-mail não estiver confirmado
        if (signInError.message.toLowerCase().includes('email not confirmed')) {
          setError('Por favor, confirme seu e-mail. Verifique sua caixa de entrada e spam.');
          return;
        }

        // Se o erro for "Invalid login credentials", e for o primeiro acesso, tentamos criar
        if (signInError.message.includes('Invalid login credentials')) {
          const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
            email: user.email,
            password: password,
            options: {
              data: {
                role: user.role,
                name: user.name
              }
            }
          });

          if (signUpError) {
            if (signUpError.message.toLowerCase().includes('weak password')) {
              throw new Error('A senha é muito fraca. Use pelo menos 6 caracteres.');
            }
            throw signUpError;
          }

          if (signUpData.user && !signUpData.session) {
            setResetSent(true); // Reutiliza o estado para mostrar mensagem de confirmação
            setError(null);
            return;
          }
          
          if (signUpData.user) {
            localStorage.setItem(`sonhar_role_${signUpData.user.id}`, user.role);
            localStorage.setItem(`sonhar_name_${signUpData.user.id}`, user.name);
          }
        } else {
          throw signInError;
        }
      } else if (data.user) {
        // Atualiza localStorage por segurança/compatibilidade, mas preferimos metadata
        const role = data.user.user_metadata?.role || user.role;
        const name = data.user.user_metadata?.name || user.name;
        localStorage.setItem(`sonhar_role_${data.user.id}`, role);
        localStorage.setItem(`sonhar_name_${data.user.id}`, name);
      }
      
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Erro ao autenticar. Verifique a senha.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-emerald-900/20 blur-[120px] rounded-full" />
      
      <div className="max-w-2xl w-full bg-white rounded-[3rem] shadow-2xl overflow-hidden p-12 text-center relative z-10 border border-slate-200 animate-in fade-in zoom-in duration-500">
        <div className="bg-emerald-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-200">
          <HardHat className="text-white" size={32} />
        </div>
        
        <h1 className="text-3xl font-black text-slate-900 mb-2 tracking-tighter">ACESSO SONHAR</h1>
        <p className="text-emerald-600 font-bold mb-10 uppercase text-[9px] tracking-widest">Selecione seu perfil para entrar</p>

        {!selectedUser ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in slide-in-from-bottom-4 duration-500">
            {users.map((user) => (
              <button
                key={user.id}
                onClick={() => setSelectedUser(user.id)}
                className="group flex flex-col items-center p-8 rounded-[2rem] border-2 border-slate-100 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all duration-300"
              >
                <div className={`${user.color} w-20 h-20 rounded-full flex items-center justify-center text-white text-2xl font-black mb-4 shadow-lg group-hover:scale-110 transition-transform`}>
                  {user.name.charAt(0)}
                </div>
                <span className="text-lg font-black text-slate-800">{user.name}</span>
                <span className="text-[9px] font-bold text-slate-400 uppercase mt-1">Administrador</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="max-w-sm mx-auto animate-in slide-in-from-right-4 duration-300">
            <div className="flex items-center space-x-4 mb-8 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <div className={`${users.find(u => u.id === selectedUser)?.color} w-12 h-12 rounded-full flex items-center justify-center text-white font-black`}>
                {users.find(u => u.id === selectedUser)?.name.charAt(0)}
              </div>
              <div className="text-left">
                <p className="text-sm font-black text-slate-900">{users.find(u => u.id === selectedUser)?.name}</p>
                <button 
                  onClick={() => { setSelectedUser(null); setPassword(''); setError(null); setResetSent(false); }}
                  className="text-[9px] font-black text-emerald-600 uppercase tracking-widest hover:underline"
                >
                  Trocar Usuário
                </button>
              </div>
            </div>

            {resetSent ? (
              <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="bg-emerald-50 text-emerald-700 p-6 rounded-[2rem] border border-emerald-100 mb-6">
                  <p className="text-xs font-black uppercase mb-2">Ação Necessária!</p>
                  <p className="text-[10px] font-bold leading-relaxed">
                    Enviamos um e-mail de confirmação/recuperação para <strong>{users.find(u => u.id === selectedUser)?.email}</strong>. 
                    <br/><br/>
                    <strong>Verifique sua caixa de entrada e SPAM</strong> para ativar seu acesso.
                  </p>
                </div>
                <button 
                  onClick={() => setResetSent(false)}
                  className="text-[9px] font-black text-slate-400 uppercase tracking-widest hover:text-emerald-600 transition-colors"
                >
                  Voltar para o Login
                </button>
              </div>
            ) : (
              <form onSubmit={handleAuth} className="space-y-4 text-left">
                <div>
                  <div className="flex justify-between items-center mb-2 px-2">
                    <label className="text-[9px] font-black uppercase text-slate-400 block">Sua Senha</label>
                    <button 
                      type="button"
                      onClick={handleResetPassword}
                      className="text-[9px] font-black text-emerald-600 uppercase tracking-widest hover:underline"
                    >
                      Esqueci a senha
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input 
                      type="password"
                      required
                      autoFocus
                      placeholder="••••••••"
                      className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl py-4 pl-14 pr-6 outline-none focus:border-emerald-500 transition-all font-bold text-slate-800"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 p-4 rounded-xl text-[10px] font-black uppercase border border-red-100">
                    {error}
                  </div>
                )}

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full bg-slate-900 text-white font-black uppercase text-xs py-5 rounded-2xl hover:bg-emerald-600 transition-all flex items-center justify-center space-x-2 disabled:opacity-50 mt-6 shadow-xl"
                >
                  {loading ? <Loader2 className="animate-spin" size={20} /> : (
                    <>
                      <span>Entrar no Sistema</span>
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        )}
        
        <div className="mt-12 pt-8 border-t border-slate-100 flex items-center justify-center space-x-2 text-slate-400">
          <ShieldCheck size={14} />
          <span className="text-[9px] font-bold uppercase tracking-tighter">Acesso Individual SONHAR ERP</span>
        </div>
      </div>
    </div>
  );
};

export default Auth;
