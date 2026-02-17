import { TrendingUp, LogIn, ShieldAlert, ShieldCheck, Scale, ArrowLeft, Send, Image as ImageIcon, Loader2, X, Eye } from 'lucide-react';
import { useTradingStore } from '@/store/useTradingStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useState, useRef, useEffect } from 'react';
import { sendChatMessage } from '@/lib/gemini';
import { api } from '@/lib/api';

export function AnalysisResult() {
  const { currentAnalysis, setTerminalState, appendChatMessage } = useTradingStore();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatFiles, setChatFiles] = useState<File[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [currentAnalysis?.chatMessages, loading]);

  if (!currentAnalysis) return null;

  const bias = currentAnalysis.bias.toUpperCase();
  const isNeutral = bias === 'NEUTRAL';
  const isBullish = bias === 'BULLISH';
  const isBearish = bias === 'BEARISH';
  const isWatchLong = bias === 'WATCH_LONG';
  const isWatchShort = bias === 'WATCH_SHORT';
  const isWatch = isWatchLong || isWatchShort;
  const isDirectional = isBullish || isBearish;

  const biasColor = isNeutral ? 'text-yellow-500' : isWatch ? 'text-orange-400' : isBullish ? 'text-primary' : 'text-secondary';
  const biasGlow = isDirectional ? (isBullish ? 'glow-green' : 'glow-red') : '';
  const biasLabel = isWatchLong ? 'WATCH LONG' : isWatchShort ? 'WATCH SHORT' : bias;

  const dataPoints = [
    { icon: LogIn, label: 'ENTRY', value: currentAnalysis.entry, color: 'text-accent' },
    { icon: ShieldAlert, label: 'STOP LOSS', value: currentAnalysis.sl, color: 'text-secondary' },
    { icon: ShieldCheck, label: 'TAKE PROFIT', value: currentAnalysis.tp, color: 'text-primary' },
    { icon: Scale, label: 'R:R RATIO', value: currentAnalysis.rr, color: 'text-accent' },
  ];

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setChatFiles(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && chatFiles.length === 0) || loading) return;
    setLoading(true);

    // Convert files to base64 for storage
    const base64Images = await Promise.all(chatFiles.map(file => new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.readAsDataURL(file);
    })));

    const userMsg = {
      role: 'user' as const,
      text: input,
      images: base64Images,
      timestamp: Date.now()
    };

    appendChatMessage(currentAnalysis.id, userMsg);
    const textToSend = input;
    const filesToSend = [...chatFiles];

    setInput('');
    setChatFiles([]);

    try {
      const history = currentAnalysis.chatMessages || [];
      const responseText = await sendChatMessage(history, textToSend, filesToSend);

      const aiMsg = {
        role: 'model' as const,
        text: responseText,
        timestamp: Date.now()
      };
      appendChatMessage(currentAnalysis.id, aiMsg);
    } catch (err) {
      console.error(err);
      const errorMsg = {
        role: 'model' as const,
        text: "Sorry, I encountered an error. Please check your API key or try again.",
        timestamp: Date.now()
      };
      appendChatMessage(currentAnalysis.id, errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 pb-20">
      <Button variant="ghost" size="sm" onClick={() => setTerminalState('input')}
        className="self-start text-muted-foreground hover:text-foreground -ml-2">
        <ArrowLeft size={16} className="mr-1" /> New Analysis
      </Button>

      {/* Main Analysis Display */}
      {currentAnalysis.probability && (
        <div className="text-center">
          <span className="font-mono-terminal text-xs text-muted-foreground tracking-widest">PROBABILITY: </span>
          <span className={`font-mono-terminal text-sm font-bold ${biasColor}`}>{currentAnalysis.probability}</span>
        </div>
      )}

      <div className="text-center py-4">
        <p className="font-mono-terminal text-[10px] text-muted-foreground tracking-widest mb-1">MARKET SENTIMENT:</p>
        <h1 className={`font-mono-terminal ${isWatch ? 'text-4xl' : 'text-5xl'} font-extrabold ${biasColor} ${biasGlow}`}>
          {biasLabel}
        </h1>
        <div className="flex items-center justify-center gap-2 mt-2">
          {isNeutral ? (
            <Scale size={16} className={biasColor} />
          ) : isWatch ? (
            <Eye size={16} className={biasColor} />
          ) : (
            <TrendingUp size={16} className={biasColor} />
          )}
          <span className={`font-mono-terminal text-xs ${biasColor}`}>
            {isNeutral
              ? 'NO SETUP DETECTED'
              : isWatch
                ? `${isWatchLong ? 'LONG' : 'SHORT'} SETUP FORMING — NOT YET VALIDATED`
                : `STRONG ${isBullish ? 'BUY' : 'SELL'} SIGNAL DETECTED`}
          </span>
        </div>
      </div>

      {/* Trade levels / Watch triggers / Neutral */}
      {isDirectional ? (
        /* BULLISH / BEARISH — Show entry/SL/TP/RR cards */
        <div className="grid grid-cols-2 gap-3">
          {dataPoints.map((dp) => (
            <div key={dp.label} className="bg-card rounded-lg border border-border p-3 flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <dp.icon size={14} className={dp.color} />
                <span className="font-mono-terminal text-[10px] text-muted-foreground tracking-widest">{dp.label}</span>
              </div>
              <span className="font-mono-terminal text-lg font-bold text-foreground">{dp.value}</span>
            </div>
          ))}
        </div>
      ) : isWatch ? (
        /* WATCH_LONG / WATCH_SHORT — Show direction + conditional triggers */
        <div className="space-y-3">
          <div className={`border rounded-lg p-4 text-center ${isWatchLong ? 'bg-primary/5 border-primary/20' : 'bg-secondary/5 border-secondary/20'}`}>
            <p className={`font-mono-terminal text-xs tracking-wider uppercase mb-1 ${isWatchLong ? 'text-primary/80' : 'text-secondary/80'}`}>
              {isWatchLong ? '⟡ Long setup forming' : '⟡ Short setup forming'}
            </p>
            <p className="text-sm text-muted-foreground">
              Conditions not all met yet. Triggers below show what to watch for.
            </p>
          </div>

          {/* Conditional Triggers */}
          {currentAnalysis.conditionalTriggers && currentAnalysis.conditionalTriggers.length > 0 && (
            <div className={`border rounded-lg p-4 ${isWatchLong ? 'bg-primary/5 border-primary/15' : 'bg-secondary/5 border-secondary/15'}`}>
              <div className="flex items-center gap-2 mb-3">
                <Eye size={14} className={isWatchLong ? 'text-primary' : 'text-secondary'} />
                <span className={`font-mono-terminal text-[10px] tracking-widest uppercase ${isWatchLong ? 'text-primary' : 'text-secondary'}`}>
                  Triggers to validate
                </span>
              </div>
              <div className="space-y-3">
                {currentAnalysis.conditionalTriggers.map((trigger, i) => (
                  <div key={i} className="flex gap-2">
                    <span className={`font-mono-terminal text-xs mt-0.5 shrink-0 ${isWatchLong ? 'text-primary' : 'text-secondary'}`}>▸</span>
                    <p className="text-sm text-muted-foreground leading-relaxed">{trigger}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* NEUTRAL — Nothing to do */
        <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-4 text-center">
          <p className="font-mono-terminal text-xs text-yellow-500/80 tracking-wider uppercase mb-1">No setup detected</p>
          <p className="text-sm text-muted-foreground">
            No clear direction or edge. Nothing to watch right now.
          </p>
        </div>
      )}

      <div className="bg-card rounded-lg border border-border p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="font-mono-terminal text-xs text-muted-foreground tracking-widest uppercase">Technical Analysis Feed</span>
          <span className="font-mono-terminal text-[9px] text-accent tracking-wider animate-pulse-glow">REAL-TIME UPDATE</span>
        </div>
        <div className="space-y-3">
          {currentAnalysis.reasoning.map((reason, i) => (
            <div key={i} className="flex gap-2">
              <span className="text-accent font-mono-terminal text-xs mt-0.5 shrink-0">&gt;</span>
              <p className="text-sm text-muted-foreground leading-relaxed">{reason}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Chat Section */}
      <div className="mt-6 border-t border-border pt-6">
        <h3 className="font-mono-terminal text-sm text-accent mb-4 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-accent animate-pulse"></span>
          AI STRATEGY CHAT
          <span className="text-[10px] text-muted-foreground font-normal ml-auto">Ask about indicators, risks...</span>
        </h3>

        <div className="space-y-4 mb-4 max-h-[400px] overflow-y-auto pr-2" ref={scrollRef}>
          {(currentAnalysis.chatMessages || []).slice(2).map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] p-3 rounded-lg text-sm ${msg.role === 'user' ? 'bg-accent/10 border border-accent/20 text-foreground' : 'bg-muted border border-border text-muted-foreground'}`}>
                {/* Affiche les images : base64 (session courante) OU imageKeys (depuis Supabase Storage) */}
                {msg.images && msg.images.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.images.map((img, idx) => (
                      <img key={idx} src={`data:image/jpeg;base64,${img}`} className="h-20 rounded object-cover border border-white/10" />
                    ))}
                  </div>
                )}
                {msg.imageKeys && msg.imageKeys.length > 0 && (!msg.images || msg.images.length === 0) && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.imageKeys.map((key, idx) => (
                      <img key={idx} src={api.getImageUrl(key)} className="h-20 rounded object-cover border border-white/10" />
                    ))}
                  </div>
                )}
                <p className="whitespace-pre-wrap font-sans">{msg.text}</p>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-muted border border-border p-3 rounded-lg flex items-center gap-2">
                <Loader2 size={14} className="animate-spin text-accent" />
                <span className="text-xs font-mono-terminal">Analyzing...</span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {chatFiles.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {chatFiles.map((file, idx) => (
                <div key={idx} className="relative group shrink-0">
                  <div className="h-12 w-12 rounded bg-muted border border-border flex items-center justify-center overflow-hidden">
                    <img src={URL.createObjectURL(file)} className="h-full w-full object-cover opacity-50" />
                  </div>
                  <button
                    onClick={() => setChatFiles(prev => prev.filter((_, i) => i !== idx))}
                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5"
                  >
                    <X size={10} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input type="file" ref={fileInputRef} multiple accept="image/*" className="hidden" onChange={handleFileSelect} />
            <Button size="icon" variant="outline" className="shrink-0 border-dashed" onClick={() => fileInputRef.current?.click()}>
              <ImageIcon size={16} className="text-muted-foreground" />
            </Button>
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="Type your question..."
              className="bg-muted border-border font-mono-terminal text-sm"
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
            />
            <Button size="icon" onClick={handleSend} disabled={loading || (!input.trim() && chatFiles.length === 0)} className="shrink-0 bg-accent text-accent-foreground hover:bg-accent/90">
              <Send size={16} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
