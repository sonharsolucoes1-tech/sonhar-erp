
import { createClient } from '@supabase/supabase-js';

// Utilitário para buscar variáveis de ambiente tanto no cliente (Vite) quanto no servidor (Node.js)
const getEnvVar = (name: string): string | undefined => {
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[name]) {
      // @ts-ignore
      return import.meta.env[name];
    }
  } catch (e) {
    // Ignora erros de acesso ao import.meta em ambientes que não o suportam
  }

  try {
    if (typeof process !== 'undefined' && process.env && process.env[name]) {
      return process.env[name];
    }
  } catch (e) {
    // Ignora erros de acesso ao process em ambientes que não o suportam
  }
  return undefined;
};

const supabaseUrl = getEnvVar('VITE_SUPABASE_URL') || 'https://xftclrknyjsradazrhhc.supabase.co';
const supabaseAnonKey = getEnvVar('VITE_SUPABASE_ANON_KEY') || 'sb_publishable_K-QYdADD3h1pff1HoECJPw_IcdKFcLn';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
