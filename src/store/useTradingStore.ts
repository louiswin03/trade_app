import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/lib/api';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  images?: string[];     // base64 — en mémoire seulement (session courante)
  imageKeys?: string[];  // clés MinIO — persistées en BDD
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
  conditionalTriggers?: string[];
  chatMessages: ChatMessage[];

  // Multi-timeframe
  timeframesAnalyzed?: string[];

  // Trade tracking
  tradeTaken?: boolean;
  tradeResult?: 'win' | 'loss' | 'breakeven' | null;
  actualEntry?: string | null;
  actualSl?: string | null;
  actualTp?: string | null;
  actualRr?: string | null;
  pnlPercent?: number | null;
  closedAt?: number | null;
  tradeNotes?: string | null;
  tradeTags?: string[];

  // Watchlist
  onWatchlist?: boolean;
  watchlistAddedAt?: number | null;
}

export interface CustomStrategy {
  id: string;
  name: string;
  instruction: string;
}

export type Tab = 'terminal' | 'markets' | 'watchlist' | 'history' | 'settings';
type TerminalState = 'input' | 'processing' | 'result';

const MAX_HISTORY_SIZE = 50;

interface TradingState {
  activeTab: Tab;
  terminalState: TerminalState;
  currentAnalysis: AnalysisResult | null;
  history: AnalysisResult[];
  customStrategies: CustomStrategy[];
  geminiApiKey: string;
  hapticFeedback: boolean;
  streamResponses: boolean;
  analysisStyle: 'balanced' | 'high-winrate' | 'high-rr';

  // API connection status
  apiConnected: boolean;

  setActiveTab: (tab: Tab) => void;
  setTerminalState: (state: TerminalState) => void;
  setCurrentAnalysis: (analysis: AnalysisResult) => void;

  // Async actions — communiquent avec Supabase
  saveToHistory: (analysis: AnalysisResult, imageFiles?: File[]) => Promise<void>;
  fetchHistory: () => Promise<void>;
  loadFromHistory: (id: string) => Promise<void>;
  clearHistory: () => Promise<void>;

  addCustomStrategy: (strategy: CustomStrategy) => Promise<void>;
  removeCustomStrategy: (id: string) => Promise<void>;
  fetchStrategies: () => Promise<void>;

  appendChatMessage: (analysisId: string, message: ChatMessage) => void;

  // Trade tracking
  updateTradeRecord: (analysisId: string, tradeData: Partial<Pick<AnalysisResult,
    'tradeTaken' | 'tradeResult' | 'actualEntry' | 'actualSl' | 'actualTp' |
    'actualRr' | 'pnlPercent' | 'closedAt' | 'tradeNotes' | 'tradeTags'
  >>) => Promise<void>;

  // Watchlist
  addToWatchlist: (analysisId: string) => Promise<void>;
  removeFromWatchlist: (analysisId: string) => Promise<void>;

  checkApiConnection: () => Promise<void>;

  setGeminiApiKey: (key: string) => void;
  setHapticFeedback: (v: boolean) => void;
  setStreamResponses: (v: boolean) => void;
  setAnalysisStyle: (style: 'balanced' | 'high-winrate' | 'high-rr') => void;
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
      analysisStyle: 'balanced',
      apiConnected: false,

      setActiveTab: (tab) => set({ activeTab: tab }),
      setTerminalState: (state) => set({ terminalState: state }),
      setCurrentAnalysis: (analysis) => set({ currentAnalysis: analysis }),

      // ========================================
      // Vérifie que Supabase est accessible
      // ========================================
      checkApiConnection: async () => {
        try {
          await api.health();
          set({ apiConnected: true });
        } catch {
          set({ apiConnected: false });
        }
      },

      // ========================================
      // HISTORY — Sauvegarde via Supabase
      // ========================================
      saveToHistory: async (analysis, imageFiles) => {
        // 1. Mise à jour locale immédiate (pour que l'UI réagisse instantanément)
        set((state) => ({
          history: [analysis, ...state.history].slice(0, MAX_HISTORY_SIZE)
        }));

        // 2. Upload des images vers Supabase Storage si connecté
        if (get().apiConnected) {
          try {
            let imageKeys: string[] = [];

            if (imageFiles && imageFiles.length > 0) {
              const uploadResult = await api.uploadImages(analysis.id, imageFiles);
              imageKeys = uploadResult.keys;
            }

            // 3. Préparer l'analyse pour Supabase (avec imageKeys au lieu de base64)
            const analysisForDb = {
              ...analysis,
              chatMessages: analysis.chatMessages.map((msg, idx) => ({
                role: msg.role,
                text: msg.text,
                imageKeys: idx === 0 && msg.role === 'user' ? imageKeys : [],
                timestamp: msg.timestamp,
              })),
            };

            await api.saveAnalysis(analysisForDb);
          } catch (error) {
            console.warn('Failed to save to API, data kept in memory:', error);
          }
        }
      },

      fetchHistory: async () => {
        if (!get().apiConnected) return;

        try {
          const { analyses } = await api.getHistory();
          set({ history: analyses });
        } catch (error) {
          console.warn('Failed to fetch history from API:', error);
        }
      },

      loadFromHistory: async (id) => {
        // D'abord, essayer de charger depuis l'API (avec les chat messages + images)
        if (get().apiConnected) {
          try {
            const { analysis } = await api.getAnalysis(id);
            set({
              currentAnalysis: analysis,
              activeTab: 'terminal',
              terminalState: 'result',
            });
            return;
          } catch (error) {
            console.warn('Failed to load from API, falling back to local:', error);
          }
        }

        // Fallback : charger depuis le state local
        const item = get().history.find((h) => h.id === id);
        if (item) {
          set({ currentAnalysis: item, activeTab: 'terminal', terminalState: 'result' });
        }
      },

      clearHistory: async () => {
        set({ history: [] });

        if (get().apiConnected) {
          try {
            await api.clearHistory();
          } catch (error) {
            console.warn('Failed to clear history on API:', error);
          }
        }
      },

      // ========================================
      // STRATEGIES — CRUD via Supabase
      // ========================================
      fetchStrategies: async () => {
        if (!get().apiConnected) return;

        try {
          const { strategies } = await api.getStrategies();
          set({ customStrategies: strategies });
        } catch (error) {
          console.warn('Failed to fetch strategies from API:', error);
        }
      },

      addCustomStrategy: async (strategy) => {
        // Mise à jour locale immédiate
        set((state) => ({
          customStrategies: [...state.customStrategies, strategy]
        }));

        if (get().apiConnected) {
          try {
            await api.saveStrategy(strategy);
          } catch (error) {
            console.warn('Failed to save strategy to API:', error);
          }
        }
      },

      removeCustomStrategy: async (id) => {
        set((state) => ({
          customStrategies: state.customStrategies.filter(s => s.id !== id)
        }));

        if (get().apiConnected) {
          try {
            await api.deleteStrategy(id);
          } catch (error) {
            console.warn('Failed to delete strategy from API:', error);
          }
        }
      },

      // ========================================
      // CHAT — Mise à jour locale + sync Supabase
      // ========================================
      appendChatMessage: (analysisId, message) => {
        set((state) => {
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
            currentAnalysis: updatedCurrent,
          };
        });

        // Sync en background (fire & forget)
        if (get().apiConnected) {
          api.addChatMessage(analysisId, {
            role: message.role,
            text: message.text,
            imageKeys: message.imageKeys || [],
            timestamp: message.timestamp,
          }).catch(err => console.warn('Failed to sync chat message:', err));
        }
      },

      // ========================================
      // TRADE TRACKING — Mise à jour résultat
      // ========================================
      updateTradeRecord: async (analysisId, tradeData) => {
        // 1. Update local optimiste
        set((state) => ({
          history: state.history.map(h =>
            h.id === analysisId ? { ...h, ...tradeData } : h
          ),
          currentAnalysis: state.currentAnalysis?.id === analysisId
            ? { ...state.currentAnalysis, ...tradeData }
            : state.currentAnalysis,
        }));

        // 2. Sync Supabase
        if (get().apiConnected) {
          try {
            await api.updateTradeRecord(analysisId, tradeData);
          } catch (error) {
            console.warn('Failed to update trade record:', error);
          }
        }
      },

      // ========================================
      // WATCHLIST — Ajouter/retirer des analyses WATCH
      // ========================================
      addToWatchlist: async (analysisId) => {
        const now = Date.now();
        set((state) => ({
          history: state.history.map(h =>
            h.id === analysisId ? { ...h, onWatchlist: true, watchlistAddedAt: now } : h
          ),
          currentAnalysis: state.currentAnalysis?.id === analysisId
            ? { ...state.currentAnalysis, onWatchlist: true, watchlistAddedAt: now }
            : state.currentAnalysis,
        }));

        if (get().apiConnected) {
          try {
            await api.updateWatchlist(analysisId, true, now);
          } catch (error) {
            console.warn('Failed to add to watchlist:', error);
          }
        }
      },

      removeFromWatchlist: async (analysisId) => {
        set((state) => ({
          history: state.history.map(h =>
            h.id === analysisId ? { ...h, onWatchlist: false, watchlistAddedAt: null } : h
          ),
          currentAnalysis: state.currentAnalysis?.id === analysisId
            ? { ...state.currentAnalysis, onWatchlist: false, watchlistAddedAt: null }
            : state.currentAnalysis,
        }));

        if (get().apiConnected) {
          try {
            await api.updateWatchlist(analysisId, false, null);
          } catch (error) {
            console.warn('Failed to remove from watchlist:', error);
          }
        }
      },

      setGeminiApiKey: (key) => set({ geminiApiKey: key }),
      setHapticFeedback: (v) => set({ hapticFeedback: v }),
      setStreamResponses: (v) => set({ streamResponses: v }),
      setAnalysisStyle: (style) => set({ analysisStyle: style }),
    }),
    {
      name: 'trade-lens-storage',
      // Seuls les petits settings UI restent dans localStorage
      // L'historique et les stratégies sont dans Supabase (PostgreSQL)
      partialize: (state) => ({
        geminiApiKey: state.geminiApiKey,
        hapticFeedback: state.hapticFeedback,
        streamResponses: state.streamResponses,
        analysisStyle: state.analysisStyle,
      }),
    }
  )
);
