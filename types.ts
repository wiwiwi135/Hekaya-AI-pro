

export type ScenarioCategory = 'historical' | 'horror' | 'scifi' | 'fantasy' | 'mystery' | 'drama' | 'action';

export type Dialect = 'egyptian' | 'fusha' | 'levantine' | 'english' | 'saudi';

export interface Scenario {
  id: string;
  category: ScenarioCategory;
  title: string;
  description: string;
  icon: string;
  color: string;
  backgroundImage: string;
  systemInstruction: string;
  initialMessage: string;
  isCustom?: boolean;
  isImported?: boolean; 
  password?: string; 
  passwordHint?: string; 
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface ChatSessionState {
  messages: Message[];
  suggestions: string[];
  playerRole: string; 
  characterAvatars: { [characterName: string]: string }; 
  isTyping: boolean;
  summary: string; 
  novelChapters: string[]; 
  modifiedSystemInstruction?: string; 
  dialect: Dialect;
}

export interface GameStats {
  hp: number;
  maxHp: number;
  currentObjective: string;
  location: string;
  inventory: string[];
}

export interface ExportedSession {
  version: number;
  timestamp: number;
  scenario: Scenario;
  messages: Message[];
  playerRole: string;
  characterAvatars: { [characterName: string]: string };
  summary?: string; 
  novelChapters?: string[];
  password?: string; 
  dialect?: Dialect;
}

export interface EncryptedExport {
  isEncrypted: true;
  data: string; // Base64 ciphertext
  iv: string;   // Base64 IV
  salt: string; // Base64 Salt
  timestamp: number;
}