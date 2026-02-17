import { Ghost, ChevronRight, Loader2 } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';
import { Badge } from '@/components/ui/badge';
import { useEffect, useState } from 'react';

export function HistoryJournal() {
  const { history, fetchHistory, loadFromHistory } = useTradingStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory().finally(() => setLoading(false));
  }, [fetchHistory]);

  return (
    <div className="flex flex-col gap-4 p-4 pb-20">
      <h2 className="font-mono-terminal text-sm font-bold tracking-widest text-foreground mb-1">
        HISTORY JOURNAL
      </h2>

      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <Loader2 size={24} className="animate-spin mb-3 text-accent" />
          <p className="font-mono-terminal text-xs tracking-wider">LOADING LOGS...</p>
        </div>
      ) : history.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[50vh] text-muted-foreground">
          <Ghost size={40} className="mb-3 opacity-30" />
          <p className="font-mono-terminal text-xs tracking-wider">NO LOGS FOUND</p>
          <p className="text-[10px] text-muted-foreground/60 mt-1">Run an analysis to populate the journal</p>
        </div>
      ) : (
        <div className="space-y-2">
          {history.map((item) => {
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
              : isWatchLong
                ? '👁 LONG'
                : isWatchShort
                  ? '👁 SHORT'
                  : isBullish
                    ? 'LONG'
                    : 'SHORT';

            return (
              <button
                key={item.id}
                onClick={() => loadFromHistory(item.id)}
                className="w-full flex items-center gap-3 bg-card rounded-lg border border-border p-3 text-left hover:border-accent/40 transition-colors"
              >
                {/* Badge */}
                <Badge
                  className={`font-mono-terminal text-[9px] px-2 py-0.5 border-0 shrink-0 ${badgeClass}`}
                >
                  {badgeLabel}
                </Badge>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-terminal text-xs text-foreground">{time}</span>
                    <span className="text-[10px] text-muted-foreground">{date}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {item.context || `${item.strategy} · ${item.timeframe}`}
                  </p>
                </div>

                {/* Chevron */}
                <ChevronRight size={16} className="text-muted-foreground shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
