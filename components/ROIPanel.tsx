import React from 'react';
import { SimulationStep, DomainType } from '../types';
import { DollarSign, TrendingUp, ShieldCheck, Clock, CheckCircle, AlertTriangle } from 'lucide-react';

interface ROIPanelProps {
  steps: SimulationStep[];
  domain: DomainType;
  bandwidth: string;
}

const DOMAIN_MULTIPLIERS: Record<DomainType, { valuePerTask: number; riskValue: number; label: string }> = {
  GENERIC: { valuePerTask: 0.50, riskValue: 10.00, label: 'IoT/General' },
  MEDICAL: { valuePerTask: 5.00, riskValue: 500.00, label: 'Healthcare' },
  MILITARY: { valuePerTask: 15.00, riskValue: 1000.00, label: 'Defense' },
  FINANCE: { valuePerTask: 8.00, riskValue: 200.00, label: 'High Freq Trading' },
};

const ROIPanel: React.FC<ROIPanelProps> = ({ steps, domain, bandwidth }) => {
  // 1. Calculate Baselines
  const totalSteps = steps.length;
  if (totalSteps === 0) {
    return (
      <div className="h-full bg-slate-900 border border-slate-700 rounded-xl p-6 flex flex-col items-center justify-center text-center text-slate-500">
        <DollarSign size={48} className="mb-4 opacity-20" />
        <h3 className="font-bold text-lg mb-2">ROI Estimation</h3>
        <p className="text-sm">Start the simulation to generate real-time financial and operational metrics.</p>
      </div>
    );
  }

  // Constants for estimation
  const COST_PER_1K_TOKENS = 0.0001; // Approx Gemini Flash pricing
  const HUMAN_HOURLY_RATE = 45.00;
  
  // 2. Metrics Calculation
  
  // A. Cost Savings (Token Reduction)
  const totalRawChars = steps.reduce((acc, s) => acc + s.rawInput.length, 0);
  const totalCompChars = steps.reduce((acc, s) => acc + s.compressedData.length, 0);
  const tokensSaved = Math.floor((totalRawChars - totalCompChars) / 4);
  const apiCostSavings = (tokensSaved / 1000) * COST_PER_1K_TOKENS;
  
  // B. Productivity (Time Savings)
  // Simulate that low bandwidth would take much longer for raw data
  const bandwidthSpeed = bandwidth === 'LOW' ? 10 : bandwidth === 'MEDIUM' ? 100 : 1000; // chars per sec
  const timeForRaw = totalRawChars / bandwidthSpeed;
  const timeForComp = totalCompChars / bandwidthSpeed;
  const timeSavedSeconds = Math.max(0, timeForRaw - timeForComp);
  const productivityValue = (timeSavedSeconds / 3600) * HUMAN_HOURLY_RATE;

  // C. Risk Mitigation & Revenue
  const domainConfig = DOMAIN_MULTIPLIERS[domain];
  const successfulTasks = steps.filter(s => s.reconstructionAccuracy > 85).length;
  const criticalAvoidance = steps.filter(s => s.reconstructionAccuracy > 95).length;
  
  const revenueGains = successfulTasks * domainConfig.valuePerTask;
  const riskMitigationValue = criticalAvoidance * domainConfig.riskValue * 0.01; // 1% probability of incident becoming catastrophe

  // D. Investment Costs (Simulated)
  const implementationCost = 5.00; // Fixed base cost for "deploying" the agent
  const operationalCost = (totalCompChars / 4 / 1000) * COST_PER_1K_TOKENS; // Cost of running agents
  const totalInvestment = implementationCost + operationalCost;

  // E. Final ROI Formula
  // ROI = [(Revenue + Savings + Risk) - Costs] / Costs * 100
  const totalGrossBenefits = revenueGains + apiCostSavings + productivityValue + riskMitigationValue;
  const netBenefit = totalGrossBenefits - totalInvestment;
  const roiPercentage = (netBenefit / totalInvestment) * 100;

  // KPIs
  const accuracyAvg = steps.reduce((acc, s) => acc + s.reconstructionAccuracy, 0) / totalSteps;
  const compressionAvg = steps.reduce((acc, s) => acc + s.compressionRatio, 0) / totalSteps;
  const containmentRate = (successfulTasks / totalSteps) * 100;

  return (
    <div className="h-full bg-slate-900 border border-slate-700 rounded-xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-slate-800 bg-slate-950/30">
        <h3 className="text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1 flex items-center gap-2">
          <TrendingUp size={14} /> Real-Time ROI
        </h3>
        <div className="flex items-end gap-2">
          <span className="text-3xl font-bold text-white">
            {roiPercentage > 0 ? '+' : ''}{roiPercentage.toFixed(1)}%
          </span>
          <span className="text-xs text-slate-400 mb-1.5">Net Return</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6">
        
        {/* Financial Breakdown */}
        <div>
           <label className="text-[10px] font-bold text-slate-500 uppercase mb-3 block">Financial Impact</label>
           <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400 mb-1">Cost Savings</div>
                <div className="text-lg font-mono text-blue-400">${(apiCostSavings + productivityValue).toFixed(2)}</div>
              </div>
              <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                <div className="text-xs text-slate-400 mb-1">Val. Generated</div>
                <div className="text-lg font-mono text-emerald-400">${(revenueGains + riskMitigationValue).toFixed(2)}</div>
              </div>
           </div>
        </div>

        {/* Operational Metrics */}
        <div>
            <label className="text-[10px] font-bold text-slate-500 uppercase mb-3 block">Operational Metrics</label>
            <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-400 flex items-center gap-2"><CheckCircle size={14} /> Task Success</span>
                    <span className="text-white font-mono">{containmentRate.toFixed(0)}%</span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full transition-all duration-500" style={{ width: `${containmentRate}%` }}></div>
                </div>

                <div className="flex justify-between items-center text-sm mt-2">
                    <span className="text-slate-400 flex items-center gap-2"><Clock size={14} /> Latency Reduced</span>
                    <span className="text-white font-mono">{timeSavedSeconds.toFixed(2)}s</span>
                </div>
                 <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-blue-500 h-full transition-all duration-500" style={{ width: `${Math.min(100, compressionAvg)}%` }}></div>
                </div>
            </div>
        </div>

        {/* Risk & domain Value */}
        <div className="bg-slate-800/30 p-3 rounded-lg border border-slate-700/50">
            <div className="flex items-center gap-2 mb-2">
                <ShieldCheck size={14} className="text-amber-400" />
                <span className="text-xs font-bold text-slate-300">Risk Mitigation ({domainConfig.label})</span>
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed mb-2">
                Value attributed to avoiding critical failures in {domain.toLowerCase()} context via >95% accurate transmission.
            </p>
            <div className="flex justify-between items-center border-t border-slate-700/50 pt-2">
                <span className="text-xs text-slate-500">Critical Events Avoided</span>
                <span className="text-sm font-mono text-amber-400">{criticalAvoidance}</span>
            </div>
        </div>
        
        {/* Efficiency Stats */}
        <div className="grid grid-cols-2 gap-2 text-center">
            <div className="bg-slate-950/50 p-2 rounded border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Avg Accuracy</div>
                <div className={`font-mono font-bold ${accuracyAvg > 90 ? 'text-green-400' : 'text-yellow-400'}`}>
                    {accuracyAvg.toFixed(1)}%
                </div>
            </div>
             <div className="bg-slate-950/50 p-2 rounded border border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase">Token Ratio</div>
                <div className="font-mono font-bold text-blue-400">
                    {compressionAvg.toFixed(1)}%
                </div>
            </div>
        </div>

      </div>
    </div>
  );
};

export default ROIPanel;
