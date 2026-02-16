import { Terminal, Wifi } from 'lucide-react';

export function Header() {
  return (
    <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/80 backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <Terminal size={18} className="text-accent" />
        <span className="font-mono-terminal text-sm font-bold tracking-wider text-foreground">
          TRADE LENS <span className="text-muted-foreground text-xs">v2.4</span>
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Wifi size={12} className="text-primary" />
        <span className="text-[10px] font-mono-terminal text-primary uppercase tracking-wider">
          Connected
        </span>
      </div>
    </header>
  );
}
