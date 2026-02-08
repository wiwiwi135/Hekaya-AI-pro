

import { GoogleGenAI, Chat, Type } from "@google/genai";
import { Scenario, Message, Dialect } from "../types";

export const parseContentAndSuggestions = (fullText: string): { cleanText: string, suggestions: string[] } => {
  const suggestionRegex = /<suggestions>([\s\S]*?)<\/suggestions>/i;
  
  let cleanText = fullText;
  let suggestions: string[] = [];

  // Parse suggestions
  const suggestionMatch = cleanText.match(suggestionRegex);
  if (suggestionMatch) {
    cleanText = cleanText.replace(suggestionMatch[0], '').trim();
    if (suggestionMatch[1]) {
      const rawSuggestions = suggestionMatch[1].trim();
      
      if (rawSuggestions.includes('|')) {
        suggestions = rawSuggestions.split('|');
      } 
      else if (/\d+[\.)]\s+/.test(rawSuggestions)) {
         suggestions = rawSuggestions.split(/\d+[\.)]\s+/).filter(s => s.trim().length > 0);
         if (suggestions.length === 1 && rawSuggestions.includes('\n')) {
             suggestions = rawSuggestions.split('\n');
         }
      }
      else if (rawSuggestions.includes('\n')) {
        suggestions = rawSuggestions.split('\n');
      }
      else {
        suggestions = [rawSuggestions];
      }

      suggestions = suggestions
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .map(s => s.replace(/^[-*•]\s*/, '')); 
    }
  }

  cleanText = cleanText.replace(/Suggestions:.*$/i, '').trim();

  return { cleanText, suggestions };
};

export class ChatService {
  private client: GoogleGenAI;
  private chatSession: Chat | null = null;
  private currentModel: string = 'gemini-3-flash-preview'; 
  private apiKey: string = process.env.API_KEY || '';

  constructor() {
    this.client = new GoogleGenAI({ apiKey: this.apiKey });
  }

  setApiKey(key: string) {
      this.apiKey = key;
      this.client = new GoogleGenAI({ apiKey: key });
  }

  startSession(
      scenario: Scenario, 
      historyMessages: any[] = [], 
      currentSummary: string = '', 
      overrideInstruction?: string,
      dialect: Dialect = 'fusha'
  ) {
    let dialectInstruction = "";
    switch (dialect) {
        case 'egyptian': dialectInstruction = "تحدث باللهجة المصرية العامية (طبيعية، خفيفة الظل، واستخدم مصطلحات مصرية)."; break;
        case 'levantine': dialectInstruction = "تحدث باللهجة الشامية (لبناني/سوري) بشكل طبيعي."; break;
        case 'saudi': dialectInstruction = "تحدث باللهجة السعودية البيضاء."; break;
        case 'english': dialectInstruction = "SPEAK IN ENGLISH ONLY. Narrate and dialogue in English."; break;
        default: dialectInstruction = "تحدث باللغة العربية الفصحى السردية الممتعة."; break;
    }

    let baseInstruction = overrideInstruction || scenario.systemInstruction;
    
    let enhancedSystemInstruction = `
      ${baseInstruction}
      
      === إعدادات اللغة ===
      ${dialectInstruction}

      === القواعد الصارمة ===
      1. عندما تتحدث الشخصيات استخدم الصيغة: "اسم الشخصية: الحوار".
      2. لا تضع وصف المشاعر داخل الاسم (خطأ: "أحمد (يضحك):.."). ضعه في النص (صح: "أحمد: (يضحك) ...").
      3. كن مبدعاً ولا تكرر الجمل.
    `;
    
    if (currentSummary) {
      enhancedSystemInstruction += `
      \n=== الذاكرة طويلة المدى (Long-Term Memory) ===
      أحداث سابقة مهمة جداً يجب تذكرها والبناء عليها:
      ${currentSummary}
      ===============================================
      `;
    }

    // Keep last 30 messages for immediate context to improve memory
    const recentHistory = historyMessages.slice(-30).map(m => ({
      role: m.role,
      parts: [{ text: m.text }]
    }));
    
    this.chatSession = this.client.chats.create({
      model: this.currentModel, 
      config: {
        systemInstruction: enhancedSystemInstruction,
        temperature: 0.9,
      },
      history: recentHistory.length > 0 ? recentHistory : undefined
    });
  }

  async sendMessageStream(
    message: string, 
    onChunk: (text: string) => void,
    onComplete: (fullText: string) => void
  ) {
    if (!this.chatSession) {
      throw new Error("Chat session not initialized");
    }

    try {
      const result = await this.chatSession.sendMessageStream({
        message: message,
      });

      let fullText = "";

      for await (const chunk of result) {
        const text = chunk.text;
        if (text) {
          fullText += text;
          onChunk(fullText); 
        }
      }
      onComplete(fullText);
    } catch (error) {
      console.error("Error sending message:", error);
      throw error;
    }
  }

  async condenseMemory(oldMessages: Message[], existingSummary: string): Promise<string> {
    if (oldMessages.length === 0) return existingSummary;

    const chatLog = oldMessages.map(m => `${m.role === 'user' ? 'البطل' : 'الراوي'}: ${m.text}`).join('\n');
    
    const prompt = existingSummary 
      ? `قم بتحديث "الذاكرة طويلة المدى" للقصة.
         الذاكرة الحالية: "${existingSummary}".
         الأحداث الجديدة:
         ${chatLog}
         
         المطلوب: ادمج الأحداث الجديدة مع القديمة في نص متماسك يحفظ الأسماء، الأماكن، والأدوات المهمة. احذف التفاصيل غير المهمة.`
      : `قم بإنشاء "ذاكرة أساسية" للقصة من هذه الأحداث. ركز على الحقائق، الأسماء، والأهداف الحالية:
         ${chatLog}`;

    try {
      const response = await this.client.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt
      });
      return response.text || existingSummary;
    } catch (e) {
      console.error("Memory condensation failed", e);
      return existingSummary;
    }
  }

  async createCustomScenario(role: string, plot: string, icon: string = '✨'): Promise<Scenario> {
    try {
      const response = await this.client.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Create RPG scenario. Role: "${role}", Plot: "${plot}".
        Return JSON fields: title, description, color (tailwind text class), backgroundImageKeyword, initialMessage, category.
        Icon is provided separately.`,
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    color: { type: Type.STRING },
                    backgroundImageKeyword: { type: Type.STRING },
                    initialMessage: { type: Type.STRING },
                    category: { type: Type.STRING },
                }
            }
        }
      });

      let text = response.text || "{}";
      const data = JSON.parse(text);

      return {
        id: `custom-${Date.now()}`,
        isCustom: true,
        icon: icon,
        backgroundImage: `https://source.unsplash.com/1600x900/?${encodeURIComponent(data.backgroundImageKeyword)}`, 
        systemInstruction: `
        أنت مدير لعبة (Game Master). المستخدم: ${role}. القصة: ${plot}.
        `,
        ...data
      };
    } catch (error: any) {
      throw new Error("فشل إنشاء القصة.");
    }
  }

  async summarizeChat(messages: Message[]): Promise<string> {
    const chatLog = messages.map(m => `${m.role === 'user' ? 'أنا' : 'الراوي'}: ${m.text}`).join('\n');
    const response = await this.client.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `لخص ما حدث مؤخراً بأسلوب قصصي شيق:
        ${chatLog}`
    });
    return response.text || "";
  }
  
  async getCharactersList(chatHistory: Message[]): Promise<{name: string, bio: string}[]> {
      const context = chatHistory.slice(-40).map(m => m.text).join('\n');
      try {
        const response = await this.client.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Extract characters. JSON list {name, bio}. Context: ${context}`,
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            name: { type: Type.STRING },
                            bio: { type: Type.STRING }
                        }
                    }
                }
            }
        });
        return JSON.parse(response.text || "[]");
      } catch {
          return [];
      }
  }
}

export const chatService = new ChatService();