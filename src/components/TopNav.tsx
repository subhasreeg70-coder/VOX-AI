import React from 'react';
import type { NavTab } from '../types/vox';

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  modelReady: boolean;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'home', label: 'HOME' },
  { id: 'voice', label: 'VOICE LAB' },
  { id: 'emotion', label: 'EMOTION' },
  { id: 'history', label: 'HISTORY' },
  { id: 'about', label: 'ABOUT' },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  modelReady,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full shrink-0 bg-[#030305]/75 backdrop-blur-xl">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 h-16 flex items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr] gap-4 lg:gap-6">
        {/* Left: VOX AI Logo with Minimal Waveform Icon */}
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group focus-visible:outline-none"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-slate-200 group-hover:text-white transition-colors"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="4" y1="10" x2="4" y2="14" />
              <line x1="8" y1="7" x2="8" y2="17" />
              <line x1="12" y1="4" x2="12" y2="20" />
              <line x1="16" y1="7" x2="16" y2="17" />
              <line x1="20" y1="10" x2="20" y2="14" />
            </svg>
            <span className="text-xs sm:text-[13px] font-light uppercase tracking-[0.36em] text-slate-200 group-hover:text-white group-hover:drop-shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-all duration-300">
              VOX AI
            </span>
          </button>
        </div>

        {/* Center: Horizontal Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center justify-center gap-6 lg:gap-10"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeTab === item.id ||
              (activeTab === 'settings' && item.id === 'about');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1.5 text-[10px] lg:text-[11px] font-light uppercase tracking-[0.28em] whitespace-nowrap shrink-0 transition-all duration-300 cursor-pointer focus-visible:outline-none ${
                  isActive
                    ? 'text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.65)]'
                    : 'text-slate-400/80 hover:text-slate-100 hover:drop-shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                }`}
              >
                {item.label}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 64 8"
                  preserveAspectRatio="none"
                  className={`pointer-events-none absolute left-[calc(50%-0.14em)] -translate-x-1/2 -bottom-1 h-[6px] transition-all duration-300 drop-shadow-[0_0_6px_rgba(255,255,255,0.78)] ${
                    isActive ? 'w-[calc(100%-0.1em)] opacity-100' : 'w-0 opacity-0'
                  }`}
                >
                  <defs>
                    <linearGradient
                      id={`voxNavArc-${item.id}`}
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
                      <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                      <stop offset="100%" stopColor="#ffffff" stopOpacity="0.48" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 2 2 Q 32 6.8 62 2"
                    fill="none"
                    stroke={`url(#voxNavArc-${item.id})`}
                    strokeWidth="1.35"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            );
          })}
        </nav>

        {/* Right: AI System Online Indicator */}
        <div className="flex items-center justify-end gap-2 whitespace-nowrap shrink-0 text-[10px] uppercase tracking-[0.22em] text-slate-300/85 font-light">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              modelReady
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                : 'bg-amber-400'
            }`}
            aria-hidden="true"
          />
          <span>{modelReady ? 'AI SYSTEM ONLINE' : 'AI STANDBY'}</span>
        </div>
      </div>

      {/* Mobile Nav Row */}
      <nav
        aria-label="Mobile Navigation"
        className="flex md:hidden items-center px-6 pb-2.5 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center justify-center gap-4 sm:gap-6 mx-auto min-w-max">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeTab === item.id ||
              (activeTab === 'settings' && item.id === 'about');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-[10px] font-light uppercase tracking-[0.24em] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive ? 'text-white' : 'text-slate-400'
                }`}
              >
                {item.label}
                {isActive && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 64 8"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute left-[calc(50%-0.12em)] -translate-x-1/2 -bottom-1 w-[calc(100%-0.1em)] h-[6px] drop-shadow-[0_0_6px_rgba(255,255,255,0.75)]"
                  >
                    <defs>
                      <linearGradient
                        id={`voxNavArcMob-${item.id}`}
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="0%"
                      >
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
                        <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.48" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 2 2 Q 32 6.8 62 2"
                      fill="none"
                      stroke={`url(#voxNavArcMob-${item.id})`}
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Hairline bottom separation */}
      <div
        aria-hidden="true"
        className="w-full h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent"
      />
    </header>
  );
};
