export interface FearAndGreedData {
    value: string;
    value_classification: string;
    timestamp: string;
}

export interface NewsItem {
    id: string;
    title: string;
    url: string;
    body: string;
    source: string;
    published_on: number;
}

export async function fetchFearAndGreed(): Promise<FearAndGreedData | null> {
    try {
        const response = await fetch("https://api.alternative.me/fng/?limit=1");
        if (!response.ok) return null;
        const data = await response.json();
        return data.data[0];
    } catch (e) {
        console.error("Failed to fetch Fear & Greed", e);
        return null;
    }
}

export async function fetchTopNews(): Promise<NewsItem[]> {
    try {
        const response = await fetch("https://min-api.cryptocompare.com/data/v2/news/?lang=EN");
        if (!response.ok) return [];
        const data = await response.json();
        return data.Data.slice(0, 5); // Return top 5 news
    } catch (e) {
        console.error("Failed to fetch News", e);
        return [];
    }
}
