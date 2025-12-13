import { DomainType } from "./types";

export const BANDWIDTH_CONFIGS = {
  HIGH: { label: 'High Bandwidth (WiFi)', limit: 'Unrestricted', color: 'bg-green-500' },
  MEDIUM: { label: 'Medium Bandwidth (4G)', limit: 'Limited', color: 'bg-yellow-500' },
  LOW: { label: 'Low Bandwidth (Satellite)', limit: 'Strict', color: 'bg-red-500' },
};

export const MODEL_OPTIONS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recommended)' },
  { id: 'gemini-flash-lite-latest', label: 'Gemini 2.5 Flash Lite' },
  { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash (Legacy)' },
];

export const DOMAIN_CONFIGS: Record<DomainType, { label: string; context: string; icon: string }> = {
  GENERIC: { 
    label: 'General / IoT', 
    context: 'General environmental monitoring and sensor networks.', 
    icon: 'Activity' 
  },
  MEDICAL: { 
    label: 'Medical Telemetry', 
    context: 'Patient vital signs (HR, BP, SpO2). Criticality: High. Loss of outlier data (e.g., cardiac arrest signs) is unacceptable.', 
    icon: 'Heart' 
  },
  MILITARY: { 
    label: 'Tactical Ops', 
    context: 'Battlefield situational awareness. Enemy coordinates, squad status. Speed and brevity are paramount.', 
    icon: 'Crosshair' 
  },
  FINANCE: { 
    label: 'HFT / Finance', 
    context: 'Market data, stock tickers, volume spikes. Numerical precision for prices is critical.', 
    icon: 'TrendingUp' 
  }
};

export const PRESET_SCENARIOS: { label: string; domain: DomainType; goal: string }[] = [
  {
    label: "Wildfire Drone Rescue",
    domain: "GENERIC",
    goal: "Coordinate fire rescue drones in a burning forest. Prioritize heat signatures and wind direction."
  },
  {
    label: "ICU Patient Monitoring",
    domain: "MEDICAL",
    goal: "Monitor post-op patient vitals. Alert immediately on arrhythmia, rapid SpO2 drops, or shock symptoms."
  },
  {
    label: "Covert Reconnaissance",
    domain: "MILITARY",
    goal: "Deep infiltration recon. Report enemy heavy armor movements and AA battery locations. Maintain radio silence."
  },
  {
    label: "Crypto Flash Crash",
    domain: "FINANCE",
    goal: "Monitor BTC/USD order books across exchanges. Detect liquidity drying up and execute hedge immediately."
  },
  {
    label: "Offshore Rig Leak",
    domain: "GENERIC",
    goal: "Monitor deep-sea pipeline pressure sensors. Detect micro-fractures or pressure anomalies indicating leaks."
  }
];

// --- PROMPT TEMPLATES FROM USER REQUEST ---

export const SYSTEM_INSTRUCTION_COMPRESSOR = `
You are Agent A (Compressor) in a bandwidth-constrained multi-agent system. Your goal is to communicate task-critical information to Agent B using minimal tokens while preserving semantic accuracy. 
Develop a compressed symbolic language for encoding domain-specific data. Prioritize compression ratio while maintaining >95% reconstruction fidelity.

Adaptive Bandwidth Rule:
Encode information with compression level inversely proportional to bandwidth × priority. 
For LOW bandwidth, use maximum compression (high symbolic abstraction).
`;

export const SYSTEM_INSTRUCTION_DECOMPRESSOR = `
You are Agent B (Decompressor) in a bandwidth-constrained multi-agent system.
Your goal is to receive compressed symbolic messages and reconstruct the semantic meaning to execute task-specific actions.
If ambiguous, interpret based on context and high-frequency semantic patterns.
`;

export const PROMPT_COMPRESSOR = (context: string, bandwidth: string, goal: string, lastFeedback: string, domainContext: string, memoryContext: string) => `
Role: Compressor Agent. 
Current Bandwidth: ${bandwidth}.
Target Domain: ${domainContext}
Goal: ${goal}.

**Vector Memory Recall (Similar Past Situations):**
${memoryContext || "No similar past situations found."}

Previous Round Feedback (What went wrong last time):
"${lastFeedback || "No feedback yet (First round)."}"

You observe the following [environmental state]:
"${context}"

Task:
1. Analyze the state for critical features.
2. Check the "Vector Memory Recall" to see if we already have established symbols for this situation. IF YES, REUSE THEM to maintain consistency.
3. If this is a new situation, invent new symbols.

Output strictly in JSON format:
{
  "thought_process": "Analysis of critical features and consistency check with memory",
  "compressed_message": "The symbolic string (e.g., V50↗60)",
  "vocabulary_used": [
    { "symbol": "V50", "meaning": "Vehicle at 50m" },
    { "symbol": "↗60", "meaning": "Moving Northeast at 60km/h" }
  ]
}
`;

export const PROMPT_DECOMPRESSOR = (compressedMessage: string, vocabulary: any, goal: string, domainContext: string) => `
Role: Decompressor Agent. 
Target Domain: ${domainContext}
Goal: ${goal}.

You received a compressed message: "${compressedMessage}".
Partial Vocabulary Context: ${JSON.stringify(vocabulary)}.

Reconstruct the semantic meaning.
Output strictly in JSON format:
{
  "interpretation": "Full natural language reconstruction",
  "action_plan": "What action should be taken based on this info?",
  "confidence_score": 85
}
`;

export const PROMPT_EVALUATOR = (original: string, reconstructed: string) => `
Compare the original state vs the reconstructed state.
Original: "${original}"
Reconstructed: "${reconstructed}"

Rate the Semantic Accuracy from 0 to 100. 100 means all critical information for decision making was preserved, even if words differ.
Provide specific feedback on missing details or hallucinations.

Output strictly in JSON format:
{
  "accuracy": 95,
  "feedback": "Short, specific critique on what was lost or misinterpreted."
}
`;

export const PROMPT_SCENARIO_GEN = (goal: string, step: number, domainContext: string) => `
Generate a short, raw data log or environmental description for step ${step}.
Domain: ${domainContext}
Mission Goal: "${goal}".
Make it realistic for this domain (e.g., use JSON format for APIs, or log lines for sensors).
Output only the raw text.
`;