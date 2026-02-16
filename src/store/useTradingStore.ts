import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  images?: string[]; // base64 strings
  timestamp: number;
}

export interface AnalysisResult {
  id: string;
  timestamp: number;
  bias: string;
  entry: string;
  sl: string;
  tp: string;
  rr: string;
  reasoning: string[];
  context: string;
  strategy: string;
  timeframe: string;
  probability?: string;
  chatMessages: ChatMessage[];
}

export interface CustomStrategy {
  id: string;
  name: string;
  instruction: string;
}

export type Tab = 'terminal' | 'markets' | 'history' | 'settings';
type TerminalState = 'input' | 'processing' | 'result';

interface TradingState {
  activeTab: Tab;
  terminalState: TerminalState;
  currentAnalysis: AnalysisResult | null;
  history: AnalysisResult[];
  customStrategies: CustomStrategy[];
  geminiApiKey: string;
  hapticFeedback: boolean;
  streamResponses: boolean;

  setActiveTab: (tab: Tab) => void;
  setTerminalState: (state: TerminalState) => void;
  setCurrentAnalysis: (analysis: AnalysisResult) => void;
  saveToHistory: (analysis: AnalysisResult) => void;
  loadFromHistory: (id: string) => void;
  clearHistory: () => void;

  addCustomStrategy: (strategy: CustomStrategy) => void;
  removeCustomStrategy: (id: string) => void;

  appendChatMessage: (analysisId: string, message: ChatMessage) => void;

  setGeminiApiKey: (key: string) => void;
  setHapticFeedback: (v: boolean) => void;
  setStreamResponses: (v: boolean) => void;
}

export const useTradingStore = create<TradingState>()(
  persist(
    (set, get) => ({
      activeTab: 'terminal',
      terminalState: 'input',
      currentAnalysis: null,
      history: [],
      customStrategies: [],
      geminiApiKey: '',
      hapticFeedback: false,
      streamResponses: false,

      setActiveTab: (tab) => set({ activeTab: tab }),
      setTerminalState: (state) => set({ terminalState: state }),
      setCurrentAnalysis: (analysis) => set({ currentAnalysis: analysis }),
      saveToHistory: (analysis) =>
        set((state) => ({ history: [analysis, ...state.history] })),
      loadFromHistory: (id) => {
        const item = get().history.find((h) => h.id === id);
        if (item) set({ currentAnalysis: item, activeTab: 'terminal', terminalState: 'result' });
      },
      clearHistory: () => set({ history: [] }),

      addCustomStrategy: (strategy) => set((state) => ({
        customStrategies: [...state.customStrategies, strategy]
      })),
      removeCustomStrategy: (id) => set((state) => ({
        customStrategies: state.customStrategies.filter(s => s.id !== id)
      })),

      appendChatMessage: (analysisId, message) => set((state) => {
        const updatedHistory = state.history.map(h =>
          h.id === analysisId
            ? { ...h, chatMessages: [...(h.chatMessages || []), message] }
            : h
        );
        const updatedCurrent = state.currentAnalysis?.id === analysisId
          ? { ...state.currentAnalysis, chatMessages: [...(state.currentAnalysis!.chatMessages || []), message] }
          : state.currentAnalysis;

        return {
          history: updatedHistory,
          currentAnalysis: updatedCurrent
        };
      }),

      setGeminiApiKey: (key) => set({ geminiApiKey: key }),
      setHapticFeedback: (v) => set({ hapticFeedback: v }),
      setStreamResponses: (v) => set({ streamResponses: v }),
    }),
    {
      name: 'trade-lens-storage',
      partialize: (state) => ({
        history: state.history,
        customStrategies: state.customStrategies,
        geminiApiKey: state.geminiApiKey,
        hapticFeedback: state.hapticFeedback,
        streamResponses: state.streamResponses,
      }),
    }
  )
);
