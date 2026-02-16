import { Key, Vibrate, Zap, Trash2, ShieldCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { useTradingStore } from '@/store/useTradingStore';
import { useState } from 'react';

export function SettingsScreen() {
  const {
    geminiApiKey, setGeminiApiKey,
    hapticFeedback, setHapticFeedback,
    streamResponses, setStreamResponses,
    clearHistory, history,
  } = useTradingStore();

  const [showKey, setShowKey] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="flex flex-col gap-6 p-4 pb-20">
      <h2 className="font-mono-terminal text-sm font-bold tracking-widest text-foreground">
        SETTINGS
      </h2>

      {/* Section 1: API Key */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Key size={14} className="text-accent" />
          <span className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground">
            System Connection
          </span>
        </div>
        <div className="space-y-1.5">
          <label className="font-mono-terminal text-[10px] text-muted-foreground tracking-wider">
            GOOGLE GEMINI API KEY
          </label>
          <div className="flex gap-2">
            <Input
              type={showKey ? 'text' : 'password'}
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="Enter your API key..."
              className="bg-muted border-border font-mono-terminal text-sm flex-1"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowKey(!showKey)}
              className="font-mono-terminal text-[10px] border-border text-muted-foreground hover:text-foreground shrink-0"
            >
              {showKey ? 'HIDE' : 'SHOW'}
            </Button>
          </div>
          {geminiApiKey && (
            <div className="flex items-center gap-1 mt-1">
              <ShieldCheck size={10} className="text-primary" />
              <span className="font-mono-terminal text-[9px] text-primary">KEY STORED LOCALLY</span>
            </div>
          )}
        </div>
      </div>

      {/* Section 2: Preferences */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-4">
        <span className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground">
          Preferences
        </span>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Vibrate size={14} className="text-accent" />
            <span className="font-mono-terminal text-xs text-foreground">Haptic Feedback</span>
          </div>
          <Switch checked={hapticFeedback} onCheckedChange={setHapticFeedback} />
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap size={14} className="text-accent" />
            <span className="font-mono-terminal text-xs text-foreground">Stream Responses</span>
          </div>
          <Switch checked={streamResponses} onCheckedChange={setStreamResponses} />
        </div>
      </div>

      {/* Section 3: Data */}
      <div className="bg-card rounded-lg border border-border p-4 space-y-3">
        <span className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground">
          Data
        </span>
        {!confirmClear ? (
          <Button
            variant="outline"
            onClick={() => setConfirmClear(true)}
            className="w-full font-mono-terminal text-xs border-secondary/50 text-secondary hover:bg-secondary/10 hover:text-secondary"
          >
            <Trash2 size={14} className="mr-2" />
            Clear Trade History ({history.length} records)
          </Button>
        ) : (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => setConfirmClear(false)}
              className="flex-1 font-mono-terminal text-xs border-border text-muted-foreground"
            >
              Cancel
            </Button>
            <Button
              onClick={() => { clearHistory(); setConfirmClear(false); }}
              className="flex-1 font-mono-terminal text-xs bg-secondary text-secondary-foreground hover:bg-secondary/90"
            >
              Confirm Delete
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
