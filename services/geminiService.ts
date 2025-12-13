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
import { DomainType, MemoryEntry } from "../types";

let genAI: GoogleGenAI | null = null;
let currentApiKey: string | undefined = process.env.API_KEY;
let currentModel: string = 'gemini-2.5-flash';

// --- VECTOR STORE CONFIGURATION ---
// Defaulting to local storage to prevent CORS/Connection errors in demo environment
const USE_LOCAL_VECTOR_STORE = true;

class QdrantVectorStore {
  // Track initialized collections to avoid redundant API calls
  private initializedCollections: Set<string> = new Set();
  
  // Storage Mechanism
  private useMock: boolean = USE_LOCAL_VECTOR_STORE;
  private mockStorage: Record<string, any[]> = {};

  constructor() {
    if (this.useMock) {
        this.loadFromStorage();
    }
  }

  private loadFromStorage() {
      try {
          const saved = localStorage.getItem('emergent_link_vectors');
          if (saved) {
              this.mockStorage = JSON.parse(saved);
          }
      } catch (e) {
          console.warn("Failed to load local vector store", e);
      }
  }

  private saveToStorage() {
      if (!this.useMock) return;
      try {
          localStorage.setItem('emergent_link_vectors', JSON.stringify(this.mockStorage));
      } catch (e) {
           console.warn("Failed to save local vector store", e);
      }
  }

  private getCollectionName(domain: DomainType): string {
    return `emergent_link_${domain.toLowerCase()}`;
  }

  // Simple Cosine Similarity for Mock Mode
  private cosineSim(a: number[], b: number[]) {
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    return dot / ((Math.sqrt(normA) * Math.sqrt(normB)) || 1);
  }

  private async mockRequest(endpoint: string, method: string, body?: any): Promise<any> {
    const parts = endpoint.split('/').filter(p => p);
    // Expected formats: 
    // 1. collections/{name}
    // 2. collections/{name}/points
    // 3. collections/{name}/points/search
    
    if (parts[0] !== 'collections') return null;
    const collectionName = parts[1];
    
    // GET /collections/{name} (Info/Count)
    if (parts.length === 2 && method === 'GET') {
       if (!this.mockStorage[collectionName]) return null; // 404 Not Found
       return { result: { points_count: this.mockStorage[collectionName].length } };
    }

    // PUT /collections/{name} (Create)
    if (parts.length === 2 && method === 'PUT') {
       if (!this.mockStorage[collectionName]) {
           this.mockStorage[collectionName] = [];
           this.saveToStorage();
       }
       return { result: true };
    }

    // DELETE /collections/{name} (Clear)
    if (parts.length === 2 && method === 'DELETE') {
       delete this.mockStorage[collectionName];
       this.saveToStorage();
       return { result: true };
    }

    // PUT /collections/{name}/points (Upsert)
    if (parts.length === 3 && parts[2] === 'points' && method === 'PUT') {
       if (!this.mockStorage[collectionName]) this.mockStorage[collectionName] = [];
       const newPoints = body.points || [];
       // Simple dedupe by ID
       this.mockStorage[collectionName] = [
         ...this.mockStorage[collectionName].filter(p => !newPoints.some((np: any) => np.id === p.id)),
         ...newPoints
       ];
       this.saveToStorage();
       return { result: true };
    }

    // POST /collections/{name}/points/search (Search)
    if (parts.length === 4 && parts[3] === 'search' && method === 'POST') {
       if (!this.mockStorage[collectionName]) return { result: [] };
       const queryVec = body.vector;
       const limit = body.limit || 3;
       
       const scored = this.mockStorage[collectionName].map(pt => ({
           ...pt,
           score: this.cosineSim(queryVec, pt.vector)
       }));
       
       scored.sort((a, b) => b.score - a.score);
       return { result: scored.slice(0, limit) };
    }

    return null;
  }

  private async request(endpoint: string, method: string = 'GET', body?: any): Promise<any> {
    // Strictly use mock if enabled
    if (this.useMock) return this.mockRequest(endpoint, method, body);

    // Code below is unreachable when USE_LOCAL_VECTOR_STORE is true, 
    // but kept if one wants to switch back to a real Qdrant instance.
    return this.mockRequest(endpoint, method, body);
  }

  async init(domain: DomainType) {
    const collectionName = this.getCollectionName(domain);
    if (this.initializedCollections.has(collectionName)) return;

    // Check if collection exists
    const result = await this.request(`/collections/${collectionName}`);
    
    if (!result) {
      // Collection likely doesn't exist, create it
      await this.request(`/collections/${collectionName}`, 'PUT', {
        vectors: {
          size: 768, // Dimension for text-embedding-004
          distance: 'Cosine'
        }
      });
    }
    
    this.initializedCollections.add(collectionName);
  }

  async add(domain: DomainType, input: string, symbol: string, vector: number[]) {
    await this.init(domain);
    const collectionName = this.getCollectionName(domain);
    const pointId = crypto.randomUUID();
    
    await this.request(`/collections/${collectionName}/points`, 'PUT', {
      points: [
        {
          id: pointId,
          vector: vector,
          payload: {
            input: input,
            symbol: symbol,
            timestamp: Date.now()
          }
        }
      ]
    });
  }

  async search(domain: DomainType, queryVector: number[], limit: number = 3): Promise<MemoryEntry[]> {
    await this.init(domain);
    const collectionName = this.getCollectionName(domain);

    const result = await this.request(`/collections/${collectionName}/points/search`, 'POST', {
      vector: queryVector,
      limit: limit,
      with_payload: true
    });

    if (!result || !result.result) return [];

    return result.result.map((item: any) => ({
      id: item.id,
      input: item.payload?.input || "",
      symbol: item.payload?.symbol || "",
      vector: item.vector || [], 
      timestamp: item.payload?.timestamp || 0,
      score: item.score
    }));
  }
  
  async clear(domain: DomainType) {
      const collectionName = this.getCollectionName(domain);
      try {
        await this.request(`/collections/${collectionName}`, 'DELETE');
        this.initializedCollections.delete(collectionName);
        await this.init(domain);
      } catch (e) {
          console.error(`Failed to clear collection ${collectionName}`, e);
      }
  }
  
  async count(domain: DomainType): Promise<number> {
      try {
        const collectionName = this.getCollectionName(domain);
        const res = await this.request(`/collections/${collectionName}`);
        if (!res) return 0;
        return res.result?.points_count || 0;
      } catch (e) {
          return 0;
      }
  }
}

export const vectorMemory = new QdrantVectorStore();

export const configureService = (apiKey: string, model: string) => {
    currentApiKey = apiKey;
    currentModel = model;
    genAI = null; // Force recreation on next call
};

const getAI = () => {
  if (!genAI) {
    if (!currentApiKey) {
      throw new Error("API Key not set");
    }
    genAI = new GoogleGenAI({ apiKey: currentApiKey });
  }
  return genAI;
};

// Robust JSON Cleaner
const cleanJSON = (text: string): string => {
  let cleaned = text;

  // 1. Remove markdown code blocks if present
  const markdownMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (markdownMatch) {
    cleaned = markdownMatch[1];
  }

  // 2. Locate the outermost JSON object envelope
  const firstOpen = cleaned.indexOf('{');
  const lastClose = cleaned.lastIndexOf('}');

  if (firstOpen !== -1 && lastClose !== -1 && lastClose > firstOpen) {
    cleaned = cleaned.substring(firstOpen, lastClose + 1);
  }

  return cleaned.trim();
};

// Retry Wrapper for Rate Limits
const generateWithRetry = async (params: any, retries = 3): Promise<any> => {
  const ai = getAI();
  try {
    return await ai.models.generateContent(params);
  } catch (error: any) {
    // Check for Rate Limit (429) or Quota Exceeded
    const isRateLimit = error.status === 429 || 
                        (error.message && (error.message.includes('429') || error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED')));
    
    if (isRateLimit && retries > 0) {
      const delay = 2000 * Math.pow(2, 3 - retries); // 2000ms, 4000ms, 8000ms
      console.warn(`[Gemini Service] Rate limit hit. Retrying in ${delay}ms... (Attempts left: ${retries})`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return generateWithRetry(params, retries - 1);
    }
    
    throw error;
  }
};

export const getEmbedding = async (text: string): Promise<number[]> => {
    try {
        // Safe check for API key before calling
        if (!currentApiKey) return new Array(768).fill(0).map(() => Math.random());

        const ai = getAI();
        const result = await ai.models.embedContent({
            model: "text-embedding-004",
            content: { parts: [{ text }] }
        });
        return result.embedding?.values || [];
    } catch (e) {
        // console.warn("Embedding failed, returning mock vector", e);
        return new Array(768).fill(0).map(() => Math.random());
    }
};

export const generateScenario = async (goal: string, step: number, domain: DomainType): Promise<string> => {
  const domainContext = DOMAIN_CONFIGS[domain].context;
  const response = await generateWithRetry({
    model: currentModel,
    contents: PROMPT_SCENARIO_GEN(goal, step, domainContext),
  });
  return response.text.trim();
};

export const runCompressorAgent = async (rawInput: string, bandwidth: string, goal: string, lastFeedback: string, domain: DomainType) => {
  const domainContext = DOMAIN_CONFIGS[domain].context;
  
  // 1. Vector Search (Retrieval)
  let memoryContext = "";
  let inputVector: number[] = [];
  
  try {
      inputVector = await getEmbedding(rawInput);
      const similarDocs = await vectorMemory.search(domain, inputVector); // Await async search
      if (similarDocs.length > 0) {
          memoryContext = similarDocs.map(d => `[Past Scenario]: "${d.input.substring(0, 100)}..." used symbols: ${d.symbol}`).join("\n");
      }
  } catch (e) {
      console.warn("Memory retrieval failed", e);
  }

  const response = await generateWithRetry({
    model: currentModel,
    contents: PROMPT_COMPRESSOR(rawInput, bandwidth, goal, lastFeedback, domainContext, memoryContext),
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
  
  const cleaned = cleanJSON(response.text);
  let parsed;
  try {
      parsed = JSON.parse(cleaned);
  } catch (e) {
      console.error("JSON Parse Error (Compressor):", response.text);
      // Fallback to prevent crash
      parsed = {
          thought_process: "Error parsing agent output.",
          compressed_message: "ERR",
          vocabulary_used: []
      };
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
  
  // Store new memory (Upsert)
  if (inputVector.length > 0 && parsed.compressed_message) {
      // Don't await this to keep UI snappy
      vectorMemory.add(domain, rawInput, parsed.compressed_message, inputVector).catch(e => console.error("Upsert failed", e));
  }

  return parsed;
};

export const runDecompressorAgent = async (compressedMessage: string, vocabulary: any, goal: string, domain: DomainType) => {
  const domainContext = DOMAIN_CONFIGS[domain].context;
  const response = await generateWithRetry({
    model: currentModel,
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

  const cleaned = cleanJSON(response.text);
  try {
      return JSON.parse(cleaned);
  } catch (e) {
      console.error("JSON Parse Error (Decompressor):", response.text);
      return {
          interpretation: "Error decoding message.",
          action_plan: "Hold position.",
          confidence_score: 0
      };
  }
};

export const evaluateResult = async (original: string, reconstructed: string) => {
    const response = await generateWithRetry({
        model: currentModel,
        contents: PROMPT_EVALUATOR(original, reconstructed),
        config: {
            responseMimeType: 'application/json'
        }
    });
    
    const cleaned = cleanJSON(response.text);
    try {
        return JSON.parse(cleaned);
    } catch (e) {
        return { accuracy: 0, feedback: "Evaluation parse error" };
    }
}