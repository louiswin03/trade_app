import { Ghost, ChevronRight, Loader2, Trophy, XCircle, Minus, Clock } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEffect, useState } from 'react';
import { TradeStats } from './TradeStats';

type BiasFilter = 'all' | 'bullish' | 'bearish' | 'watch' | 'neutral';
type ResultFilter = 'all' | 'win' | 'loss' | 'breakeven' | 'open' | 'not_taken';

export function HistoryJournal() {
  const { history, fetchHistory, loadFromHistory, updateTradeRecord } = useTradingStore();
  const [loading, setLoading] = useState(true);
  const [biasFilter, setBiasFilter] = useState<BiasFilter>('all');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');

  useEffect(() => {
    fetchHistory().finally(() => setLoading(false));
  }, [fetchHistory]);

  // Filtrer l'historique
  const filteredHistory = history.filter(item => {
    // Filtre par biais
    if (biasFilter !== 'all') {
      const b = item.bias.toUpperCase();
      if (biasFilter === 'bullish' && b !== 'BULLISH') return false;
      if (biasFilter === 'bearish' && b !== 'BEARISH') return false;
      if (biasFilter === 'watch' && b !== 'WATCH_LONG' && b !== 'WATCH_SHORT') return false;
      if (biasFilter === 'neutral' && b !== 'NEUTRAL') return false;
    }
    // Filtre par résultat
    if (resultFilter !== 'all') {
      if (resultFilter === 'win' && item.tradeResult !== 'win') return false;
      if (resultFilter === 'loss' && item.tradeResult !== 'loss') return false;
      if (resultFilter === 'breakeven' && item.tradeResult !== 'breakeven') return false;
      if (resultFilter === 'open' && !(item.tradeTaken && !item.tradeResult)) return false;
      if (resultFilter === 'not_taken' && item.tradeTaken) return false;
    }
    return true;
  });

  return (
    <div className="flex flex-col gap-4 p-4 pb-20">
      <h2 className="font-mono-terminal text-sm font-bold tracking-widest text-foreground mb-1">
        TRADE JOURNAL
      </h2>

      <Tabs defaultValue="journal" className="w-full">
        <TabsList className="w-full grid grid-cols-2 bg-muted/30 h-8">
          <TabsTrigger value="journal" className="font-mono-terminal text-[10px] tracking-wider">JOURNAL</TabsTrigger>
          <TabsTrigger value="stats" className="font-mono-terminal text-[10px] tracking-wider">STATISTICS</TabsTrigger>
        </TabsList>

        <TabsContent value="journal" className="mt-4">
          {/* Filters */}
          <div className="space-y-2 mb-4">
            {/* Bias filter */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              {([['all', 'All'], ['bullish', 'Long'], ['bearish', 'Short'], ['watch', 'Watch'], ['neutral', 'Neutral']] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setBiasFilter(key)}
                  className={`px-2.5 py-1 rounded-full text-[9px] font-mono-terminal whitespace-nowrap transition-colors ${
                    biasFilter === key ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {/* Result filter */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              {([['all', 'All'], ['win', 'W'], ['loss', 'L'], ['breakeven', 'BE'], ['open', 'Open'], ['not_taken', 'Skipped']] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setResultFilter(key)}
                  className={`px-2.5 py-1 rounded-full text-[9px] font-mono-terminal whitespace-nowrap transition-colors ${
                    resultFilter === key ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center min-h-[40vh] text-muted-foreground">
              <Loader2 size={24} className="animate-spin mb-3 text-accent" />
              <p className="font-mono-terminal text-xs tracking-wider">LOADING LOGS...</p>
            </div>
          ) : filteredHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center min-h-[40vh] text-muted-foreground">
              <Ghost size={40} className="mb-3 opacity-30" />
              <p className="font-mono-terminal text-xs tracking-wider">NO LOGS FOUND</p>
              <p className="text-[10px] text-muted-foreground/60 mt-1">
                {history.length > 0 ? 'No results match your filters' : 'Run an analysis to populate the journal'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredHistory.map((item) => {
                const b = item.bias.toUpperCase();
                const isBullish = b === 'BULLISH';
                const isBearish = b === 'BEARISH';
                const isWatchLong = b === 'WATCH_LONG';
                const isWatchShort = b === 'WATCH_SHORT';
                const isWatch = isWatchLong || isWatchShort;
                const isNeutral = b === 'NEUTRAL';
                const time = new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const date = new Date(item.timestamp).toLocaleDateString();

                const badgeClass = isNeutral
                  ? 'bg-yellow-500/15 text-yellow-500'
                  : isWatch
                    ? 'bg-orange-400/15 text-orange-400'
                    : isBullish
                      ? 'bg-primary/15 text-primary'
                      : 'bg-secondary/15 text-secondary';

                const badgeLabel = isNeutral
                  ? 'NEUTRAL'
                  : isWatchLong ? 'LONG' : isWatchShort ? 'SHORT' : isBullish ? 'LONG' : 'SHORT';

                // Trade result display
                const hasResult = !!item.tradeResult;
                const isOpen = item.tradeTaken && !item.tradeResult;

                return (
                  <div key={item.id} className="bg-card rounded-lg border border-border overflow-hidden">
                    <button
                      onClick={() => loadFromHistory(item.id)}
                      className="w-full flex items-center gap-3 p-3 text-left hover:bg-muted/20 transition-colors"
                    >
                      {/* Bias Badge */}
                      <Badge className={`font-mono-terminal text-[9px] px-2 py-0.5 border-0 shrink-0 ${badgeClass}`}>
                        {badgeLabel}
                      </Badge>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-terminal text-xs text-foreground">{time}</span>
                          <span className="text-[10px] text-muted-foreground">{date}</span>
                          {/* Multi-TF indicator */}
                          {item.timeframesAnalyzed && item.timeframesAnalyzed.length > 1 && (
                            <span className="flex items-center gap-0.5 text-[8px] text-accent font-mono-terminal">
                              <Clock size={8} />
                              {item.timeframesAnalyzed.join('>')}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {item.context || `${item.strategy} · ${item.timeframe}`}
                        </p>
                      </div>

                      {/* Trade result badge + P&L */}
                      <div className="flex items-center gap-2 shrink-0">
                        {hasResult && (
                          <div className="flex items-center gap-1">
                            {item.pnlPercent != null && (
                              <span className={`font-mono-terminal text-[10px] font-bold ${item.pnlPercent >= 0 ? 'text-primary' : 'text-secondary'}`}>
                                {item.pnlPercent > 0 ? '+' : ''}{item.pnlPercent}%
                              </span>
                            )}
                            <Badge className={`font-mono-terminal text-[8px] px-1.5 py-0 border-0 ${
                              item.tradeResult === 'win' ? 'bg-primary/15 text-primary' :
                              item.tradeResult === 'loss' ? 'bg-secondary/15 text-secondary' :
                              'bg-yellow-500/15 text-yellow-500'
                            }`}>
                              {item.tradeResult === 'win' ? 'W' : item.tradeResult === 'loss' ? 'L' : 'BE'}
                            </Badge>
                          </div>
                        )}
                        {isOpen && (
                          <Badge className="font-mono-terminal text-[8px] px-1.5 py-0 border-0 bg-amber-500/15 text-amber-500">
                            OPEN
                          </Badge>
                        )}
                        <ChevronRight size={16} className="text-muted-foreground" />
                      </div>
                    </button>

                    {/* Quick close buttons for open trades */}
                    {isOpen && (
                      <div className="flex gap-1 px-3 pb-2" onClick={e => e.stopPropagation()}>
                        <Button size="sm" variant="ghost" className="h-6 px-2 text-[9px] font-mono-terminal text-primary hover:bg-primary/10"
                          onClick={() => updateTradeRecord(item.id, { tradeResult: 'win', closedAt: Date.now() })}>
                          <Trophy size={10} className="mr-1" /> WIN
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 px-2 text-[9px] font-mono-terminal text-secondary hover:bg-secondary/10"
                          onClick={() => updateTradeRecord(item.id, { tradeResult: 'loss', closedAt: Date.now() })}>
                          <XCircle size={10} className="mr-1" /> LOSS
                        </Button>
                        <Button size="sm" variant="ghost" className="h-6 px-2 text-[9px] font-mono-terminal text-yellow-500 hover:bg-yellow-500/10"
                          onClick={() => updateTradeRecord(item.id, { tradeResult: 'breakeven', closedAt: Date.now() })}>
                          <Minus size={10} className="mr-1" /> BE
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="stats" className="mt-4">
          <TradeStats history={history} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
