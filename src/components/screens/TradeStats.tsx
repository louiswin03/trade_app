import { Trophy, XCircle, Minus, TrendingUp, BarChart3, Target } from 'lucide-react';
import { AnalysisResult } from '@/store/useTradingStore';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';

interface TradeStatsProps {
  history: AnalysisResult[];
}

export function TradeStats({ history }: TradeStatsProps) {
  // Trades fermés uniquement
  const closedTrades = history.filter(h => h.tradeTaken && h.tradeResult);
  const wins = closedTrades.filter(h => h.tradeResult === 'win');
  const losses = closedTrades.filter(h => h.tradeResult === 'loss');
  const breakevens = closedTrades.filter(h => h.tradeResult === 'breakeven');
  const openTrades = history.filter(h => h.tradeTaken && !h.tradeResult);

  // KPIs
  const totalTrades = closedTrades.length;
  const winRate = totalTrades > 0 ? (wins.length / totalTrades * 100) : 0;
  const totalPnl = closedTrades.reduce((sum, h) => sum + (h.pnlPercent || 0), 0);
  const avgWin = wins.length > 0 ? wins.reduce((s, h) => s + (h.pnlPercent || 0), 0) / wins.length : 0;
  const avgLoss = losses.length > 0 ? Math.abs(losses.reduce((s, h) => s + (h.pnlPercent || 0), 0) / losses.length) : 0;
  const profitFactor = avgLoss > 0 ? (avgWin * wins.length) / (avgLoss * losses.length) : wins.length > 0 ? Infinity : 0;

  // Courbe equity (P&L cumulatif)
  const equityCurve = closedTrades
    .sort((a, b) => a.timestamp - b.timestamp)
    .reduce<{ index: number; cumPnl: number; date: string }[]>((acc, trade, i) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].cumPnl : 0;
      acc.push({
        index: i + 1,
        cumPnl: parseFloat((prev + (trade.pnlPercent || 0)).toFixed(2)),
        date: new Date(trade.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' }),
      });
      return acc;
    }, []);

  // Stats par stratégie
  const strategyStats = closedTrades.reduce<Record<string, { wins: number; losses: number; be: number; total: number; pnl: number }>>((acc, trade) => {
    const strat = trade.strategy || 'Unknown';
    if (!acc[strat]) acc[strat] = { wins: 0, losses: 0, be: 0, total: 0, pnl: 0 };
    acc[strat].total++;
    acc[strat].pnl += trade.pnlPercent || 0;
    if (trade.tradeResult === 'win') acc[strat].wins++;
    else if (trade.tradeResult === 'loss') acc[strat].losses++;
    else acc[strat].be++;
    return acc;
  }, {});

  const strategyChartData = Object.entries(strategyStats)
    .map(([name, stats]) => ({
      name: name.length > 10 ? name.substring(0, 10) + '...' : name,
      wins: stats.wins,
      losses: stats.losses,
      winRate: stats.total > 0 ? Math.round(stats.wins / stats.total * 100) : 0,
    }))
    .sort((a, b) => b.winRate - a.winRate);

  const bestStrategy = strategyChartData.length > 0 ? strategyChartData[0] : null;

  if (totalTrades === 0 && openTrades.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] text-muted-foreground">
        <BarChart3 size={40} className="mb-3 opacity-30" />
        <p className="font-mono-terminal text-xs tracking-wider">NO TRADE DATA</p>
        <p className="text-[10px] text-muted-foreground/60 mt-1">Mark trades as taken to see stats</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards — 2x2 grid */}
      <div className="grid grid-cols-2 gap-3">
        {/* Win Rate */}
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <Target size={12} className="text-accent" />
            <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">WIN RATE</span>
          </div>
          <span className={`font-mono-terminal text-2xl font-bold ${winRate >= 50 ? 'text-primary' : winRate > 0 ? 'text-secondary' : 'text-muted-foreground'}`}>
            {winRate.toFixed(1)}%
          </span>
        </div>

        {/* Total P&L */}
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <TrendingUp size={12} className="text-accent" />
            <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">TOTAL P&L</span>
          </div>
          <span className={`font-mono-terminal text-2xl font-bold ${totalPnl >= 0 ? 'text-primary' : 'text-secondary'}`}>
            {totalPnl > 0 ? '+' : ''}{totalPnl.toFixed(1)}%
          </span>
        </div>

        {/* Total Trades */}
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <BarChart3 size={12} className="text-accent" />
            <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">TRADES</span>
          </div>
          <span className="font-mono-terminal text-2xl font-bold text-foreground">{totalTrades}</span>
          <div className="flex gap-2 mt-0.5">
            <span className="text-[9px] font-mono-terminal text-primary">{wins.length}W</span>
            <span className="text-[9px] font-mono-terminal text-secondary">{losses.length}L</span>
            <span className="text-[9px] font-mono-terminal text-yellow-500">{breakevens.length}BE</span>
            {openTrades.length > 0 && <span className="text-[9px] font-mono-terminal text-amber-500">{openTrades.length} open</span>}
          </div>
        </div>

        {/* Profit Factor */}
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center gap-1.5 mb-1">
            <Trophy size={12} className="text-accent" />
            <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">PROFIT FACTOR</span>
          </div>
          <span className={`font-mono-terminal text-2xl font-bold ${profitFactor >= 1 ? 'text-primary' : 'text-secondary'}`}>
            {profitFactor === Infinity ? '∞' : profitFactor.toFixed(2)}
          </span>
          <div className="flex gap-2 mt-0.5">
            <span className="text-[9px] font-mono-terminal text-muted-foreground">Avg W: +{avgWin.toFixed(1)}%</span>
            <span className="text-[9px] font-mono-terminal text-muted-foreground">Avg L: -{avgLoss.toFixed(1)}%</span>
          </div>
        </div>
      </div>

      {/* Best Strategy */}
      {bestStrategy && (
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Trophy size={12} className="text-accent" />
              <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">BEST STRATEGY</span>
            </div>
            <span className="font-mono-terminal text-xs text-primary font-bold">{bestStrategy.winRate}% WR</span>
          </div>
          <p className="font-mono-terminal text-sm text-foreground mt-1">{bestStrategy.name}</p>
        </div>
      )}

      {/* Equity Curve */}
      {equityCurve.length >= 2 && (
        <div className="bg-card rounded-lg border border-border p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <TrendingUp size={12} className="text-accent" />
            <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">EQUITY CURVE</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={equityCurve}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 20%)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 9, fill: 'hsl(0 0% 55%)', fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'hsl(0 0% 20%)' }}
              />
              <YAxis
                tick={{ fontSize: 9, fill: 'hsl(0 0% 55%)', fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'hsl(0 0% 20%)' }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                contentStyle={{
                  background: 'hsl(0 0% 7%)',
                  border: '1px solid hsl(0 0% 20%)',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
                formatter={(value: number) => [`${value.toFixed(1)}%`, 'P&L']}
              />
              <defs>
                <linearGradient id="pnlGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(186 100% 47%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(186 100% 47%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="cumPnl"
                stroke="hsl(186 100% 47%)"
                strokeWidth={2}
                fill="url(#pnlGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Win/Loss by Strategy */}
      {strategyChartData.length >= 2 && (
        <div className="bg-card rounded-lg border border-border p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <BarChart3 size={12} className="text-accent" />
            <span className="font-mono-terminal text-[9px] text-muted-foreground tracking-widest">BY STRATEGY</span>
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={strategyChartData} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(0 0% 20%)" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 8, fill: 'hsl(0 0% 55%)', fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'hsl(0 0% 20%)' }}
              />
              <YAxis
                tick={{ fontSize: 9, fill: 'hsl(0 0% 55%)', fontFamily: 'JetBrains Mono, monospace' }}
                tickLine={false}
                axisLine={{ stroke: 'hsl(0 0% 20%)' }}
              />
              <Tooltip
                contentStyle={{
                  background: 'hsl(0 0% 7%)',
                  border: '1px solid hsl(0 0% 20%)',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              />
              <Bar dataKey="wins" name="Wins" fill="hsl(142 71% 45%)" radius={[2, 2, 0, 0]} />
              <Bar dataKey="losses" name="Losses" fill="hsl(0 84% 60%)" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
