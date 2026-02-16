import { useEffect, useState } from 'react';

const phrases = [
  'NEURAL NET INITIALIZING...',
  'SCANNING PRICE ACTION...',
  'ANALYZING CANDLESTICK PATTERNS...',
  'PROCESSING VOLUME DATA...',
  'COMPUTING RISK PARAMETERS...',
  'GENERATING TRADE SIGNAL...',
];

const matrixChars = '01アイウエオカキクケコサシスセソタチツテト';

function MatrixColumn({ delay, speed }: { delay: number; speed: number }) {
  const chars = Array.from({ length: 20 }, () =>
    matrixChars[Math.floor(Math.random() * matrixChars.length)]
  ).join('\n');

  return (
    <div
      className="absolute font-mono-terminal text-[10px] leading-3 text-primary/30 whitespace-pre animate-matrix-fall"
      style={{
        left: `${Math.random() * 100}%`,
        animationDelay: `${delay}s`,
        animationDuration: `${speed}s`,
      }}
    >
      {chars}
    </div>
  );
}

export function ProcessingScreen() {
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIdx((p) => (p + 1) % phrases.length);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const columns = Array.from({ length: 15 }, (_, i) => (
    <MatrixColumn key={i} delay={i * 0.3} speed={2 + Math.random() * 2} />
  ));

  return (
    <div className="relative flex flex-col items-center justify-center min-h-[70vh] overflow-hidden">
      {/* Matrix rain */}
      <div className="absolute inset-0 overflow-hidden opacity-40">{columns}</div>

      {/* Radar */}
      <div className="relative w-40 h-40 mb-8">
        <div className="absolute inset-0 rounded-full border border-accent/20" />
        <div className="absolute inset-4 rounded-full border border-accent/15" />
        <div className="absolute inset-8 rounded-full border border-accent/10" />
        <div className="absolute inset-0 rounded-full overflow-hidden">
          <div
            className="absolute top-1/2 left-1/2 w-1/2 h-1 origin-left animate-radar"
            style={{
              background: 'linear-gradient(90deg, hsl(186 100% 47% / 0.8), transparent)',
            }}
          />
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-accent animate-pulse-glow" />
        </div>
      </div>

      {/* Status text */}
      <p className="relative font-mono-terminal text-sm text-accent animate-pulse-glow tracking-widest z-10">
        {phrases[phraseIdx]}
      </p>
    </div>
  );
}
