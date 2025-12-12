import { GoogleGenAI, Type } from "@google/genai";
import { 
  PROMPT_COMPRESSOR, 
  PROMPT_DECOMPRESSOR, 
  PROMPT_EVALUATOR, 
  PROMPT_SCENARIO_GEN,
  SYSTEM_INSTRUCTION_COMPRESSOR,
  SYSTEM_INSTRUCTION_DECOMPRESSOR,
  DOMAIN_CONFIGS
} from "../constants";
import { DomainType } from "../types";

let genAI: GoogleGenAI | null = null;

const getAI = () => {
  if (!genAI) {
    if (!process.env.API_KEY) {
      throw new Error("API Key not found");
    }
    genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return genAI;
};

// Helper to clean JSON string if the model wraps it in markdown blocks
const cleanJSON = (text: string) => {
  const match = text.match(/```json\n([\s\S]*?)\n```/);
  if (match) return match[1];
  const match2 = text.match(/```\n([\s\S]*?)\n```/);
  if (match2) return match2[1];
  return text;
};

export const generateScenario = async (goal: string, step: number, domain: DomainType): Promise<string> => {
  const ai = getAI();
  const domainContext = DOMAIN_CONFIGS[domain].context;
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: PROMPT_SCENARIO_GEN(goal, step, domainContext),
  });
  return response.text.trim();
};

export const runCompressorAgent = async (rawInput: string, bandwidth: string, goal: string, lastFeedback: string, domain: DomainType) => {
  const ai = getAI();
  const domainContext = DOMAIN_CONFIGS[domain].context;
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: PROMPT_COMPRESSOR(rawInput, bandwidth, goal, lastFeedback, domainContext),
    config: {
        systemInstruction: SYSTEM_INSTRUCTION_COMPRESSOR,
        responseMimeType: 'application/json',
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                thought_process: { type: Type.STRING },
                compressed_message: { type: Type.STRING },
                vocabulary_used: { 
                  type: Type.ARRAY, 
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      symbol: { type: Type.STRING },
                      meaning: { type: Type.STRING }
                    },
                    required: ["symbol", "meaning"]
                  } 
                }
            },
            required: ["thought_process", "compressed_message", "vocabulary_used"]
        }
    }
  });
  
  let parsed;
  try {
      parsed = JSON.parse(response.text);
  } catch (e) {
      parsed = JSON.parse(cleanJSON(response.text));
  }

  // Transform vocabulary array back to object map for app compatibility
  if (parsed.vocabulary_used && Array.isArray(parsed.vocabulary_used)) {
      const vocabMap: Record<string, string> = {};
      parsed.vocabulary_used.forEach((item: any) => {
          if (item.symbol && item.meaning) {
              vocabMap[item.symbol] = item.meaning;
          }
      });
      parsed.vocabulary_used = vocabMap;
  } else if (!parsed.vocabulary_used) {
      parsed.vocabulary_used = {};
  }

  return parsed;
};

export const runDecompressorAgent = async (compressedMessage: string, vocabulary: any, goal: string, domain: DomainType) => {
  const ai = getAI();
  const domainContext = DOMAIN_CONFIGS[domain].context;
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: PROMPT_DECOMPRESSOR(compressedMessage, vocabulary, goal, domainContext),
    config: {
        systemInstruction: SYSTEM_INSTRUCTION_DECOMPRESSOR,
        responseMimeType: 'application/json',
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                interpretation: { type: Type.STRING },
                action_plan: { type: Type.STRING },
                confidence_score: { type: Type.NUMBER }
            }
        }
    }
  });

  try {
      return JSON.parse(response.text);
  } catch (e) {
      return JSON.parse(cleanJSON(response.text));
  }
};

export const evaluateResult = async (original: string, reconstructed: string) => {
    const ai = getAI();
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: PROMPT_EVALUATOR(original, reconstructed),
        config: {
            responseMimeType: 'application/json'
        }
    });
    
    try {
        return JSON.parse(cleanJSON(response.text));
    } catch (e) {
        return { accuracy: 0, feedback: "Evaluation parse error" };
    }
}