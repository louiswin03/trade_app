import { Terminal, BarChart3, History, Settings, Eye } from 'lucide-react';
import { useTradingStore, type Tab } from '@/store/useTradingStore';

const navItems: { icon: typeof Terminal; label: string; tab: Tab }[] = [
  { icon: Terminal, label: 'Terminal', tab: 'terminal' },
  { icon: BarChart3, label: 'Markets', tab: 'markets' },
  { icon: Eye, label: 'Watch', tab: 'watchlist' },
  { icon: History, label: 'History', tab: 'history' },
  { icon: Settings, label: 'Settings', tab: 'settings' },
];

export function BottomNav() {
  const { activeTab, setActiveTab } = useTradingStore();

  return (
    <nav className="fixed bottom-0 left-0 right-0 border-t border-border bg-card/95 backdrop-blur-sm z-50">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto">
        {navItems.map((item) => (
          <button
            key={item.tab}
            onClick={() => setActiveTab(item.tab)}
            className={`flex flex-col items-center gap-1 px-3 py-2 transition-colors ${
              activeTab === item.tab
                ? 'text-accent glow-cyan'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <item.icon size={20} />
            <span className="text-[10px] font-mono-terminal uppercase tracking-wider">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
