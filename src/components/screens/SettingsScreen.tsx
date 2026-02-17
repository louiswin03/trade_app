import { Zap, Trash2, Cpu, User, Download, Palette, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useTradingStore } from '@/store/useTradingStore';
import { useState } from 'react';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function SettingsScreen() {
  const {
    hapticFeedback, setHapticFeedback,
    streamResponses, setStreamResponses,
    analysisStyle, setAnalysisStyle,
    clearHistory, history,
  } = useTradingStore();

  const [confirmClear, setConfirmClear] = useState(false);
  const [theme, setTheme] = useState('cyan'); // Mock state

  const handleExportHistory = () => {
    const jsonString = `data:text/json;chatset=utf-8,${encodeURIComponent(
      JSON.stringify(history, null, 2)
    )}`;
    const link = document.createElement("a");
    link.href = jsonString;
    link.download = `trade-insight-history-${new Date().toISOString().split('T')[0]}.json`;

    link.click();
  };

  return (
    <div className="flex flex-col gap-6 p-4 pb-20">
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-mono-terminal text-sm font-bold tracking-widest text-foreground">
          SYSTEM PREFERENCES
        </h2>
        <Badge variant="outline" className="font-mono-terminal text-[9px] border-accent text-accent">
          v1.2.1-beta
        </Badge>
      </div>

      {/* Section 1: Interface & Experience */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <div className="p-3 bg-muted/30 border-b border-border flex items-center gap-2">
          <Palette size={14} className="text-accent" />
          <span className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
            Interface
          </span>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-mono-terminal text-xs text-foreground font-semibold">Theme Accent</span>
              <span className="text-[10px] text-muted-foreground">Customize terminal glow color</span>
            </div>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger className="h-8 w-[120px] bg-muted border-border font-mono-terminal text-[10px]">
                <SelectValue placeholder="Select Color" />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                <SelectItem value="cyan">Cyan (Default)</SelectItem>
                <SelectItem value="purple">Cyber Purple</SelectItem>
                <SelectItem value="orange">Terminal Amber</SelectItem>
                <SelectItem value="green">Matrix Green</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator className="bg-border/50" />

          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-mono-terminal text-xs text-foreground font-semibold">Haptic Feedback</span>
              <span className="text-[10px] text-muted-foreground">Vibrate on interactions (Mobile)</span>
            </div>
            <Switch checked={hapticFeedback} onCheckedChange={setHapticFeedback} />
          </div>
        </div>
      </div>

      {/* Section 2: Trading Intelligence */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <div className="p-3 bg-muted/30 border-b border-border flex items-center gap-2">
          <Cpu size={14} className="text-accent" />
          <span className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
            Intelligence
          </span>
        </div>
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-mono-terminal text-xs text-foreground font-semibold">Analysis Style</span>
              <span className="text-[10px] text-muted-foreground">Bias logic preferences</span>
            </div>
            <Select value={analysisStyle} onValueChange={(v: any) => setAnalysisStyle(v)}>
              <SelectTrigger className="h-8 w-[160px] bg-muted border-border font-mono-terminal text-[10px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-card border-border">
                <SelectItem value="balanced">
                  <div className="flex items-center gap-2">
                    <Activity size={10} /> Balanced
                  </div>
                </SelectItem>
                <SelectItem value="high-winrate">🛡 High Win Rate</SelectItem>
                <SelectItem value="high-rr">🚀 High R:R Ratio</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator className="bg-border/50" />

          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-mono-terminal text-xs text-foreground font-semibold">Stream AI Thinking</span>
              <span className="text-[10px] text-muted-foreground">Show reasoning token by token</span>
            </div>
            <Switch checked={streamResponses} onCheckedChange={setStreamResponses} />
          </div>
        </div>
      </div>

      {/* Section 3: Data Management */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <div className="p-3 bg-muted/30 border-b border-border flex items-center gap-2">
          <User size={14} className="text-accent" />
          <span className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
            Data Management
          </span>
        </div>

        <div className="p-4 space-y-3">
          <Button
            variant="ghost"
            onClick={handleExportHistory}
            disabled={history.length === 0}
            className="w-full justify-start font-mono-terminal text-xs h-9 hover:bg-muted"
          >
            <Download size={14} className="mr-2 text-primary" />
            Export Analysis History (JSON)
          </Button>

          <Separator className="bg-border/50" />

          {!confirmClear ? (
            <Button
              variant="ghost"
              onClick={() => setConfirmClear(true)}
              disabled={history.length === 0}
              className="w-full justify-start font-mono-terminal text-xs h-9 text-secondary hover:text-secondary hover:bg-secondary/10"
            >
              <Trash2 size={14} className="mr-2" />
              Clear All Data ({history.length} records)
            </Button>
          ) : (
            <div className="flex gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmClear(false)}
                className="flex-1 font-mono-terminal text-[10px] border-border text-muted-foreground"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => { clearHistory(); setConfirmClear(false); }}
                className="flex-1 font-mono-terminal text-[10px] bg-secondary text-secondary-foreground hover:bg-secondary/90"
              >
                Confirm Delete
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="text-center mt-4 opacity-50">
        <p className="font-mono-terminal text-[9px] text-muted-foreground">
          TRADE INSIGHT TERMINAL<br />
          BUILD 2026.02.16
        </p>
      </div>
    </div>
  );
}
