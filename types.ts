export interface AgentConfig {
  role: 'COMPRESSOR' | 'DECOMPRESSOR';
  name: string;
  bandwidth: 'HIGH' | 'MEDIUM' | 'LOW';
}

export type DomainType = 'GENERIC' | 'MEDICAL' | 'MILITARY' | 'FINANCE';

export interface SimulationStep {
  id: string;
  timestamp: number;
  rawInput: string;
  compressedData: string;
  decompressedOutput: string;
  compressionRatio: number;
  reconstructionAccuracy: number; // 0-100
  usedVocabulary: Record<string, string>;
  feedback: string;
}

export interface ChartDataPoint {
  step: number;
  ratio: number;
  accuracy: number;
  vocabSize: number;
}

export type SimulationStatus = 'IDLE' | 'RUNNING' | 'PAUSED' | 'ERROR';