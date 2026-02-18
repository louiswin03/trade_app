import { Eye, Trash2, RefreshCw, Clock, ChevronRight, Ghost, AlertTriangle } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';

export function WatchlistScreen() {
  const { history, fetchHistory, loadFromHistory, removeFromWatchlist, setActiveTab, setTerminalState } = useTradingStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory().finally(() => setLoading(false));
  }, [fetchHistory]);

  // Filtrer les analyses sur la watchlist (WATCH_LONG / WATCH_SHORT seulement)
  const watchlistItems = history
    .filter(item => item.onWatchlist)
    .sort((a, b) => (b.watchlistAddedAt || b.timestamp) - (a.watchlistAddedAt || a.timestamp));

  // Séparer les WATCH actifs des trades déjà pris/fermés
  const activeWatches = watchlistItems.filter(item => !item.tradeTaken);
  const resolvedWatches = watchlistItems.filter(item => item.tradeTaken);

  const handleReAnalyze = (item: typeof history[0]) => {
    // Charger l'analyse depuis l'historique et naviguer vers le terminal
    loadFromHistory(item.id);
  };

  const getTimeSince = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    const mins = Math.floor(diff / (1000 * 60));
    return `${mins}m ago`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-muted-foreground">
        <RefreshCw size={24} className="animate-spin mb-3 text-accent" />
        <p className="font-mono-terminal text-xs tracking-wider">LOADING WATCHLIST...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-20">
      <div className="flex items-center justify-between">
        <h2 className="font-mono-terminal text-sm font-bold tracking-widest text-foreground">
          WATCHLIST
        </h2>
        {watchlistItems.length > 0 && (
          <Badge className="font-mono-terminal text-[9px] bg-orange-400/15 text-orange-400 border-0">
            {activeWatches.length} ACTIVE
          </Badge>
        )}
      </div>

      {watchlistItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <Ghost size={40} className="mb-3 opacity-30" />
          <p className="font-mono-terminal text-xs tracking-wider">NO WATCHES</p>
          <p className="text-[10px] text-muted-foreground/60 mt-1 text-center max-w-[250px]">
            When the AI detects a WATCH_LONG or WATCH_SHORT setup, add it here to track triggers
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Watches */}
          {activeWatches.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Eye size={12} className="text-orange-400" />
                <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">
                  ACTIVE WATCHES ({activeWatches.length})
                </span>
              </div>

              {activeWatches.map((item) => {
                const b = item.bias.toUpperCase();
                const isWatchLong = b === 'WATCH_LONG';
                const isWatchShort = b === 'WATCH_SHORT';
                const isWatch = isWatchLong || isWatchShort;
                const dirColor = isWatchLong ? 'text-primary' : isWatchShort ? 'text-secondary' : 'text-orange-400';
                const dirBgColor = isWatchLong ? 'bg-primary/10 border-primary/20' : isWatchShort ? 'bg-secondary/10 border-secondary/20' : 'bg-orange-400/10 border-orange-400/20';
                const dirLabel = isWatchLong ? 'LONG' : isWatchShort ? 'SHORT' : b;
                const addedAt = item.watchlistAddedAt || item.timestamp;

                return (
                  <div key={item.id} className={`rounded-lg border overflow-hidden ${dirBgColor}`}>
                    {/* Header */}
                    <div className="p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge className={`font-mono-terminal text-[9px] px-2 py-0.5 border-0 ${isWatchLong ? 'bg-primary/15 text-primary' : 'bg-secondary/15 text-secondary'}`}>
                            {dirLabel}
                          </Badge>
                          <span className="font-mono-terminal text-[10px] text-muted-foreground">
                            {item.strategy}
                          </span>
                          {item.timeframesAnalyzed && item.timeframesAnalyzed.length > 1 && (
                            <span className="flex items-center gap-0.5 text-[8px] text-accent font-mono-terminal">
                              <Clock size={8} />
                              {item.timeframesAnalyzed.join('>')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-mono-terminal text-muted-foreground/60">
                            {getTimeSince(addedAt)}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromWatchlist(item.id);
                            }}
                            className="p-1 rounded hover:bg-background/30 transition-colors"
                          >
                            <Trash2 size={12} className="text-muted-foreground/50 hover:text-secondary" />
                          </button>
                        </div>
                      </div>

                      {/* Context */}
                      <p className="text-[11px] text-muted-foreground mb-2">
                        {item.context || `${item.strategy} · ${item.timeframe}`}
                      </p>

                      {/* Probability */}
                      {item.probability && (
                        <div className="flex items-center gap-1 mb-2">
                          <span className="text-[9px] font-mono-terminal text-muted-foreground/60">PROBABILITY:</span>
                          <span className={`text-[10px] font-mono-terminal font-bold ${dirColor}`}>
                            {item.probability}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Conditional Triggers */}
                    {item.conditionalTriggers && item.conditionalTriggers.length > 0 && (
                      <div className="px-3 pb-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <AlertTriangle size={10} className={dirColor} />
                          <span className={`font-mono-terminal text-[8px] tracking-widest uppercase ${dirColor}`}>
                            TRIGGERS TO VALIDATE
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {item.conditionalTriggers.map((trigger, i) => (
                            <div key={i} className="flex gap-2 items-start">
                              <span className={`font-mono-terminal text-[10px] mt-0.5 shrink-0 ${dirColor}`}>{i + 1}.</span>
                              <p className="text-[11px] text-muted-foreground leading-relaxed">{trigger}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex gap-1 px-3 pb-3">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="flex-1 h-8 text-[9px] font-mono-terminal text-accent hover:bg-accent/10 border border-accent/20"
                        onClick={() => handleReAnalyze(item)}
                      >
                        <ChevronRight size={12} className="mr-1" /> VIEW ANALYSIS
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="flex-1 h-8 text-[9px] font-mono-terminal text-orange-400 hover:bg-orange-400/10 border border-orange-400/20"
                        onClick={() => {
                          // Naviguer vers le terminal en mode input pour re-analyser
                          setActiveTab('terminal');
                          setTerminalState('input');
                        }}
                      >
                        <RefreshCw size={12} className="mr-1" /> RE-ANALYZE
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Resolved Watches (trades taken from watchlist) */}
          {resolvedWatches.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Clock size={12} className="text-muted-foreground/50" />
                <span className="font-mono-terminal text-[9px] text-muted-foreground/50 tracking-widest">
                  RESOLVED ({resolvedWatches.length})
                </span>
              </div>

              {resolvedWatches.map((item) => {
                const b = item.bias.toUpperCase();
                const isWatchLong = b === 'WATCH_LONG';
                const hasResult = !!item.tradeResult;

                return (
                  <div key={item.id} className="bg-card/50 rounded-lg border border-border/50 overflow-hidden opacity-60">
                    <button
                      onClick={() => loadFromHistory(item.id)}
                      className="w-full flex items-center gap-3 p-3 text-left hover:opacity-80 transition-opacity"
                    >
                      <Badge className={`font-mono-terminal text-[9px] px-2 py-0.5 border-0 shrink-0 ${
                        isWatchLong ? 'bg-primary/10 text-primary/70' : 'bg-secondary/10 text-secondary/70'
                      }`}>
                        {isWatchLong ? 'LONG' : 'SHORT'}
                      </Badge>

                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] text-muted-foreground/70 truncate">
                          {item.context || `${item.strategy} · ${item.timeframe}`}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasResult && (
                          <Badge className={`font-mono-terminal text-[8px] px-1.5 py-0 border-0 ${
                            item.tradeResult === 'win' ? 'bg-primary/15 text-primary' :
                            item.tradeResult === 'loss' ? 'bg-secondary/15 text-secondary' :
                            'bg-yellow-500/15 text-yellow-500'
                          }`}>
                            {item.tradeResult === 'win' ? 'W' : item.tradeResult === 'loss' ? 'L' : 'BE'}
                          </Badge>
                        )}
                        {!hasResult && (
                          <Badge className="font-mono-terminal text-[8px] px-1.5 py-0 border-0 bg-amber-500/15 text-amber-500">
                            OPEN
                          </Badge>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFromWatchlist(item.id);
                          }}
                          className="p-1 rounded hover:bg-muted transition-colors"
                        >
                          <Trash2 size={10} className="text-muted-foreground/40" />
                        </button>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
