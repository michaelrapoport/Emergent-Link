import React from 'react';
import { AgentConfig } from '../types';
import { Cpu, Wifi, Activity } from 'lucide-react';

interface AgentCardProps {
  config: AgentConfig;
  currentActivity?: string;
  lastOutput?: string;
  isProcessing: boolean;
  children?: React.ReactNode;
}

const AgentCard: React.FC<AgentCardProps> = ({ config, currentActivity, lastOutput, isProcessing, children }) => {
  const isCompressor = config.role === 'COMPRESSOR';
  
  return (
    <div className={`relative flex flex-col h-full bg-slate-800/50 backdrop-blur-sm border ${isProcessing ? 'border-blue-500 shadow-lg shadow-blue-500/20' : 'border-slate-700'} rounded-xl transition-all duration-300 overflow-hidden`}>
      {/* Header */}
      <div className="bg-slate-900/80 p-4 flex items-center justify-between border-b border-slate-700 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${isCompressor ? 'bg-indigo-500/20 text-indigo-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
            <Cpu size={20} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100">{config.name}</h2>
            <p className="text-xs text-slate-400">{config.role}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
            {isProcessing && <Activity size={16} className="text-blue-400 animate-pulse" />}
            <span className={`text-[10px] px-2 py-1 rounded-full border ${isProcessing ? 'bg-blue-900/30 border-blue-500/50 text-blue-200' : 'bg-slate-800 border-slate-600 text-slate-400'}`}>
                {isProcessing ? 'ACTIVE' : 'IDLE'}
            </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 flex flex-col gap-4 overflow-y-auto min-h-0 custom-scrollbar">
        {children}
        
        {lastOutput && (
          <div className="mt-auto pt-4">
             <label className="text-[10px] uppercase font-bold text-slate-500 mb-2 block">Latest Output</label>
             <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-sm text-slate-300 break-words whitespace-pre-wrap">
                {lastOutput}
             </div>
          </div>
        )}
      </div>
      
      {/* Footer Status */}
      <div className="px-4 py-2 bg-slate-900/50 border-t border-slate-800 text-[10px] text-slate-500 flex justify-between flex-shrink-0">
        <span>ID: {Math.random().toString(36).substr(2, 6).toUpperCase()}</span>
        <span className="flex items-center gap-1"><Wifi size={10} /> {config.bandwidth}</span>
      </div>
    </div>
  );
};

export default AgentCard;