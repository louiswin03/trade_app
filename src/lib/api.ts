// =============================================================
// Client API — Utilise Supabase (PostgreSQL + Storage)
// =============================================================
// Remplace l'ancien client qui appelait le serveur Express Docker.
// Maintenant tout passe directement par le SDK Supabase côté client.

import { supabase, isSupabaseConfigured } from './supabase';

// --- Interfaces ---
interface HistoryResponse {
  analyses: any[];
}

interface AnalysisDetailResponse {
  analysis: any;
}

interface UploadResponse {
  keys: string[];
}

interface StrategiesResponse {
  strategies: any[];
}

// --- Bucket name pour Supabase Storage ---
const STORAGE_BUCKET = 'chart-images';

// --- API Client ---
export const api = {

  // ===================== Health =====================

  /** Vérifie que Supabase est accessible */
  health: async (): Promise<{ status: string }> => {
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase not configured');
    }
    // Simple query pour vérifier la connexion
    const { error } = await supabase.from('analyses').select('id').limit(1);
    if (error) throw new Error(`Supabase unreachable: ${error.message}`);
    return { status: 'ok' };
  },

  // ===================== History =====================

  /** Récupère la liste des analyses (sans chat messages) */
  getHistory: async (): Promise<HistoryResponse> => {
    const { data, error } = await supabase
      .from('analyses')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(50);

    if (error) throw new Error(`Failed to fetch history: ${error.message}`);

    // Transformer les noms snake_case → camelCase
    const analyses = (data || []).map(row => ({
      id: row.id,
      timestamp: row.timestamp,
      bias: row.bias,
      entry: row.entry,
      sl: row.sl,
      tp: row.tp,
      rr: row.rr,
      reasoning: row.reasoning || [],
      context: row.context || '',
      strategy: row.strategy,
      timeframe: row.timeframe,
      probability: row.probability,
      conditionalTriggers: row.conditional_triggers || [],
      timeframesAnalyzed: row.timeframes_analyzed || [],
      tradeTaken: row.trade_taken || false,
      tradeResult: row.trade_result || null,
      actualEntry: row.actual_entry || null,
      actualSl: row.actual_sl || null,
      actualTp: row.actual_tp || null,
      actualRr: row.actual_rr || null,
      pnlPercent: row.pnl_percent != null ? Number(row.pnl_percent) : null,
      closedAt: row.closed_at || null,
      tradeNotes: row.trade_notes || null,
      tradeTags: row.trade_tags || [],
      onWatchlist: row.on_watchlist || false,
      watchlistAddedAt: row.watchlist_added_at || null,
      chatMessages: [], // Pas de messages dans la liste
    }));

    return { analyses };
  },

  /** Récupère une analyse avec ses messages de chat et image URLs */
  getAnalysis: async (id: string): Promise<AnalysisDetailResponse> => {
    // 1. Récupérer l'analyse
    const { data: analysis, error: analysisError } = await supabase
      .from('analyses')
      .select('*')
      .eq('id', id)
      .single();

    if (analysisError) throw new Error(`Failed to fetch analysis: ${analysisError.message}`);

    // 2. Récupérer les messages de chat
    const { data: messages, error: messagesError } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('analysis_id', id)
      .order('timestamp', { ascending: true });

    if (messagesError) throw new Error(`Failed to fetch messages: ${messagesError.message}`);

    // 3. Transformer
    const chatMessages = (messages || []).map(msg => ({
      role: msg.role,
      text: msg.text,
      imageKeys: msg.image_keys || [],
      timestamp: msg.timestamp,
    }));

    return {
      analysis: {
        id: analysis.id,
        timestamp: analysis.timestamp,
        bias: analysis.bias,
        entry: analysis.entry,
        sl: analysis.sl,
        tp: analysis.tp,
        rr: analysis.rr,
        reasoning: analysis.reasoning || [],
        context: analysis.context || '',
        strategy: analysis.strategy,
        timeframe: analysis.timeframe,
        probability: analysis.probability,
        conditionalTriggers: analysis.conditional_triggers || [],
        timeframesAnalyzed: analysis.timeframes_analyzed || [],
        tradeTaken: analysis.trade_taken || false,
        tradeResult: analysis.trade_result || null,
        actualEntry: analysis.actual_entry || null,
        actualSl: analysis.actual_sl || null,
        actualTp: analysis.actual_tp || null,
        actualRr: analysis.actual_rr || null,
        pnlPercent: analysis.pnl_percent != null ? Number(analysis.pnl_percent) : null,
        closedAt: analysis.closed_at || null,
        tradeNotes: analysis.trade_notes || null,
        tradeTags: analysis.trade_tags || [],
        onWatchlist: analysis.on_watchlist || false,
        watchlistAddedAt: analysis.watchlist_added_at || null,
        chatMessages,
      },
    };
  },

  /** Sauvegarde une nouvelle analyse */
  saveAnalysis: async (analysis: any): Promise<{ id: string }> => {
    // 1. Insérer l'analyse
    const { error: analysisError } = await supabase
      .from('analyses')
      .upsert({
        id: analysis.id,
        timestamp: analysis.timestamp,
        bias: analysis.bias,
        entry: analysis.entry,
        sl: analysis.sl,
        tp: analysis.tp,
        rr: analysis.rr,
        reasoning: analysis.reasoning || [],
        context: analysis.context || '',
        strategy: analysis.strategy,
        timeframe: analysis.timeframe,
        probability: analysis.probability || null,
        conditional_triggers: analysis.conditionalTriggers || [],
        timeframes_analyzed: analysis.timeframesAnalyzed || null,
      }, { onConflict: 'id' });

    if (analysisError) throw new Error(`Failed to save analysis: ${analysisError.message}`);

    // 2. Insérer les messages de chat
    if (analysis.chatMessages && analysis.chatMessages.length > 0) {
      const messagesForDb = analysis.chatMessages.map((msg: any) => ({
        analysis_id: analysis.id,
        role: msg.role,
        text: msg.text,
        image_keys: msg.imageKeys || [],
        timestamp: msg.timestamp,
      }));

      const { error: messagesError } = await supabase
        .from('chat_messages')
        .insert(messagesForDb);

      if (messagesError) {
        console.warn('Failed to save chat messages:', messagesError.message);
      }
    }

    return { id: analysis.id };
  },

  /** Ajoute un message de chat à une analyse */
  addChatMessage: async (analysisId: string, message: any): Promise<void> => {
    const { error } = await supabase
      .from('chat_messages')
      .insert({
        analysis_id: analysisId,
        role: message.role,
        text: message.text,
        image_keys: message.imageKeys || [],
        timestamp: message.timestamp,
      });

    if (error) throw new Error(`Failed to save chat message: ${error.message}`);
  },

  /** Supprime tout l'historique */
  clearHistory: async (): Promise<void> => {
    // Les chat_messages sont supprimés en CASCADE grâce à la FK
    // Supprimer aussi les images du Storage
    try {
      const { data: files } = await supabase.storage.from(STORAGE_BUCKET).list('', { limit: 1000 });
      if (files && files.length > 0) {
        // Lister et supprimer récursivement
        await api._deleteAllStorageFiles();
      }
    } catch (e) {
      console.warn('Failed to clear storage:', e);
    }

    const { error } = await supabase.from('analyses').delete().neq('id', '');
    if (error) throw new Error(`Failed to clear history: ${error.message}`);
  },

  /** Supprime une seule analyse */
  deleteAnalysis: async (id: string): Promise<void> => {
    // 1. Supprimer les images associées dans le Storage
    try {
      const { data: files } = await supabase.storage
        .from(STORAGE_BUCKET)
        .list(id);
      if (files && files.length > 0) {
        const paths = files.map(f => `${id}/${f.name}`);
        await supabase.storage.from(STORAGE_BUCKET).remove(paths);
      }
    } catch (e) {
      console.warn('Failed to delete images for analysis:', e);
    }

    // 2. Supprimer l'analyse (CASCADE supprime les messages)
    const { error } = await supabase.from('analyses').delete().eq('id', id);
    if (error) throw new Error(`Failed to delete analysis: ${error.message}`);
  },

  // ===================== Images (Supabase Storage) =====================

  /** Upload des images vers Supabase Storage, retourne les clés */
  uploadImages: async (analysisId: string, files: File[]): Promise<UploadResponse> => {
    const keys: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = file.name.split('.').pop() || 'jpg';
      const key = `${analysisId}/${Date.now()}_${i}.${ext}`;

      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(key, file, {
          contentType: file.type || 'image/jpeg',
          upsert: true,
        });

      if (error) {
        console.warn(`Failed to upload image ${i}:`, error.message);
      } else {
        keys.push(key);
      }
    }

    return { keys };
  },

  /** Génère l'URL publique pour afficher une image depuis Supabase Storage */
  getImageUrl: (key: string): string => {
    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(key);
    return data.publicUrl;
  },

  // ===================== Trade Tracking =====================

  /** Met à jour les champs de suivi de trade pour une analyse */
  updateTradeRecord: async (analysisId: string, tradeData: any): Promise<void> => {
    const updatePayload: Record<string, any> = {};
    if (tradeData.tradeTaken !== undefined) updatePayload.trade_taken = tradeData.tradeTaken;
    if (tradeData.tradeResult !== undefined) updatePayload.trade_result = tradeData.tradeResult;
    if (tradeData.actualEntry !== undefined) updatePayload.actual_entry = tradeData.actualEntry;
    if (tradeData.actualSl !== undefined) updatePayload.actual_sl = tradeData.actualSl;
    if (tradeData.actualTp !== undefined) updatePayload.actual_tp = tradeData.actualTp;
    if (tradeData.actualRr !== undefined) updatePayload.actual_rr = tradeData.actualRr;
    if (tradeData.pnlPercent !== undefined) updatePayload.pnl_percent = tradeData.pnlPercent;
    if (tradeData.closedAt !== undefined) updatePayload.closed_at = tradeData.closedAt;
    if (tradeData.tradeNotes !== undefined) updatePayload.trade_notes = tradeData.tradeNotes;
    if (tradeData.tradeTags !== undefined) updatePayload.trade_tags = tradeData.tradeTags;

    const { error } = await supabase
      .from('analyses')
      .update(updatePayload)
      .eq('id', analysisId);

    if (error) throw new Error(`Failed to update trade record: ${error.message}`);
  },

  // ===================== Watchlist =====================

  /** Met à jour le statut watchlist d'une analyse */
  updateWatchlist: async (analysisId: string, onWatchlist: boolean, watchlistAddedAt: number | null): Promise<void> => {
    const { error } = await supabase
      .from('analyses')
      .update({
        on_watchlist: onWatchlist,
        watchlist_added_at: watchlistAddedAt,
      })
      .eq('id', analysisId);

    if (error) throw new Error(`Failed to update watchlist: ${error.message}`);
  },

  // ===================== Strategies =====================

  /** Récupère toutes les stratégies custom */
  getStrategies: async (): Promise<StrategiesResponse> => {
    const { data, error } = await supabase
      .from('custom_strategies')
      .select('*')
      .order('created_at', { ascending: true });

    if (error) throw new Error(`Failed to fetch strategies: ${error.message}`);

    const strategies = (data || []).map(row => ({
      id: row.id,
      name: row.name,
      instruction: row.instruction,
    }));

    return { strategies };
  },

  /** Sauvegarde une stratégie custom */
  saveStrategy: async (strategy: { id: string; name: string; instruction: string }): Promise<void> => {
    const { error } = await supabase
      .from('custom_strategies')
      .upsert({
        id: strategy.id,
        name: strategy.name,
        instruction: strategy.instruction,
      }, { onConflict: 'id' });

    if (error) throw new Error(`Failed to save strategy: ${error.message}`);
  },

  /** Supprime une stratégie custom */
  deleteStrategy: async (id: string): Promise<void> => {
    const { error } = await supabase
      .from('custom_strategies')
      .delete()
      .eq('id', id);

    if (error) throw new Error(`Failed to delete strategy: ${error.message}`);
  },

  // ===================== Helpers internes =====================

  /** Supprime tous les fichiers du bucket (récursif) */
  _deleteAllStorageFiles: async (): Promise<void> => {
    // Lister les "dossiers" (prefixes = analysisId)
    const { data: folders } = await supabase.storage.from(STORAGE_BUCKET).list('', {
      limit: 1000,
    });

    if (!folders) return;

    for (const folder of folders) {
      if (folder.id === null) {
        // C'est un dossier, lister son contenu
        const { data: files } = await supabase.storage.from(STORAGE_BUCKET).list(folder.name, { limit: 1000 });
        if (files && files.length > 0) {
          const paths = files.map(f => `${folder.name}/${f.name}`);
          await supabase.storage.from(STORAGE_BUCKET).remove(paths);
        }
      } else {
        // C'est un fichier à la racine
        await supabase.storage.from(STORAGE_BUCKET).remove([folder.name]);
      }
    }
  },
};
