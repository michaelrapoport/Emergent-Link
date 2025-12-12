import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { ChartDataPoint } from '../types';

interface MetricsChartProps {
  data: ChartDataPoint[];
}

const MetricsChart: React.FC<MetricsChartProps> = ({ data }) => {
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-4 h-64 w-full">
      <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-wider mb-4">
        Protocol Evolution
      </h3>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{
            top: 5,
            right: 10,
            left: 0,
            bottom: 5,
          }}
        >
          <defs>
            <linearGradient id="colorAccuracy" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorRatio" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorVocab" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
          <XAxis 
            dataKey="step" 
            stroke="#94a3b8" 
            fontSize={12} 
            tickLine={false}
            axisLine={false}
          />
          <YAxis 
            yAxisId="left"
            stroke="#94a3b8" 
            fontSize={12} 
            domain={[0, 100]} 
            tickLine={false}
            axisLine={false}
            label={{ value: '%', position: 'insideLeft', angle: -90, offset: 10, fill: '#64748b', fontSize: 10 }}
          />
          <YAxis 
            yAxisId="right"
            orientation="right"
            stroke="#8b5cf6" 
            fontSize={12} 
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            label={{ value: 'Symbols', position: 'insideRight', angle: 90, offset: 10, fill: '#8b5cf6', fontSize: 10 }}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9', borderRadius: '0.5rem' }}
            itemStyle={{ fontSize: 12, padding: 0 }}
            labelStyle={{ color: '#94a3b8', marginBottom: '0.5rem' }}
          />
          <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px' }}/>
          <Area 
            yAxisId="left"
            type="monotone" 
            dataKey="accuracy" 
            stroke="#10b981" 
            fill="url(#colorAccuracy)" 
            name="Accuracy (%)"
            strokeWidth={2}
          />
          <Area 
            yAxisId="left"
            type="monotone" 
            dataKey="ratio" 
            stroke="#3b82f6" 
            fill="url(#colorRatio)" 
            name="Compression (%)"
            strokeWidth={2}
          />
          <Area 
            yAxisId="right"
            type="monotone" 
            dataKey="vocabSize" 
            stroke="#8b5cf6" 
            fill="url(#colorVocab)" 
            name="Vocab Size"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default MetricsChart;