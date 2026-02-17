import { Terminal, Wifi, WifiOff, Database } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';

export function Header() {
  const apiConnected = useTradingStore((s) => s.apiConnected);

  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/80 backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <Terminal size={18} className="text-accent" />
        <span className="font-mono-terminal text-sm font-bold tracking-wider text-foreground">
          TRADE LENS <span className="text-muted-foreground text-xs">v2.5</span>
        </span>
      </div>
      <div className="flex items-center gap-3">
        {/* API Docker status */}
        <div className="flex items-center gap-1" title={apiConnected ? 'Docker API connected — data is persisted' : 'Docker API offline — data in memory only'}>
          <Database size={10} className={apiConnected ? 'text-primary' : 'text-muted-foreground/40'} />
          <span className={`text-[9px] font-mono-terminal uppercase tracking-wider ${apiConnected ? 'text-primary' : 'text-muted-foreground/40'}`}>
            {apiConnected ? 'DB' : 'LOCAL'}
          </span>
        </div>
        {/* General connection */}
        <div className="flex items-center gap-1.5">
          {apiConnected ? (
            <Wifi size={12} className="text-primary" />
          ) : (
            <WifiOff size={12} className="text-muted-foreground/40" />
          )}
          <span className={`text-[10px] font-mono-terminal uppercase tracking-wider ${apiConnected ? 'text-primary' : 'text-yellow-500'}`}>
            {apiConnected ? 'Connected' : 'Offline'}
          </span>
        </div>
      </div>
    </header>
  );
}
