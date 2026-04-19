
import axios from 'axios';
import https from 'https';
import { Buffer } from 'buffer';

/**
 * Service to interact with Banco Inter API (v2)
 * Requires Client ID, Client Secret and Certificate (CRT + KEY)
 */
export class InterService {
  private clientId: string;
  private clientSecret: string;
  private certCrt: string;
  private certKey: string;
  private baseUrl = 'https://cdpj.inter.com.br';
  private authUrl = 'https://cdpj.inter.com.br/oauth/v2/token';

  constructor() {
    this.clientId = process.env.INTER_CLIENT_ID || '';
    this.clientSecret = process.env.INTER_CLIENT_SECRET || '';
    this.certCrt = process.env.INTER_CERT_CRT || '';
    this.certKey = process.env.INTER_CERT_KEY || '';
  }

  private getHttpsAgent() {
    if (!this.certCrt || !this.certKey) {
      throw new Error("Certificados do Banco Inter não configurados.");
    }

    return new https.Agent({
      cert: Buffer.from(this.certCrt, 'base64'),
      key: Buffer.from(this.certKey, 'base64'),
    });
  }

  async getAccessToken() {
    const agent = this.getHttpsAgent();
    const params = new URLSearchParams();
    params.append('client_id', this.clientId);
    params.append('client_secret', this.clientSecret);
    params.append('grant_type', 'client_credentials');
    params.append('scope', 'extrato.read pagamento-pix.write payload-location.read');

    try {
      const response = await axios.post(this.authUrl, params, {
        httpsAgent: agent,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      return response.data.access_token;
    } catch (error: any) {
      console.error("Erro ao obter token Inter:", error.response?.data || error.message);
      throw error;
    }
  }

  async registerWebhook(webhookUrl: string, pixKey: string) {
    const token = await this.getAccessToken();
    const agent = this.getHttpsAgent();

    try {
      const response = await axios.put(`${this.baseUrl}/pix/v2/webhook/${pixKey}`, {
        webhookUrl: webhookUrl
      }, {
        httpsAgent: agent,
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      return response.data;
    } catch (error: any) {
      console.error("Erro ao registrar webhook Inter:", error.response?.data || error.message);
      throw error;
    }
  }

  async getStatement(initialDate: string, finalDate: string) {
    const token = await this.getAccessToken();
    const agent = this.getHttpsAgent();

    try {
      const response = await axios.get(`${this.baseUrl}/banking/v2/extrato`, {
        httpsAgent: agent,
        params: { dataInicio: initialDate, dataFim: finalDate },
        headers: { 'Authorization': `Bearer ${token}` }
      });
      return response.data;
    } catch (error: any) {
      console.error("Erro ao buscar extrato Inter:", error.response?.data || error.message);
      throw error;
    }
  }
}

export const interService = new InterService();
