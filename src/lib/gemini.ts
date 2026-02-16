import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { ANALYSIS_PERSONA, STRATEGY_INSTRUCTIONS, COMMON_ANALYSIS_STEPS } from './strategies';

// 1. Convertir File en base64 (Utilitiaire interne)
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1]); // Enlever le préfixe data:image/...
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// 2. Définir le schema JSON de la réponse (IMPORTANT!)
const responseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    bias: { type: SchemaType.STRING, enum: ["BULLISH", "BEARISH", "NEUTRAL"] },
    entry: { type: SchemaType.STRING, description: "price as string with $ prefix" },
    sl: { type: SchemaType.STRING, description: "stop loss price as string with $ prefix" },
    tp: { type: SchemaType.STRING, description: "take profit price as string with $ prefix" },
    rr: { type: SchemaType.STRING, description: "risk:reward ratio as string like 1:3.2" },
    reasoning: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "array of reasoning strings explaining the analysis"
    },
    probability: { type: SchemaType.STRING, description: "percentage as string like 84%" },
  },
  required: ["bias", "entry", "sl", "tp", "rr", "reasoning", "probability"],
} as any;

export interface ChartAnalysis {
  bias: "BULLISH" | "BEARISH" | "NEUTRAL";
  entry: string;
  sl: string;
  tp: string;
  rr: string;
  reasoning: string[];
  probability: string;
}

// 3. Fonction principale d'analyse
export async function analyzeChart(
  files: File[], // Changed from single File to File[]
  strategy: string,
  timeframe: string,
  marketContext: string,
  livePrice?: string | null,
  customInstruction?: string
): Promise<ChartAnalysis> {
  // Récupérer la clé API depuis .env
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;

  if (!apiKey) {
    throw new Error("VITE_GOOGLE_API_KEY not configured in .env");
  }

  // Convertir toutes les images en base64
  const images = await Promise.all(files.map(async (file) => ({
    base64: await fileToBase64(file),
    mimeType: file.type || "image/jpeg"
  })));

  // Initialiser Gemini
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
      responseSchema: responseSchema,
    },
  });

  const specificInstructions = customInstruction || STRATEGY_INSTRUCTIONS[strategy.toLowerCase()] || "";

  const prompt = `${ANALYSIS_PERSONA}

TASK: Analyze the provided trading chart screenshots (${files.length} images provided). use all images to form a cohesive analysis.

USER PARAMETERS:
- Strategy: ${strategy} ${specificInstructions ? `(See specific instructions below)` : ''}
- Timeframe: ${timeframe}
- Market Context: ${marketContext}
${livePrice ? `- Current Live Price: ${livePrice} (Use this for precise levels)` : ''}

STRATEGY INSTRUCTIONS (${strategy}):
${specificInstructions}

ANALYSIS PROTOCOL:
${COMMON_ANALYSIS_STEPS}

IMPORTANT:
- Be critical. If the setup is bad, say it.
- Use the Current Live Price (if provided) to calibrate your visual analysis of Support/Resistance.
- Respond ONLY with valid JSON matching the exact schema provided.`;

  // Appeler l'API
  try {
    const imageParts = images.map(img => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64
      }
    }));

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            ...imageParts,
            {
              text: prompt,
            },
          ],
        },
      ],
    });

    // Parser la réponse
    const text = result.response.text();
    console.log("Gemini Raw Response:", text); // Debugging

    // Nettoyer le markdown résiduel éventuel (même avec application/json, ça arrive parfois)
    const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();

    try {
      const data = JSON.parse(cleanText);
      return data as ChartAnalysis;
    } catch (parseError) {
      console.error("JSON Parse Error:", parseError);
      console.error("Raw Text causing error:", text);
      throw new Error("Invalid JSON response from AI. Check console for details.");
    }

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
}

export interface GeminiChatMessage {
  role: 'user' | 'model';
  text: string;
  images?: string[]; // base64
}

export async function sendChatMessage(
  history: GeminiChatMessage[],
  newMessage: string,
  newFiles: File[] = []
): Promise<string> {
  const apiKey = import.meta.env.VITE_GOOGLE_API_KEY;
  if (!apiKey) throw new Error("VITE_GOOGLE_API_KEY missing");

  const genAI = new GoogleGenerativeAI(apiKey);
  // User standard model config for chat (no JSON enforcement)
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
  });

  // Convert new files
  const newImages = await Promise.all(newFiles.map(async (file) => ({
    base64: await fileToBase64(file),
    mimeType: file.type || "image/jpeg"
  })));

  // Transform history to Gemini format
  const formattedHistory = history.map(msg => {
    const parts: any[] = [{ text: msg.text }];
    if (msg.images && msg.images.length > 0) {
      msg.images.forEach(img => {
        parts.unshift({
          inlineData: {
            mimeType: "image/jpeg", // Assuming jpeg for stored history or we need to store mimeType
            data: img
          }
        });
      });
    }
    return {
      role: msg.role,
      parts: parts
    };
  });

  const chat = model.startChat({
    history: formattedHistory,
    generationConfig: {
      maxOutputTokens: 2000,
    }
  });

  // Prepare new message parts
  const newParts: any[] = [{ text: newMessage }];
  newImages.forEach(img => {
    newParts.unshift({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64
      }
    });
  });

  const result = await chat.sendMessage(newParts);
  return result.response.text();
}
