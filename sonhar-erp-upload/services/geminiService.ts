
import { GoogleGenAI, Type } from "@google/genai";
import { AppState } from "../types";

export const getSmartInsights = async (state: AppState) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    Aja como um Diretor Financeiro sênior especializado em construção civil de habitação popular (MCMV).
    Analise os seguintes dados da construtora e forneça insights críticos.
    
    UNIDADES (OBRAS):
    ${state.projects.map(p => `Unidade ${p.code}: Gasto R$ ${p.spent.direct + p.spent.indirect} de um orçamento de R$ ${p.budget.total}. Status: ${p.status}.`).join('\n')}
    
    COMERCIAL (LEADS):
    Total de Leads: ${state.leads.length}. Status: ${state.leads.map(l => l.status).join(', ')}.
    
    PATRIMÔNIO (EQUIPAMENTOS):
    Total de Equipamentos: ${state.equipment.length}. Status: ${state.equipment.map(e => e.status).join(', ')}.

    FINANCEIRO (MOVIMENTAÇÕES RECENTES):
    Despesas de Materiais: R$ ${state.transactions.filter(t => t.category === 'Material').reduce((acc, t) => acc + t.amount, 0).toFixed(2)}.
    Despesas Adm/Indiretas: R$ ${state.transactions.filter(t => t.category === 'Indireto/Adm').reduce((acc, t) => acc + t.amount, 0).toFixed(2)}.
    
    OBJETIVO:
    1. Identificar obras que estão perdendo margem de lucro.
    2. Sugerir melhorias no pipeline comercial.
    3. Analisar o peso dos custos indiretos (Adm) sobre o custo total da obra.
    4. Avaliar a eficiência do uso do patrimônio e equipamentos.

    Responda em JSON seguindo este esquema:
    {
      "insights": [
        {"title": "string", "description": "string", "priority": "high|medium|low"}
      ],
      "recommendation": "string"
    }
  `;

  try {
    // Upgraded model to gemini-3-pro-preview for advanced business reasoning and complex text tasks.
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            insights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  priority: { type: Type.STRING }
                },
                required: ["title", "description", "priority"]
              }
            },
            recommendation: { type: Type.STRING }
          },
          required: ["insights", "recommendation"]
        }
      }
    });

    return JSON.parse(response.text || '{}');
  } catch (error) {
    console.error("Gemini Error:", error);
    return null;
  }
};
