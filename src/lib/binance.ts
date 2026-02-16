export async function fetchBinancePrice(symbol: string): Promise<string | null> {
    try {
        // Nettoyer le symbole (ex: BTC/USDT -> BTCUSDT)
        const cleanSymbol = symbol.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();

        const response = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${cleanSymbol}`);
        if (!response.ok) {
            // En cas d'erreur (ex: symbole invalide), on retourne null sans casser l'app
            console.warn(`Binance API Error for ${cleanSymbol}:`, response.statusText);
            return null;
        }

        const data = await response.json();
        return data.price; // Retourne le prix comme string (ex: "45000.00")
    } catch (error) {
        console.error("Failed to fetch Binance price:", error);
        return null;
    }
}

export interface TickerData {
    symbol: string;
    price: string;
    changePercent: string;
}

export async function fetchBinanceTicker(symbol: string): Promise<TickerData | null> {
    try {
        const cleanSymbol = symbol.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
        const response = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${cleanSymbol}`);

        if (!response.ok) return null;

        const data = await response.json();
        return {
            symbol: data.symbol,
            price: data.lastPrice,
            changePercent: data.priceChangePercent
        };
    } catch (error) {
        console.error(`Failed to fetch ticker for ${symbol}:`, error);
        return null;
    }
}
