import React from 'react';
import type { EnginePhase } from '../types/vox';

interface BottomHudProps {
  phase: EnginePhase;
  modelReady: boolean;
}

export const BottomHud: React.FC<BottomHudProps> = ({ phase, modelReady }) => {
  const audioStatus =
    phase === 'listening'
      ? 'Capturing'
      : phase === 'processing'
        ? 'Analyzing'
        : 'Ready';

  const items = [
    { label: 'Speech Engine', value: 'Active' },
    { label: 'Audio Processing', value: audioStatus },
    { label: 'AI Model', value: modelReady ? 'Loaded' : 'Standby' },
    { label: 'System Status', value: 'Operational' },
  ];

  return (
    <footer className="relative z-20 shrink-0 border-t border-white/[0.07] bg-[#06070A]/80 backdrop-blur-xl px-4 sm:px-10 lg:px-14 py-2.5">
      <div className="max-w-[1440px] mx-auto grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 sm:gap-0 sm:divide-x sm:divide-white/[0.08]">
        {items.map((item) => (
          <div
            key={item.label}
            className="min-w-0 flex items-center justify-between sm:justify-center gap-1.5 sm:gap-2 sm:px-4 text-[9.5px] sm:text-[11px] uppercase tracking-[0.08em] sm:tracking-[0.14em]"
          >
            <span className="text-slate-500 whitespace-nowrap truncate">{item.label}:</span>
            <span className="text-slate-200 font-medium whitespace-nowrap tabular-nums shrink-0">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    </footer>
  );
};
