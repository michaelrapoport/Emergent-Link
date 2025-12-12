import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Activity, Network, ArrowRight, Zap, RefreshCw, Download, Database, Send, DollarSign, Layers, Bookmark } from 'lucide-react';
import { SimulationStep, SimulationStatus, ChartDataPoint, DomainType } from './types';
import { generateScenario, runCompressorAgent, runDecompressorAgent, evaluateResult } from './services/geminiService';
import MetricsChart from './components/MetricsChart';
import AgentCard from './components/AgentCard';
import { BANDWIDTH_CONFIGS, DOMAIN_CONFIGS, PRESET_SCENARIOS } from './constants';

const App: React.FC = () => {
  // State
  const [goal, setGoal] = useState("Coordinate fire rescue drones in a burning forest. Prioritize heat signatures and wind direction.");
  const [status, setStatus] = useState<SimulationStatus>('IDLE');
  const [bandwidth, setBandwidth] = useState<keyof typeof BANDWIDTH_CONFIGS>('LOW');
  const [domain, setDomain] = useState<DomainType>('GENERIC');
  const [manualInput, setManualInput] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<string>("Wildfire Drone Rescue");
  
  const [steps, setSteps] = useState<SimulationStep[]>([]);
  const [currentStepProcessing, setCurrentStepProcessing] = useState<string>('');
  
  // Real-time Visuals
  const [lastRawInput, setLastRawInput] = useState<string>('');
  const [lastCompressed, setLastCompressed] = useState<string>('');
  const [lastDecompressed, setLastDecompressed] = useState<string>('');
  const [lastThought, setLastThought] = useState<string>('');
  const [lastAction, setLastAction] = useState<string>('');
  const [currentVocab, setCurrentVocab] = useState<Record<string, string>>({});
  const [lastFeedback, setLastFeedback] = useState<string>('');

  const scrollRef = useRef<HTMLDivElement>(null);

  // Stats
  const chartData: ChartDataPoint[] = steps.map((s, i) => {
    // Calculate cumulative unique vocab size up to this step
    const uniqueSymbols = new Set<string>();
    for (let j = 0; j <= i; j++) {
        Object.keys(steps[j].usedVocabulary).forEach(key => uniqueSymbols.add(key));
    }

    return {
        step: i + 1,
        ratio: s.compressionRatio,
        accuracy: s.reconstructionAccuracy,
        vocabSize: uniqueSymbols.size
    };
  });
  
  const totalOriginalChars = steps.reduce((acc, s) => acc + s.rawInput.length, 0);
  const totalCompressedChars = steps.reduce((acc, s) => acc + s.compressedData.length, 0);
  const estimatedTokenSavings = Math.max(0, Math.floor((totalOriginalChars - totalCompressedChars) / 4));
  const estimatedCostSavings = (estimatedTokenSavings / 1000) * 0.0001; // Mock pricing

  // Handlers
  const handleStart = () => {
    if (!process.env.API_KEY) {
        alert("Please set your Google Gemini API Key in the environment.");
        return;
    }
    setStatus('RUNNING');
  };

  const handleStop = () => setStatus('PAUSED');
  const handleReset = () => {
    setStatus('IDLE');
    setSteps([]);
    setLastRawInput('');
    setLastCompressed('');
    setLastDecompressed('');
    setLastThought('');
    setLastAction('');
    setCurrentVocab({});
    setLastFeedback('');
  };

  const handlePresetChange = (label: string) => {
    setSelectedPreset(label);
    const preset = PRESET_SCENARIOS.find(p => p.label === label);
    if (preset) {
        setDomain(preset.domain);
        setGoal(preset.goal);
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(steps, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `emergent_link_log_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Simulation Loop
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const runStep = async () => {
      if (status !== 'RUNNING') return;

      try {
        const stepNum = steps.length + 1;
        
        // 1. Generate Environment State (or use Manual Injection)
        let rawData = "";
        if (manualInput.trim()) {
            setCurrentStepProcessing('Injecting Manual Scenario...');
            rawData = manualInput;
            setManualInput(""); // Clear after use
        } else {
            setCurrentStepProcessing('Scanning Environment...');
            rawData = await generateScenario(goal, stepNum, domain);
        }
        
        setLastRawInput(rawData);

        // 2. Agent A: Compress
        setCurrentStepProcessing('Agent A: Compressing...');
        const compResult = await runCompressorAgent(rawData, BANDWIDTH_CONFIGS[bandwidth].label, goal, lastFeedback, domain);
        
        setLastThought(compResult.thought_process);
        setLastCompressed(compResult.compressed_message);
        const newVocab = { ...currentVocab, ...compResult.vocabulary_used };
        setCurrentVocab(newVocab);

        // Calculate naive compression ratio (char length based)
        const ratio = Math.max(0, Math.round((1 - (compResult.compressed_message.length / rawData.length)) * 100));

        // 3. Network Delay Simulation based on Bandwidth
        setCurrentStepProcessing('Transmitting...');
        const delay = bandwidth === 'LOW' ? 1500 : bandwidth === 'MEDIUM' ? 800 : 200;
        await new Promise(r => setTimeout(r, delay));

        // 4. Agent B: Decompress
        setCurrentStepProcessing('Agent B: Decoding...');
        const decompResult = await runDecompressorAgent(compResult.compressed_message, newVocab, goal, domain);
        setLastDecompressed(decompResult.interpretation);
        setLastAction(decompResult.action_plan);

        // 5. Evaluation
        setCurrentStepProcessing('Evaluator: Scoring...');
        const evalResult = await evaluateResult(rawData, decompResult.interpretation);
        
        // Update feedback state for next loop
        setLastFeedback(evalResult.feedback);

        // 6. Save Step
        const newStep: SimulationStep = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          rawInput: rawData,
          compressedData: compResult.compressed_message,
          decompressedOutput: decompResult.interpretation,
          compressionRatio: ratio,
          reconstructionAccuracy: evalResult.accuracy,
          usedVocabulary: compResult.vocabulary_used,
          feedback: evalResult.feedback
        };

        setSteps(prev => [...prev, newStep]);
        setCurrentStepProcessing('');
        
        // Scroll to bottom of log
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }

        // Loop interval
        timeoutId = setTimeout(runStep, 2000); 

      } catch (error) {
        console.error("Simulation error", error);
        setStatus('ERROR');
      }
    };

    if (status === 'RUNNING') {
      runStep();
    }

    return () => clearTimeout(timeoutId);
  }, [status, steps, bandwidth, goal, lastFeedback, currentVocab, domain, manualInput]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-500 p-2 rounded-lg text-white shadow-lg shadow-indigo-500/20">
              <Network size={20} />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white leading-tight">Emergent Link</h1>
              <p className="text-xs text-slate-400">Agentic Compression Protocol Visualizer</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
             {/* Token Savings Badge */}
             {steps.length > 0 && (
                <div className="hidden md:flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                        <Layers size={14} className="text-blue-400" />
                        <span className="text-xs font-mono text-slate-300">
                            Saved Tokens: <span className="text-white font-bold">{estimatedTokenSavings}</span>
                        </span>
                    </div>
                    <div className="w-px h-4 bg-slate-700"></div>
                    <div className="flex items-center gap-1.5">
                        <DollarSign size={14} className="text-green-400" />
                        <span className="text-xs font-mono text-slate-300">
                            Est. Savings: <span className="text-green-400 font-bold">${estimatedCostSavings.toFixed(5)}</span>
                        </span>
                    </div>
                </div>
            )}

            <div className={`px-3 py-1 rounded-full text-xs font-mono border ${status === 'RUNNING' ? 'border-green-500/50 text-green-400 bg-green-500/10' : 'border-slate-700 text-slate-500'}`}>
              STATUS: {status}
            </div>
            {steps.length > 0 && (
                <button onClick={handleExport} className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-600 transition-all" title="Export Logs">
                    <Download size={18} />
                </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Controls & Metrics Column */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          {/* Controls */}
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-6">
            
            {/* Preset Scenarios Selector */}
            <div>
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block flex items-center gap-2">
                    <Bookmark size={12} className="text-indigo-400" /> Preset Scenario
                </label>
                <select 
                    value={selectedPreset}
                    onChange={(e) => handlePresetChange(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2 text-sm text-indigo-200 focus:ring-2 focus:ring-indigo-500 outline-none font-medium"
                    disabled={status === 'RUNNING'}
                >
                    {PRESET_SCENARIOS.map(p => (
                        <option key={p.label} value={p.label}>{p.label}</option>
                    ))}
                    <option value="Custom">Custom / Advanced</option>
                </select>
            </div>

            {/* Domain Selection */}
            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block flex items-center gap-2">
                 <Database size={12} /> Target Domain
              </label>
              <select 
                value={domain}
                onChange={(e) => {
                    setDomain(e.target.value as DomainType);
                    setSelectedPreset("Custom");
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                disabled={status === 'RUNNING'}
              >
                {(Object.keys(DOMAIN_CONFIGS) as DomainType[]).map(d => (
                    <option key={d} value={d}>{DOMAIN_CONFIGS[d].label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
                Mission Goal
              </label>
              <textarea 
                className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all resize-none h-20"
                value={goal}
                onChange={(e) => {
                    setGoal(e.target.value);
                    setSelectedPreset("Custom");
                }}
                disabled={status === 'RUNNING'}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
                Bandwidth Limit
              </label>
              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(BANDWIDTH_CONFIGS) as Array<keyof typeof BANDWIDTH_CONFIGS>).map((k) => (
                  <button
                    key={k}
                    onClick={() => setBandwidth(k)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all border ${bandwidth === k ? 'bg-slate-800 border-indigo-500 text-white' : 'border-slate-800 text-slate-500 hover:bg-slate-800'}`}
                  >
                    <span>{BANDWIDTH_CONFIGS[k].label}</span>
                    <div className={`w-2 h-2 rounded-full ${BANDWIDTH_CONFIGS[k].color}`} />
                  </button>
                ))}
              </div>
            </div>

             {/* Manual Injection (Only visible when Paused/Idle) */}
             {(status === 'PAUSED' || status === 'IDLE') && (
                <div className="pt-2 border-t border-slate-800">
                    <label className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-2 block flex items-center gap-2">
                        <Send size={12} /> Inject Manual Scenario
                    </label>
                    <textarea 
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all resize-none h-20 placeholder:text-slate-700"
                        placeholder="Type a custom edge case here and press Start..."
                        value={manualInput}
                        onChange={(e) => setManualInput(e.target.value)}
                    />
                </div>
             )}

            <div className="flex gap-2 pt-2">
              {status === 'RUNNING' ? (
                <button onClick={handleStop} className="flex-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border border-amber-500/50 py-2 rounded-lg flex items-center justify-center gap-2 transition-all">
                  <Pause size={18} /> Pause
                </button>
              ) : (
                <button onClick={handleStart} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 py-2 rounded-lg flex items-center justify-center gap-2 transition-all">
                  <Play size={18} /> {manualInput ? 'Inject & Run' : 'Start Stream'}
                </button>
              )}
              <button onClick={handleReset} className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-600 transition-all">
                <RefreshCw size={18} />
              </button>
            </div>
          </div>

          {/* Metrics */}
          <MetricsChart data={chartData} />

          {/* Vocabulary List */}
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 flex-1 max-h-[400px] flex flex-col">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
               <Zap size={14} className="text-yellow-400"/> Emergent Vocabulary <span className="text-slate-500 font-mono text-xs ml-auto bg-slate-800 px-2 py-0.5 rounded-full">{Object.keys(currentVocab).length} Symbols</span>
            </h3>
            <div className="overflow-y-auto space-y-2 pr-2 custom-scrollbar flex-1">
              {Object.entries(currentVocab).reverse().map(([symbol, meaning], idx) => (
                <div key={idx} className="text-sm border-b border-slate-800 pb-2 last:border-0">
                  <span className="font-mono text-indigo-400 font-bold bg-indigo-950/50 px-1 rounded">{symbol}</span>
                  <p className="text-slate-400 text-xs mt-1 leading-relaxed">{meaning}</p>
                </div>
              ))}
              {Object.keys(currentVocab).length === 0 && (
                <p className="text-slate-600 text-sm italic text-center py-4">No symbols learned yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* Visualization Column */}
        <div className="lg:col-span-9 flex flex-col gap-6 h-[calc(100vh-8rem)]">
          
          {/* Agents Stage */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-4 h-[500px]">
            {/* Agent A */}
            <div className="md:col-span-3 h-full">
              <AgentCard 
                config={{ name: 'Compressor', role: 'COMPRESSOR', bandwidth: bandwidth }} 
                isProcessing={currentStepProcessing.includes('Agent A')}
                lastOutput={lastCompressed}
              >
                <div className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Context Input ({domain})</label>
                        <div className="text-sm text-slate-300 bg-slate-950/50 p-2 rounded border border-slate-800/50 min-h-[60px]">
                            {lastRawInput || "Waiting for signal..."}
                        </div>
                    </div>
                    {lastThought && (
                        <div>
                            <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Thinking Process</label>
                            <div className="text-xs text-slate-400 italic bg-slate-950/30 p-2 rounded border-l-2 border-indigo-500/50">
                                "{lastThought}"
                            </div>
                        </div>
                    )}
                    {lastFeedback && (
                        <div>
                             <label className="text-[10px] uppercase font-bold text-red-400 mb-1 block">Feedback Loop</label>
                             <div className="text-xs text-red-300 bg-red-950/20 p-2 rounded border border-red-900/50">
                                 WARNING: {lastFeedback}
                             </div>
                        </div>
                    )}
                </div>
              </AgentCard>
            </div>

            {/* Network Channel */}
            <div className="md:col-span-1 flex flex-col items-center justify-center relative">
               <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                 <div className="w-full h-1 bg-gradient-to-r from-indigo-900 via-indigo-500 to-emerald-900 opacity-20"></div>
               </div>
               
               <div className={`transition-all duration-500 flex flex-col items-center gap-2 p-4 rounded-xl border ${currentStepProcessing.includes('Transmitting') ? 'bg-indigo-900/20 border-indigo-500/50 scale-110 shadow-lg shadow-indigo-500/20' : 'bg-slate-900 border-slate-800'}`}>
                   {currentStepProcessing.includes('Transmitting') ? (
                       <Activity className="text-indigo-400 animate-bounce" size={24} />
                   ) : (
                       <ArrowRight className="text-slate-600" size={24} />
                   )}
                   <span className="text-[10px] font-mono text-slate-500">
                       {bandwidth}
                   </span>
               </div>
            </div>

            {/* Agent B */}
            <div className="md:col-span-3 h-full">
              <AgentCard 
                config={{ name: 'Decompressor', role: 'DECOMPRESSOR', bandwidth: bandwidth }} 
                isProcessing={currentStepProcessing.includes('Agent B')}
                lastOutput={lastDecompressed}
              >
                  <div className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Received Symbols</label>
                        <div className="font-mono text-lg text-emerald-400 bg-emerald-950/20 p-2 rounded border border-emerald-900/50 text-center tracking-widest">
                            {lastCompressed || "---"}
                        </div>
                    </div>
                    {lastAction && (
                        <div>
                            <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Action Plan</label>
                            <div className="text-xs text-emerald-300/80 bg-slate-950/30 p-2 rounded border-l-2 border-emerald-500/50">
                                {lastAction}
                            </div>
                        </div>
                    )}
                </div>
              </AgentCard>
            </div>
          </div>

          {/* Logs */}
          <div className="flex-1 bg-slate-900 border border-slate-700 rounded-xl p-4 overflow-hidden flex flex-col">
             <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Collaboration Log</h3>
             <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar font-mono text-xs">
                {steps.map((step) => (
                    <div key={step.id} className="p-3 bg-slate-950/50 rounded border border-slate-800/50 hover:border-slate-700 transition-colors">
                        <div className="flex justify-between items-start mb-2">
                            <span className="text-slate-500">T+{Math.floor(step.timestamp / 1000) % 10000}</span>
                            <div className="flex gap-2">
                                <span className={`px-1.5 py-0.5 rounded ${step.reconstructionAccuracy > 90 ? 'bg-green-500/20 text-green-400' : step.reconstructionAccuracy > 70 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-red-500/20 text-red-400'}`}>
                                    ACC: {step.reconstructionAccuracy}%
                                </span>
                                <span className="bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">
                                    COMP: {step.compressionRatio}%
                                </span>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <span className="text-slate-600 block mb-1">RAW:</span>
                                <span className="text-slate-300">{step.rawInput}</span>
                            </div>
                            <div>
                                <span className="text-slate-600 block mb-1">RECONSTRUCTED:</span>
                                <span className="text-slate-300">{step.decompressedOutput}</span>
                            </div>
                        </div>
                        {step.feedback && (
                             <div className="mt-2 text-[10px] text-yellow-500/80 italic">
                                 Feedback: "{step.feedback}"
                             </div>
                        )}
                        <div className="mt-2 pt-2 border-t border-slate-800/50 flex items-center gap-2">
                            <span className="text-slate-600">SYMBOLS:</span>
                            <span className="text-indigo-400 font-bold">{step.compressedData}</span>
                        </div>
                    </div>
                ))}
                {steps.length === 0 && (
                    <div className="h-full flex items-center justify-center text-slate-600 italic">
                        Start simulation to view logs...
                    </div>
                )}
             </div>
          </div>

        </div>
      </main>
      
      {/* Global Processing Overlay */}
      {currentStepProcessing && (
         <div className="fixed bottom-6 right-6 bg-slate-800 border border-slate-600 text-white px-4 py-2 rounded-full shadow-2xl flex items-center gap-3 animate-slide-up z-50">
             <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping"></div>
             <span className="text-xs font-mono">{currentStepProcessing}</span>
         </div>
      )}

      {/* Tailwind Custom Styles for Scrollbar */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0f172a; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #334155; 
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #475569; 
        }
      `}</style>
    </div>
  );
};

export default App;