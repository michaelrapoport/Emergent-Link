import React, { useEffect, useRef, useState } from 'react';
import { SimulationStep } from '../types';

interface VocabularyGraphProps {
  steps: SimulationStep[];
}

interface Node {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface Link {
  source: Node;
  target: Node;
}

const VocabularyGraph: React.FC<VocabularyGraphProps> = ({ steps }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nodeCount, setNodeCount] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Build Graph Data
    const nodesMap = new Map<string, Node>();
    const links: Link[] = [];

    steps.forEach(step => {
        // Simple heuristic: extract apparent symbols (uppercase or special chars)
        // or just use the vocabulary map keys
        const symbols = Object.keys(step.usedVocabulary);
        
        // Add nodes
        symbols.forEach(sym => {
            if (!nodesMap.has(sym)) {
                nodesMap.set(sym, {
                    id: sym,
                    x: Math.random() * canvas.width,
                    y: Math.random() * canvas.height,
                    vx: 0,
                    vy: 0,
                    radius: 5 + Math.random() * 5
                });
            }
        });

        // Add links (co-occurrence in same step)
        for (let i = 0; i < symbols.length; i++) {
            for (let j = i + 1; j < symbols.length; j++) {
                const source = nodesMap.get(symbols[i])!;
                const target = nodesMap.get(symbols[j])!;
                links.push({ source, target });
            }
        }
    });

    const nodes = Array.from(nodesMap.values());
    setNodeCount(nodes.length);

    // 2. Simple Force Simulation Loop
    let animationFrameId: number;

    const tick = () => {
        if (!ctx) return;

        // Clear
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Physics params
        const repulsion = 100;
        const springLength = 80;
        const springStrength = 0.05;
        const centerStrength = 0.01;
        const friction = 0.9;

        // Forces
        for (let i = 0; i < nodes.length; i++) {
            const nodeA = nodes[i];
            
            // Repulsion (Node-Node)
            for (let j = i + 1; j < nodes.length; j++) {
                const nodeB = nodes[j];
                const dx = nodeB.x - nodeA.x;
                const dy = nodeB.y - nodeA.y;
                const dist = Math.sqrt(dx * dx + dy * dy) || 1;
                
                if (dist < 150) {
                    const force = repulsion / (dist * dist);
                    const fx = (dx / dist) * force;
                    const fy = (dy / dist) * force;
                    
                    nodeA.vx -= fx;
                    nodeA.vy -= fy;
                    nodeB.vx += fx;
                    nodeB.vy += fy;
                }
            }

            // Center Gravity
            nodeA.vx += (canvas.width / 2 - nodeA.x) * centerStrength;
            nodeA.vy += (canvas.height / 2 - nodeA.y) * centerStrength;
        }

        // Spring (Links)
        links.forEach(link => {
            const dx = link.target.x - link.source.x;
            const dy = link.target.y - link.source.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            const offset = dist - springLength;
            
            const fx = (dx / dist) * offset * springStrength;
            const fy = (dy / dist) * offset * springStrength;

            link.source.vx += fx;
            link.source.vy += fy;
            link.target.vx -= fx;
            link.target.vy -= fy;
        });

        // Update Positions & Draw
        // Draw Links
        ctx.strokeStyle = '#334155';
        ctx.beginPath();
        links.forEach(link => {
            ctx.moveTo(link.source.x, link.source.y);
            ctx.lineTo(link.target.x, link.target.y);
        });
        ctx.stroke();

        // Draw Nodes
        nodes.forEach(node => {
            node.vx *= friction;
            node.vy *= friction;
            node.x += node.vx;
            node.y += node.vy;

            // Bounds check
            node.x = Math.max(10, Math.min(canvas.width - 10, node.x));
            node.y = Math.max(10, Math.min(canvas.height - 10, node.y));

            ctx.beginPath();
            ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#6366f1';
            ctx.fill();
            ctx.strokeStyle = '#818cf8';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Text
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '10px monospace';
            ctx.fillText(node.id, node.x + 10, node.y + 3);
        });

        animationFrameId = requestAnimationFrame(tick);
    };

    tick();

    return () => cancelAnimationFrame(animationFrameId);

  }, [steps]);

  return (
    <div className="w-full h-full relative bg-slate-900 rounded-xl overflow-hidden border border-slate-700 flex flex-col">
       <div className="absolute top-4 left-4 z-10 pointer-events-none">
           <h3 className="text-slate-300 text-xs font-semibold uppercase tracking-wider">
               Symbol Knowledge Graph
           </h3>
           <p className="text-[10px] text-slate-500">
               Nodes: {nodeCount} | Force-directed Layout
           </p>
       </div>
       <canvas 
        ref={canvasRef} 
        width={800} 
        height={400} 
        className="w-full h-full object-cover"
       />
    </div>
  );
};

export default VocabularyGraph;