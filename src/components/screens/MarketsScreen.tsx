import { TrendingUp, TrendingDown, Loader2, ArrowLeft } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';
import { fetchBinanceTicker, TickerData } from '@/lib/binance';

const TRACKED_PAIRS = [
  'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT',
  'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT'
];

interface MarketTicker {
  pair: string;
  symbol: string; // raw symbol like BTCUSDT
  price: string;
  change: string;
  up: boolean;
}

function TradingViewChart({ symbol, onBack }: { symbol: string; onBack: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    containerRef.current.innerHTML = '';

    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    script.type = 'text/javascript';
    script.async = true;
    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol: `BINANCE:${symbol}`,
      interval: "60",
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      backgroundColor: "rgba(10, 10, 10, 1)",
      gridColor: "rgba(255, 255, 255, 0.04)",
      hide_top_toolbar: false,
      hide_legend: false,
      allow_symbol_change: false,
      save_image: false,
      calendar: false,
      hide_volume: false,
      support_host: "https://www.tradingview.com",
    });

    containerRef.current.appendChild(script);
  }, [symbol]);

  return (
    <div className="flex flex-col h-[calc(100vh-80px)]">
      <div className="flex items-center gap-3 p-3 border-b border-border">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-accent transition-colors"
        >
          <ArrowLeft size={16} />
          <span className="font-mono-terminal text-[10px] uppercase tracking-widest">Back</span>
        </button>
        <span className="font-mono-terminal text-xs font-bold text-foreground tracking-wider">
          {symbol.replace('USDT', '/USDT')}
        </span>
      </div>
      <div className="flex-1 min-h-0">
        <div
          ref={containerRef}
          className="tradingview-widget-container w-full h-full"
        />
      </div>
    </div>
  );
}

export function MarketsScreen() {
  const [tickers, setTickers] = useState<MarketTicker[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);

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

            let formattedPrice = priceVal.toLocaleString('en-US', {
              minimumFractionDigits: priceVal < 1 ? 4 : 2,
              maximumFractionDigits: priceVal < 1 ? 6 : 2
            });

            return {
              pair: t.symbol.replace('USDT', '/USD'),
              symbol: t.symbol,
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
    const interval = setInterval(loadPrices, 5000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  if (selectedSymbol) {
    return <TradingViewChart symbol={selectedSymbol} onBack={() => setSelectedSymbol(null)} />;
  }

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
              onClick={() => setSelectedSymbol(t.symbol)}
              className={`bg-card rounded-lg border p-3 transition-colors cursor-pointer active:scale-[0.97] ${t.up
                  ? 'border-primary/20 hover:border-primary/40'
                  : 'border-secondary/20 hover:border-secondary/40'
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
