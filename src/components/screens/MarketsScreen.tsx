import { TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchBinanceTicker, TickerData } from '@/lib/binance';

const TRACKED_PAIRS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT',
  'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT'
];

interface MarketTicker {
  pair: string;
  price: string;
  change: string;
  up: boolean;
}

export function MarketsScreen() {
  const [tickers, setTickers] = useState<MarketTicker[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadPrices = async () => {
      try {
        const results = await Promise.all(
          TRACKED_PAIRS.map(s => fetchBinanceTicker(s))
        );

        if (!mounted) return;

        const validTickers = results
          .filter((t): t is TickerData => t !== null)
          .map(t => {
            const changeVal = parseFloat(t.changePercent);
            const priceVal = parseFloat(t.price);

            // Format price: remove trailing overly precise decimals for improved readability
            // but keep enough for low value coins (like DOGE)
            let formattedPrice = priceVal.toLocaleString('en-US', {
              minimumFractionDigits: priceVal < 1 ? 4 : 2,
              maximumFractionDigits: priceVal < 1 ? 6 : 2
            });

            return {
              pair: t.symbol.replace('USDT', '/USD'),
              price: `$${formattedPrice}`,
              change: `${changeVal > 0 ? '+' : ''}${changeVal.toFixed(2)}%`,
              up: changeVal >= 0
            };
          });

        if (validTickers.length > 0) setTickers(validTickers);
      } catch (e) {
        console.error("Failed to load markets", e);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadPrices();
    const interval = setInterval(loadPrices, 5000); // Update every 5 seconds

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="flex flex-col gap-4 p-4 pb-20">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-mono-terminal text-sm font-bold tracking-widest text-foreground">
          MARKET OVERVIEW
        </h2>
        <span className="font-mono-terminal text-[9px] text-accent animate-pulse-glow tracking-wider flex items-center gap-1">
          {loading ? <Loader2 className="animate-spin" size={8} /> : <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />}
          LIVE DATA
        </span>
      </div>

      {loading && tickers.length === 0 ? (
        <div className="flex justify-center py-8">
          <Loader2 className="animate-spin text-muted-foreground" size={24} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {tickers.map((t) => (
            <div
              key={t.pair}
              className={`bg-card rounded-lg border p-3 transition-colors ${t.up
                  ? 'border-primary/20 hover:border-primary/40' // Bullish: green border
                  : 'border-secondary/20 hover:border-secondary/40' // Bearish: red border
                }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono-terminal text-[10px] text-muted-foreground tracking-wider font-bold">
                  {t.pair}
                </span>
                {t.up ? (
                  <TrendingUp size={14} className="text-primary" />
                ) : (
                  <TrendingDown size={14} className="text-secondary" />
                )}
              </div>
              <p className="font-mono-terminal text-sm font-bold text-foreground overflow-hidden text-ellipsis">
                {t.price}
              </p>
              <p className={`font-mono-terminal text-[10px] font-semibold mt-1 ${t.up ? 'text-primary' : 'text-secondary'
                }`}>
                {t.change}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
