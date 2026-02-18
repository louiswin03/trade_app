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
    bias: { type: SchemaType.STRING, enum: ["BULLISH", "BEARISH", "WATCH_LONG", "WATCH_SHORT", "NEUTRAL"] },
    entry: { type: SchemaType.STRING, description: "price as string with $ prefix, or — if NEUTRAL/WATCH" },
    sl: { type: SchemaType.STRING, description: "stop loss price as string with $ prefix, or — if NEUTRAL/WATCH" },
    tp: { type: SchemaType.STRING, description: "take profit price as string with $ prefix, or — if NEUTRAL/WATCH" },
    rr: { type: SchemaType.STRING, description: "risk:reward ratio as string like 1:3.2, or — if NEUTRAL/WATCH" },
    reasoning: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "array of reasoning strings, one per analysis step. Minimum 6 entries."
    },
    probability: { type: SchemaType.STRING, description: "percentage as string like 72%" },
    conditionalTriggers: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: "When WATCH_LONG or WATCH_SHORT: specific conditions that would validate the trade. Each string describes one trigger. Empty array if BULLISH, BEARISH, or NEUTRAL."
    },
  },
  required: ["bias", "entry", "sl", "tp", "rr", "reasoning", "probability", "conditionalTriggers"],
} as any;

export interface ChartAnalysis {
  bias: "BULLISH" | "BEARISH" | "WATCH_LONG" | "WATCH_SHORT" | "NEUTRAL";
  entry: string;
  sl: string;
  tp: string;
  rr: string;
  reasoning: string[];
  probability: string;
  conditionalTriggers?: string[];
}

// 3. Fonction principale d'analyse
export async function analyzeChart(
  files: File[], // Changed from single File to File[]
  strategy: string,
  timeframe: string,
  marketContext: string,
  livePrice?: string | null,
  customInstruction?: string,
  analysisStyle: 'balanced' | 'high-winrate' | 'high-rr' = 'balanced',
  perImageTimeframes?: string[] // Multi-TF : un timeframe par image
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
      temperature: 0.2,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
      responseSchema: responseSchema,
    },
  });

  const specificInstructions = customInstruction || STRATEGY_INSTRUCTIONS[strategy.toLowerCase()] || "";

  let styleInstruction = "";
  if (analysisStyle === 'high-winrate') {
    styleInstruction = `ANALYSIS STYLE: HIGH WIN RATE MODE
    - Require AT LEAST 4 out of 6 confluence factors to align before giving a directional bias.
    - If only 3 factors align (even with derivatives), output NEUTRAL with conditional triggers.
    - Probability must be >70% to give BULLISH or BEARISH.
    - Exception: If derivatives show EXTREME signal (funding > 0.03%) + 2 other factors, give directional call.`;
  } else if (analysisStyle === 'high-rr') {
    styleInstruction = `ANALYSIS STYLE: HIGH RISK:REWARD MODE
    - Focus on entries where SL is tight (close to invalidation) and TP is far (next major level).
    - Accept 3 factors if R:R > 1:3.
    - Derivatives-driven setups often have excellent R:R — weight them heavily.
    - Probability can be as low as 50% if R:R is 1:4+.`;
  } else {
    styleInstruction = `ANALYSIS STYLE: BALANCED MODE
    - Require AT LEAST 3 out of 6 confluence factors for a directional bias.
    - Strong derivatives signal (extreme funding + confirming OI) counts as 2 factors.
    - Balance probability and R:R. Target minimum 1:1.5 R:R with >55% probability.
    - Do NOT be overly cautious — if the data tells a clear story, give the call.`;
  }

  // Déterminer si c'est une analyse multi-timeframe
  const uniqueTimeframes = perImageTimeframes ? [...new Set(perImageTimeframes)] : [];
  const isMultiTF = uniqueTimeframes.length > 1;

  const multiTfBlock = isMultiTF
    ? `\nMULTI-TIMEFRAME ANALYSIS PROTOCOL:
You are receiving ${files.length} chart images at different timeframes:
${perImageTimeframes!.map((tf, i) => `- Image ${i + 1}: ${tf.toUpperCase()} timeframe`).join('\n')}

EXECUTE TOP-DOWN ANALYSIS:
1. Start with the HIGHEST timeframe image — identify the macro trend, key weekly/daily levels, and overall market structure.
2. Move to each lower timeframe IN ORDER — confirm or invalidate the higher-TF bias. Look for confluence.
3. Use the LOWEST timeframe for precise entry/SL/TP levels.
4. If higher TF is bullish but lower TF shows a pullback, this may be a LONG entry opportunity (buy the dip in an uptrend).
5. If higher TF conflicts with lower TF, weight the higher TF more heavily (70/30 rule).
6. Your reasoning array MUST include a dedicated entry for EACH timeframe analyzed, stating what you observe on that specific chart.\n`
    : `\nYou are receiving ${files.length} image(s). If multiple images, they may show different indicators or views of the same timeframe.\n`;

  const prompt = `${ANALYSIS_PERSONA}

TASK: Analyze the provided trading chart screenshot(s) (${files.length} image(s)).${multiTfBlock}
PARAMETERS:
- Strategy: ${strategy}
- ${isMultiTF ? `Timeframes: ${uniqueTimeframes.join(' → ')}` : `Timeframe being analyzed: ${timeframe}`}
- Market Context from user: ${marketContext}
${livePrice ? `- CURRENT LIVE PRICE: $${livePrice} — Use this to determine exactly where price is relative to the levels you identify on the chart. This is more accurate than guessing from the chart visually.` : ''}

${styleInstruction}

STRATEGY-SPECIFIC RULES (${strategy}):
${specificInstructions || 'No specific strategy rules. Use the general analysis framework.'}

ANALYSIS CHECKLIST (EXECUTE EACH STEP):
${COMMON_ANALYSIS_STEPS}

OUTPUT RULES:
- Your "reasoning" array MUST contain one entry per analysis step (structure, levels, candles, momentum, sentiment, timing, verdict). Minimum 6 entries.
- Each reasoning entry should state WHAT YOU SEE on the chart, not generic statements.
- BAD reasoning example: "Price looks bullish" — too vague, tells nothing.
- GOOD reasoning example: "Structure: Price formed a Higher Low at $94,200 after bouncing off the 4h 50 EMA, maintaining the HH/HL sequence from the $91,500 low."

YOU HAVE 5 POSSIBLE BIAS VALUES. CHOOSE THE RIGHT ONE:

1. **BULLISH** = Trade NOW. All conditions met for a LONG. Provide entry/SL/TP. conditionalTriggers = [].
2. **BEARISH** = Trade NOW. All conditions met for a SHORT. Provide entry/SL/TP. conditionalTriggers = [].
3. **WATCH_LONG** = Setup is forming for a LONG but NOT yet validated. One or two conditions are missing. Set entry/SL/TP to "—". Provide conditionalTriggers with the EXACT conditions needed.
4. **WATCH_SHORT** = Setup is forming for a SHORT but NOT yet validated. One or two conditions are missing. Set entry/SL/TP to "—". Provide conditionalTriggers with the EXACT conditions needed.
5. **NEUTRAL** = No direction detected AT ALL. No setup forming. Nothing to watch. Set entry/SL/TP to "—". conditionalTriggers = [].

★ KEY DISTINCTION — WATCH vs NEUTRAL:
- If you can see a DIRECTION (e.g., funding is positive, liquidity is below, structure is weakening) but the trade isn't ready yet → use WATCH_SHORT or WATCH_LONG. This tells the user "I see something, stay alert."
- If there is genuinely NO direction and NO setup forming (price is mid-range, no edge, choppy) → use NEUTRAL. This tells the user "nothing to do here."
- NEVER use NEUTRAL if you have a directional opinion. Use WATCH instead.

WATCH_LONG / WATCH_SHORT RULES:
- Set entry to "—", sl to "—", tp to "—", rr to "—".
- The "conditionalTriggers" array MUST contain 1-3 specific, actionable scenarios with precise prices:
  GOOD: "If price retests $68,200 resistance and forms a bearish engulfing, enter SHORT at $68,100, SL $68,500, TP $67,000 (1:2.75 R:R)"
  GOOD: "If OI drops 10%+ from current levels while price holds $67,000, the liquidation flush is done → LONG at $67,100, SL $66,500, TP $68,500"
  BAD: "Watch for a better setup" — too vague, useless.
- Probability = how close the setup is to triggering (40% = needs several things, 55% = almost there).

BULLISH / BEARISH RULES:
- Entry, SL, and TP MUST reference specific price levels visible on the chart or from the live price.
- These levels must be actionable — the user should be able to place the trade immediately.
- conditionalTriggers = [] (empty array).
- IMPORTANT: If you see extreme derivatives data (high funding + rising OI + liquidity heatmap alignment), DO NOT downgrade to WATCH. This IS the signal. Give the directional call.

NEUTRAL RULES:
- Set entry to "—", sl to "—", tp to "—", rr to "—".
- conditionalTriggers = [] (empty array — nothing to watch).
- Only use when the chart is genuinely directionless with no edge visible anywhere.

- Respond ONLY with valid JSON matching the schema.`;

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

    // Parsing logic remains similar but I need to adapt to new generateContent signature which I just changed in the block above
    // Actually the generateContent signature takes ...args. The previous code was using `options` object `contents`.
    // The simpler usage is model.generateContent([prompt, ...images]).
    // I will revert to the object format to be safe with the SDK, or use the array if confidently supported.
    // The previous code used: contents: [{ role: "user", parts: ... }]
    // I will stick to that structure but adding the style instruction.

    const text = result.response.text();
    console.log("Gemini Raw Response:", text); // Debugging

    // Nettoyer le markdown résiduel éventuel (même avec application/json, ça arrive parfois)
    const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();

    const data = JSON.parse(cleanText);
    return data as ChartAnalysis;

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
