import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { CommandCenter } from "@/components/screens/CommandCenter";
import { ProcessingScreen } from "@/components/screens/ProcessingScreen";
import { AnalysisResult } from "@/components/screens/AnalysisResult";
import { HistoryJournal } from "@/components/screens/HistoryJournal";
import { MarketsScreen } from "@/components/screens/MarketsScreen";
import { SettingsScreen } from "@/components/screens/SettingsScreen";
import { WatchlistScreen } from "@/components/screens/WatchlistScreen";
import { useTradingStore } from "@/store/useTradingStore";
import { useEffect } from "react";

const queryClient = new QueryClient();

function AppContent() {
  const { activeTab, terminalState, checkApiConnection, fetchHistory, fetchStrategies } = useTradingStore();

  // Au démarrage : vérifier la connexion API Docker et charger les données
  useEffect(() => {
    checkApiConnection().then(() => {
      fetchHistory();
      fetchStrategies();
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 max-w-md mx-auto w-full overflow-y-auto">
        {activeTab === 'terminal' && (
          <>
            {terminalState === 'input' && <CommandCenter />}
            {terminalState === 'processing' && <ProcessingScreen />}
            {terminalState === 'result' && <AnalysisResult />}
          </>
        )}
        {activeTab === 'markets' && <MarketsScreen />}
        {activeTab === 'watchlist' && <WatchlistScreen />}
        {activeTab === 'history' && <HistoryJournal />}
        {activeTab === 'settings' && <SettingsScreen />}
      </main>
      <BottomNav />
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AppContent />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
