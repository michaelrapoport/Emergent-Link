import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Activity, Network, ArrowRight, Zap, RefreshCw, Download, Database, Send, DollarSign, Layers, Bookmark, Upload, Settings, X, Key, GitGraph, BrainCircuit } from 'lucide-react';
import { SimulationStep, SimulationStatus, ChartDataPoint, DomainType } from './types';
import { generateScenario, runCompressorAgent, runDecompressorAgent, evaluateResult, configureService, vectorMemory } from './services/geminiService';
import MetricsChart from './components/MetricsChart';
import AgentCard from './components/AgentCard';
import VocabularyGraph from './components/VocabularyGraph';
import ROIPanel from './components/ROIPanel';
import { BANDWIDTH_CONFIGS, DOMAIN_CONFIGS, PRESET_SCENARIOS, MODEL_OPTIONS } from './constants';

const App: React.FC = () => {
  // State
  const [goal, setGoal] = useState("Coordinate fire rescue drones in a burning forest. Prioritize heat signatures and wind direction.");
  const [status, setStatus] = useState<SimulationStatus>('IDLE');
  const [bandwidth, setBandwidth] = useState<keyof typeof BANDWIDTH_CONFIGS>('LOW');
  const [domain, setDomain] = useState<DomainType>('GENERIC');
  const [manualInput, setManualInput] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<string>("Wildfire Drone Rescue");
  const [viewMode, setViewMode] = useState<'LIST' | 'GRAPH'>('LIST');
  const [memoryCount, setMemoryCount] = useState(0);
  
  // Persistence & Settings
  const [steps, setSteps] = useState<SimulationStep[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState(process.env.API_KEY || '');
  const [selectedModel, setSelectedModel] = useState(MODEL_OPTIONS[0].id);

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
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize Service Configuration
  useEffect(() => {
    configureService(apiKey, selectedModel);
  }, [apiKey, selectedModel]);

  // Update memory count based on CURRENT DOMAIN
  useEffect(() => {
      const fetchCount = async () => {
          const count = await vectorMemory.count(domain);
          setMemoryCount(count);
      };
      
      // Fetch initially and then whenever steps change (implying a write happened)
      fetchCount();
      const interval = setInterval(fetchCount, 5000); // Poll every 5s for Qdrant updates
      return () => clearInterval(interval);
  }, [steps, domain]); // Depend on DOMAIN to resync on switch

  // Load from LocalStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('emergent_link_steps');
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            setSteps(parsed);
            
            // Restore context from last step if available
            if (parsed.length > 0) {
                const last = parsed[parsed.length - 1];
                setLastRawInput(last.rawInput);
                setLastCompressed(last.compressedData);
                setLastDecompressed(last.decompressedOutput);
                // We recreate currentVocab from all steps
                const vocab: Record<string, string> = {};
                parsed.forEach((s: SimulationStep) => {
                    Object.assign(vocab, s.usedVocabulary);
                });
                setCurrentVocab(vocab);
            }
        } catch (e) {
            console.error("Failed to load saved state", e);
        }
    }
  }, []);

  // Save to LocalStorage on change
  useEffect(() => {
    if (steps.length > 0) {
        localStorage.setItem('emergent_link_steps', JSON.stringify(steps));
    }
  }, [steps]);

  // Stats
  const chartData: ChartDataPoint[] = steps.map((s, i) => {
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
  const estimatedCostSavings = (estimatedTokenSavings / 1000) * 0.0001; 

  // Handlers
  const handleStart = () => {
    if (!apiKey) {
        setShowSettings(true);
        alert("Please configure your API Key first.");
        return;
    }
    setStatus('RUNNING');
  };

  const handleStop = () => setStatus('PAUSED');
  const handleReset = () => {
    if (confirm("Are you sure you want to clear all data and memory for this domain? This cannot be undone.")) {
        setStatus('IDLE');
        setSteps([]);
        setLastRawInput('');
        setLastCompressed('');
        setLastDecompressed('');
        setLastThought('');
        setLastAction('');
        setCurrentVocab({});
        setLastFeedback('');
        setMemoryCount(0);
        vectorMemory.clear(domain).catch(console.error); // Clear vector memory for CURRENT domain
        localStorage.removeItem('emergent_link_steps');
    }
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

  const handleImportTrigger = () => {
      fileInputRef.current?.click();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
          try {
              const imported = JSON.parse(event.target?.result as string);
              if (Array.isArray(imported)) {
                  setSteps(imported);
                  
                  // Rebuild context
                  const vocab: Record<string, string> = {};
                  imported.forEach((s: SimulationStep) => {
                      if (s.usedVocabulary) Object.assign(vocab, s.usedVocabulary);
                  });
                  setCurrentVocab(vocab);
                  setStatus('PAUSED'); // Pause after import so user can see it
                  alert(`Successfully imported ${imported.length} steps.`);
              }
          } catch (err) {
              alert("Failed to parse JSON file.");
          }
      };
      reader.readAsText(file);
      // Reset input
      e.target.value = ''; 
  };

  // Simulation Loop
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const runStep = async () => {
      if (status !== 'RUNNING') return;

      try {
        const stepNum = steps.length + 1;
        
        let rawData = "";
        if (manualInput.trim()) {
            setCurrentStepProcessing('Injecting Manual Scenario...');
            rawData = manualInput;
            setManualInput("");
        } else {
            setCurrentStepProcessing('Scanning Environment...');
            rawData = await generateScenario(goal, stepNum, domain);
        }
        
        setLastRawInput(rawData);

        // 2. Agent A
        setCurrentStepProcessing('Agent A: Recall & Compress...');
        const compResult = await runCompressorAgent(rawData, BANDWIDTH_CONFIGS[bandwidth].label, goal, lastFeedback, domain);
        
        setLastThought(compResult.thought_process);
        setLastCompressed(compResult.compressed_message);
        const newVocab = { ...currentVocab, ...compResult.vocabulary_used };
        setCurrentVocab(newVocab);

        const ratio = Math.max(0, Math.round((1 - (compResult.compressed_message.length / rawData.length)) * 100));

        // 3. Network Delay
        setCurrentStepProcessing('Transmitting...');
        const delay = bandwidth === 'LOW' ? 1500 : bandwidth === 'MEDIUM' ? 800 : 200;
        await new Promise(r => setTimeout(r, delay));

        // 4. Agent B
        setCurrentStepProcessing('Agent B: Decoding...');
        const decompResult = await runDecompressorAgent(compResult.compressed_message, newVocab, goal, domain);
        setLastDecompressed(decompResult.interpretation);
        setLastAction(decompResult.action_plan);

        // 5. Evaluation
        setCurrentStepProcessing('Evaluator: Scoring...');
        const evalResult = await evaluateResult(rawData, decompResult.interpretation);
        
        setLastFeedback(evalResult.feedback);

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
        
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }

        timeoutId = setTimeout(runStep, 4000); 

      } catch (error: any) {
        console.error("Simulation error", error);
        
        const errorMsg = error.message || "";
        if (errorMsg.includes('429') || errorMsg.includes('quota') || errorMsg.includes('RESOURCE_EXHAUSTED')) {
            alert("API Rate Limit Reached. The simulation has been PAUSED to prevent errors. Please wait a moment and click Resume.");
            setStatus('PAUSED');
        } else {
            setStatus('ERROR');
        }
        setCurrentStepProcessing('');
      }
    };

    if (status === 'RUNNING') {
      runStep();
    }

    return () => clearTimeout(timeoutId);
  }, [status, steps, bandwidth, goal, lastFeedback, currentVocab, domain, manualInput, apiKey]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30 relative">
      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef}
        onChange={handleImportFile}
        className="hidden"
        accept=".json"
      />

      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-[1600px] mx-auto px-4 h-16 flex items-center justify-between">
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
             {steps.length > 0 && (
                <div className="hidden xl:flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                        <Layers size={14} className="text-blue-400" />
                        <span className="text-xs font-mono text-slate-300">
                            Saved Tokens: <span className="text-white font-bold">{estimatedTokenSavings}</span>
                        </span>
                    </div>
                </div>
            )}
             
            {/* Memory Indicator (Updated to use memoryCount state) */}
            <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg">
                <BrainCircuit size={14} className="text-purple-400" />
                <span className="text-xs font-mono text-slate-300">
                    {DOMAIN_CONFIGS[domain].label} Memories: <span className="text-white font-bold">{memoryCount}</span>
                </span>
            </div>

            <div className={`px-3 py-1 rounded-full text-xs font-mono border ${status === 'RUNNING' ? 'border-green-500/50 text-green-400 bg-green-500/10' : status === 'PAUSED' ? 'border-amber-500 text-amber-500' : 'border-slate-700 text-slate-500'}`}>
              STATUS: {status}
            </div>

            <div className="flex items-center gap-2 border-l border-slate-800 pl-4">
                <button onClick={handleImportTrigger} className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-600 transition-all" title="Import Logs">
                    <Upload size={18} />
                </button>
                {steps.length > 0 && (
                    <button onClick={handleExport} className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg border border-slate-600 transition-all" title="Export Logs">
                        <Download size={18} />
                    </button>
                )}
                <button onClick={() => setShowSettings(true)} className="p-2 bg-indigo-900/30 hover:bg-indigo-900/50 text-indigo-400 rounded-lg border border-indigo-500/30 transition-all" title="Settings">
                    <Settings size={18} />
                </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls & Metrics Column - Fixed height on LG, auto on mobile */}
        <div className="lg:col-span-2 flex flex-col gap-6 lg:h-[calc(100vh-8rem)]">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-6 flex-shrink-0">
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
            {/* Domain & Goal Inputs */}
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
          
          <div className="flex-shrink-0">
             <MetricsChart data={chartData} />
          </div>

          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between mb-4 flex-shrink-0">
                 <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    {viewMode === 'LIST' ? <Zap size={14} className="text-yellow-400"/> : <GitGraph size={14} className="text-purple-400"/>}
                    Vocabulary
                    <span className="text-slate-500 font-mono text-xs bg-slate-800 px-2 py-0.5 rounded-full">{Object.keys(currentVocab).length}</span>
                </h3>
                <div className="flex bg-slate-800 rounded-lg p-0.5">
                    <button onClick={() => setViewMode('LIST')} className={`px-2 py-1 rounded text-[10px] font-bold ${viewMode === 'LIST' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>LIST</button>
                    <button onClick={() => setViewMode('GRAPH')} className={`px-2 py-1 rounded text-[10px] font-bold ${viewMode === 'GRAPH' ? 'bg-slate-700 text-white' : 'text-slate-400'}`}>GRAPH</button>
                </div>
            </div>
            
            {viewMode === 'LIST' ? (
                <div className="overflow-y-auto space-y-2 pr-2 custom-scrollbar flex-1 min-h-0">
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
            ) : (
                <div className="flex-1 overflow-hidden relative min-h-0">
                    <VocabularyGraph steps={steps} />
                </div>
            )}
          </div>
        </div>

        {/* Visualization Column */}
        <div className="lg:col-span-7 flex flex-col gap-6 lg:h-[calc(100vh-8rem)]">
          {/* Agents Stage */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-4 h-[500px] flex-shrink-0">
            {/* Agent A */}
            <div className="md:col-span-3 h-full overflow-hidden">
              <AgentCard 
                config={{ name: 'Compressor', role: 'COMPRESSOR', bandwidth: bandwidth }} 
                isProcessing={currentStepProcessing.includes('Agent A')}
                lastOutput={lastCompressed}
              >
                <div className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Context Input ({domain})</label>
                        <div className="text-sm text-slate-300 bg-slate-950/50 p-2 rounded border border-slate-800/50 max-h-[150px] overflow-y-auto custom-scrollbar break-words">
                            {lastRawInput || "Waiting for signal..."}
                        </div>
                    </div>
                    {lastThought && (
                        <div>
                            <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Thinking Process</label>
                            <div className="text-xs text-slate-400 italic bg-slate-950/30 p-2 rounded border-l-2 border-indigo-500/50 break-words">
                                "{lastThought}"
                            </div>
                        </div>
                    )}
                    {lastFeedback && (
                        <div>
                             <label className="text-[10px] uppercase font-bold text-red-400 mb-1 block">Feedback Loop</label>
                             <div className="text-xs text-red-300 bg-red-950/20 p-2 rounded border border-red-900/50 break-words">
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
            <div className="md:col-span-3 h-full overflow-hidden">
              <AgentCard 
                config={{ name: 'Decompressor', role: 'DECOMPRESSOR', bandwidth: bandwidth }} 
                isProcessing={currentStepProcessing.includes('Agent B')}
                lastOutput={lastDecompressed}
              >
                  <div className="space-y-4">
                    <div>
                        <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Received Symbols</label>
                        <div className="font-mono text-lg text-emerald-400 bg-emerald-950/20 p-2 rounded border border-emerald-900/50 text-center tracking-widest break-words">
                            {lastCompressed || "---"}
                        </div>
                    </div>
                    {lastAction && (
                        <div>
                            <label className="text-[10px] uppercase font-bold text-slate-500 mb-1 block">Action Plan</label>
                            <div className="text-xs text-emerald-300/80 bg-slate-950/30 p-2 rounded border-l-2 border-emerald-500/50 break-words">
                                {lastAction}
                            </div>
                        </div>
                    )}
                </div>
              </AgentCard>
            </div>
          </div>

          {/* Logs */}
          <div className="flex-1 bg-slate-900 border border-slate-700 rounded-xl p-4 overflow-hidden flex flex-col min-h-0">
             <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex-shrink-0">Collaboration Log</h3>
             <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar font-mono text-xs min-h-0">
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
                            <div className="overflow-hidden">
                                <span className="text-slate-600 block mb-1">RAW:</span>
                                <span className="text-slate-300 break-words">{step.rawInput}</span>
                            </div>
                            <div className="overflow-hidden">
                                <span className="text-slate-600 block mb-1">RECONSTRUCTED:</span>
                                <span className="text-slate-300 break-words">{step.decompressedOutput}</span>
                            </div>
                        </div>
                        {step.feedback && (
                             <div className="mt-2 text-[10px] text-yellow-500/80 italic break-words">
                                 Feedback: "{step.feedback}"
                             </div>
                        )}
                        <div className="mt-2 pt-2 border-t border-slate-800/50 flex items-center gap-2 overflow-hidden">
                            <span className="text-slate-600 flex-shrink-0">SYMBOLS:</span>
                            <span className="text-indigo-400 font-bold truncate">{step.compressedData}</span>
                        </div>
                    </div>
                ))}
                {steps.length === 0 && (
                    <div className="h-full flex items-center justify-center text-slate-600 italic">
                        Start simulation or import logs to view history...
                    </div>
                )}
             </div>
          </div>
        </div>

        {/* ROI Column (Right) */}
        <div className="lg:col-span-3 lg:h-[calc(100vh-8rem)]">
           <ROIPanel steps={steps} domain={domain} bandwidth={bandwidth} />
        </div>
      </main>
      
      {/* Global Processing Overlay */}
      {currentStepProcessing && (
         <div className="fixed bottom-6 right-6 bg-slate-800 border border-slate-600 text-white px-4 py-2 rounded-full shadow-2xl flex items-center gap-3 animate-slide-up z-40">
             <div className="w-2 h-2 bg-indigo-500 rounded-full animate-ping"></div>
             <span className="text-xs font-mono">{currentStepProcessing}</span>
         </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-6 relative">
                <button 
                    onClick={() => setShowSettings(false)}
                    className="absolute top-4 right-4 text-slate-500 hover:text-white"
                >
                    <X size={20} />
                </button>
                
                <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                    <Settings size={20} className="text-indigo-400" /> Configuration
                </h2>

                <div className="space-y-6">
                    <div>
                        <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">Gemini API Key</label>
                        <div className="relative">
                            <Key size={14} className="absolute left-3 top-3.5 text-slate-500" />
                            <input 
                                type="password" 
                                value={apiKey} 
                                onChange={(e) => setApiKey(e.target.value)}
                                placeholder="sk-..."
                                className="w-full bg-slate-950 border border-slate-700 rounded-lg py-3 pl-9 pr-3 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <p className="text-[10px] text-slate-600 mt-1">
                            Your key is stored locally in your browser session.
                        </p>
                    </div>

                    <div>
                         <label className="block text-xs font-semibold text-slate-400 uppercase mb-2">Gemini Model Version</label>
                         <div className="grid gap-2">
                            {MODEL_OPTIONS.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => setSelectedModel(opt.id)}
                                    className={`text-left px-4 py-3 rounded-lg border text-sm transition-all flex justify-between items-center ${selectedModel === opt.id ? 'bg-indigo-600/10 border-indigo-500 text-indigo-300' : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'}`}
                                >
                                    <span>{opt.label}</span>
                                    {selectedModel === opt.id && <div className="w-2 h-2 bg-indigo-500 rounded-full" />}
                                </button>
                            ))}
                         </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                        <button 
                            onClick={() => setShowSettings(false)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 px-6 rounded-lg transition-all"
                        >
                            Save & Close
                        </button>
                    </div>
                </div>
            </div>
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