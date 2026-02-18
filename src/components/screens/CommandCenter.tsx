import { fetchBinancePrice } from '@/lib/binance';
import { fetchFearAndGreed, fetchTopNews, FearAndGreedData, NewsItem } from '@/lib/marketContext';
import { useState, useCallback, useRef, useEffect } from 'react';
import { Upload, Crosshair, Clock, Search, Newspaper, Gauge, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useTradingStore } from '@/store/useTradingStore';
import { analyzeChart } from '@/lib/gemini';

export function CommandCenter() {
  const {
    setTerminalState, setCurrentAnalysis, saveToHistory,
    customStrategies, addCustomStrategy, removeCustomStrategy,
    analysisStyle, fetchStrategies, checkApiConnection,
  } = useTradingStore();

  const [images, setImages] = useState<{ base64: string; mimeType: string; preview: string; file: File; timeframe: string }[]>([]);
  const [strategy, setStrategy] = useState('');
  const [timeframe, setTimeframe] = useState('');
  const [symbol, setSymbol] = useState('');
  const [context, setContext] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  // Custom Strategy Dialog State
  const [newStrategyOpen, setNewStrategyOpen] = useState(false);
  const [newStratName, setNewStratName] = useState('');
  const [newStratPrompt, setNewStratPrompt] = useState('');

  // Market Data State
  const [fng, setFng] = useState<FearAndGreedData | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);

  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Fetch Market Data on mount
    fetchFearAndGreed().then(setFng);
    fetchTopNews().then(setNews);
    // Check Supabase connection and fetch strategies
    checkApiConnection().then(() => fetchStrategies());
  }, []);

  const processFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      setImages(prev => [...prev, { base64, mimeType: file.type, preview: result, file, timeframe: '' }]);
    };
    reader.readAsDataURL(file);
  }, []);

  useEffect(() => {
    const handler = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) processFile(file);
        }
      }
    };
    window.addEventListener('paste', handler);
    return () => window.removeEventListener('paste', handler);
  }, [processFile]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith('image/')) processFile(file);
  }, [processFile]);

  const handleSaveStrategy = () => {
    if (!newStratName.trim() || !newStratPrompt.trim()) return;
    addCustomStrategy({
      id: crypto.randomUUID(),
      name: newStratName.trim(),
      instruction: newStratPrompt.trim()
    });
    setNewStratName('');
    setNewStratPrompt('');
    setNewStrategyOpen(false);
  };

  const handleExecute = async () => {
    if (images.length === 0) return;
    setError('');

    if (!import.meta.env.VITE_GOOGLE_API_KEY) {
      const storeKey = useTradingStore.getState().geminiApiKey;
      if (!storeKey) {
        setError('⚠ No API key configured in .env or Settings.');
        return;
      }
    }

    setTerminalState('processing');

    // Fetch live price if symbol is provided
    let livePrice: string | null = null;
    if (symbol) {
      try {
        livePrice = await fetchBinancePrice(symbol);
        console.log('Fetched Price:', livePrice);
      } catch {
        // ignore
      }
    }

    // Build Context String
    let enhancedContext = context;

    if (fng) {
      enhancedContext += `\n\n[MARKET SENTIMENT]\nFear & Greed Index: ${fng.value} (${fng.value_classification})`;
    }

    if (news.length > 0) {
      enhancedContext += `\n\n[TOP NEWS HEADLINES]`;
      news.slice(0, 3).forEach(n => {
        enhancedContext += `\n- ${n.title} (Source: ${n.source})`;
      });
    }

    // Check for Custom Strategy
    const customStrat = (customStrategies || []).find(s => s.id === strategy);
    const customInstruction = customStrat ? customStrat.instruction : undefined;

    // Multi-TF : résoudre le timeframe effectif de chaque image et trier top-down
    const TF_ORDER: Record<string, number> = { '1w': 7, '1d': 6, '4h': 5, '1h': 4, '15m': 3, '5m': 2, '1m': 1 };
    const resolvedImages = images.map(img => ({
      ...img,
      effectiveTf: img.timeframe || timeframe || 'unknown'
    }));
    const sortedImages = [...resolvedImages].sort(
      (a, b) => (TF_ORDER[b.effectiveTf] || 0) - (TF_ORDER[a.effectiveTf] || 0)
    );
    const perImageTimeframes = sortedImages.map(i => i.effectiveTf);
    const uniqueTfs = [...new Set(perImageTimeframes)];
    const isMultiTF = uniqueTfs.length > 1;

    try {
      const res = await analyzeChart(
        sortedImages.map(i => i.file),
        customStrat ? customStrat.name : strategy,
        timeframe,
        enhancedContext,
        livePrice,
        customInstruction,
        analysisStyle,
        isMultiTF ? perImageTimeframes : undefined
      );

      const tfLabel = isMultiTF ? uniqueTfs.join(' > ') : timeframe;
      const initialUserMsg: any = {
        role: 'user',
        text: `Analyze this chart.\nStrategy: ${customStrat ? customStrat.name : strategy}\nTimeframe: ${tfLabel}\nContext: ${enhancedContext}\n${livePrice ? `Live Price: ${livePrice}` : ''}`,
        images: sortedImages.map(i => i.base64),
        timestamp: Date.now()
      };

      const initialAiMsg: any = {
        role: 'model',
        text: JSON.stringify(res, null, 2),
        timestamp: Date.now() + 1
      };

      const analysis = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        ...res,
        context: `${symbol ? `[${symbol} @ ${livePrice || 'N/A'}] ` : ''}${enhancedContext}`.trim(),
        strategy: customStrat ? customStrat.name : strategy,
        timeframe,
        timeframesAnalyzed: isMultiTF ? uniqueTfs : undefined,
        chatMessages: [initialUserMsg, initialAiMsg]
      };
      setCurrentAnalysis(analysis);
      // Passe les fichiers image pour upload vers Supabase Storage
      await saveToHistory(analysis, sortedImages.map(i => i.file));
      setTerminalState('result');
    } catch (err: any) {
      console.error('Analysis failed:', err);
      setError(err?.message || 'Analysis failed');
      setTerminalState('input');
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 pb-20">
      {/* Upload zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className={`relative flex flex-col items-center justify-center min-h-[180px] rounded-lg border-2 border-dashed cursor-pointer transition-all ${dragOver
          ? 'border-accent bg-accent/5 border-glow-cyan'
          : images.length > 0
            ? 'border-primary/50 border-glow-green'
            : 'border-border hover:border-accent/50'
          }`}
      >
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              Array.from(e.target.files).forEach(file => processFile(file));
            }
          }} />

        {images.length > 0 ? (
          <div className="flex flex-wrap gap-2 p-2 justify-center w-full">
            {images.map((img, idx) => (
              <div key={idx} className="relative group flex flex-col items-center gap-1">
                <div className="relative">
                  <img src={img.preview} alt={`Chart ${idx}`} className="h-[100px] w-auto rounded object-contain border border-border" />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setImages(prev => prev.filter((_, i) => i !== idx));
                    }}
                    className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 size={10} />
                  </button>
                  {idx === 0 && <span className="absolute bottom-0 left-0 bg-accent text-[8px] text-accent-foreground px-1 rounded-bl">MAIN</span>}
                </div>
                {/* Per-image TF selector */}
                <div onClick={(e) => e.stopPropagation()}>
                  <Select
                    value={img.timeframe || ''}
                    onValueChange={(v) => setImages(prev => prev.map((im, i) => i === idx ? { ...im, timeframe: v } : im))}
                  >
                    <SelectTrigger className="h-5 w-[56px] text-[8px] font-mono-terminal bg-card/90 border-border px-1">
                      <SelectValue placeholder="TF?" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border">
                      <SelectItem value="1m">1m</SelectItem>
                      <SelectItem value="5m">5m</SelectItem>
                      <SelectItem value="15m">15m</SelectItem>
                      <SelectItem value="1h">1H</SelectItem>
                      <SelectItem value="4h">4H</SelectItem>
                      <SelectItem value="1d">1D</SelectItem>
                      <SelectItem value="1w">1W</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}
            {/* Small Plus button to add more easily without clearing */}
            <div className="flex items-center justify-center h-[100px] w-[80px] bg-muted/20 border border-dashed border-muted-foreground/30 rounded hover:bg-muted/40 transition-colors">
              <Plus size={20} className="text-muted-foreground" />
            </div>
          </div>
        ) : (
          <>
            <Upload size={32} className="text-muted-foreground mb-2" />
            <p className="font-mono-terminal text-xs text-muted-foreground text-center">
              DROP CHARTS / PASTE (Ctrl+V)<br />
              <span className="text-[10px] opacity-70">Multiple images supported</span>
            </p>
          </>
        )}
      </div>

      {/* Market Sentiment & News Badge */}
      {(fng || news.length > 0) && (
        <div className="flex flex-col gap-2 p-3 rounded-md border border-border bg-card/50">
          {fng && (
            <div className="flex items-center gap-2 text-xs font-mono-terminal">
              <Gauge size={14} className="text-accent" />
              <span className="text-muted-foreground">SENTIMENT:</span>
              <span className={`${parseInt(fng.value) > 60 ? 'text-green-500' : parseInt(fng.value) < 40 ? 'text-red-500' : 'text-yellow-500'}`}>
                {fng.value} - {fng.value_classification}
              </span>
            </div>
          )}
          {news.length > 0 && (
            <div className="flex flex-col gap-1 text-xs font-mono-terminal">
              <div className="flex items-center gap-2">
                <Newspaper size={14} className="text-accent" />
                <span className="text-muted-foreground">TOP NEWS:</span>
              </div>
              <div className="pl-6 space-y-1">
                {news.slice(0, 2).map(n => (
                  <a key={n.id} href={n.url} target="_blank" rel="noopener noreferrer" className="block truncate hover:text-accent transition-colors" title={n.title}>
                    • {n.title}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Symbol */}
      <div className="space-y-1.5">
        <label className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          <Search size={12} className="text-accent" /> Symbol (Optional)
        </label>
        <Input
          value={symbol}
          onChange={(e) => setSymbol(e.target.value.toUpperCase())}
          placeholder="e.g. BTCUSDT"
          className="bg-muted border-border font-mono-terminal text-sm uppercase placeholder:normal-case"
        />
      </div>

      {/* Strategy */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <Crosshair size={12} className="text-accent" /> Strategy
          </label>
          <Dialog open={newStrategyOpen} onOpenChange={setNewStrategyOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm" className="h-5 px-2 text-[10px] text-accent hover:text-accent hover:bg-accent/10">
                <Plus size={12} className="mr-1" /> NEW
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle className="font-mono-terminal text-accent">Create Custom Strategy</DialogTitle>
                <DialogDescription>Define your own analysis persona and rules.</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-4">
                <div className="space-y-1">
                  <Label className="text-xs">Strategy Name</Label>
                  <Input placeholder="e.g. ICT Silver Bullet" value={newStratName} onChange={e => setNewStratName(e.target.value)} className="bg-muted border-border font-mono-terminal text-sm" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Prompt Instructions</Label>
                  <Textarea placeholder="Describe exactly what the AI should look for..." value={newStratPrompt} onChange={e => setNewStratPrompt(e.target.value)} className="bg-muted border-border font-mono-terminal text-sm min-h-[120px]" />
                </div>
              </div>
              <Button onClick={handleSaveStrategy} className="bg-accent text-accent-foreground hover:bg-accent/90">Save Strategy</Button>
            </DialogContent>
          </Dialog>
        </div>
        <Select value={strategy} onValueChange={setStrategy}>
          <SelectTrigger className="bg-muted border-border font-mono-terminal text-sm">
            <SelectValue placeholder="Select strategy..." />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="scalping">Scalping</SelectItem>
            <SelectItem value="day-trading">Day Trading</SelectItem>
            <SelectItem value="swing">Swing Trading</SelectItem>
            <SelectItem value="position">Position Trading</SelectItem>
            <SelectItem value="breakout">Breakout</SelectItem>
            <SelectItem value="reversal">Reversal</SelectItem>
            <SelectItem value="liquidation_reversal">Liquidation / Funding Squeeze</SelectItem>
            {(customStrategies || []).length > 0 && <div className="h-px bg-border my-1" />}
            {(customStrategies || []).map(s => (
              <div key={s.id} className="relative group">
                <SelectItem value={s.id} className="cursor-pointer">{s.name}</SelectItem>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-50 cursor-pointer p-1"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeCustomStrategy(s.id);
                    if (strategy === s.id) setStrategy('');
                  }}>
                  <Trash2 size={12} className="text-muted-foreground hover:text-red-500" />
                </div>
              </div>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Timeframe */}
      <div className="space-y-1.5">
        <label className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          <Clock size={12} className="text-accent" /> Primary Timeframe
        </label>
        <Select value={timeframe} onValueChange={setTimeframe}>
          <SelectTrigger className="bg-muted border-border font-mono-terminal text-sm">
            <SelectValue placeholder="Select timeframe..." />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="1m">1 Minute</SelectItem>
            <SelectItem value="5m">5 Minutes</SelectItem>
            <SelectItem value="15m">15 Minutes</SelectItem>
            <SelectItem value="1h">1 Hour</SelectItem>
            <SelectItem value="4h">4 Hours</SelectItem>
            <SelectItem value="1d">Daily</SelectItem>
            <SelectItem value="1w">Weekly</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Market Context */}
      <div className="space-y-1.5">
        <label className="font-mono-terminal text-[10px] uppercase tracking-widest text-muted-foreground">Market Context</label>
        <Textarea value={context} onChange={(e) => setContext(e.target.value)}
          placeholder="BTC/USDT approaching key resistance..."
          className="bg-muted border-border font-mono-terminal text-sm min-h-[80px] resize-none placeholder:text-muted-foreground/50" />
      </div>

      {error && (
        <p className="font-mono-terminal text-xs text-secondary">{error}</p>
      )}

      {/* Execute */}
      <Button onClick={handleExecute} disabled={images.length === 0}
        className="w-full h-12 font-mono-terminal text-sm font-bold uppercase tracking-widest bg-accent text-accent-foreground hover:bg-accent/90 border-glow-cyan disabled:opacity-40">
        ⟐ Execute AI Analysis
      </Button>
    </div>
  );
}
