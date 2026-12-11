import React from 'react';
import { SignalDirection } from '../types';

interface AmbientBackdropProps {
  activeDirection?: SignalDirection | null;
}

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({ activeDirection }) => {
  const primaryGlow =
    activeDirection === 'BUY'
      ? 'bg-emerald-500/18 dark:bg-emerald-500/18'
      : activeDirection === 'SELL'
        ? 'bg-rose-500/18 dark:bg-rose-500/18'
        : 'bg-blue-500/16 dark:bg-blue-600/18';

  const secondaryGlow =
    activeDirection === 'BUY'
      ? 'bg-teal-400/14 dark:bg-teal-500/14'
      : activeDirection === 'SELL'
        ? 'bg-amber-500/12 dark:bg-red-600/14'
        : 'bg-indigo-500/14 dark:bg-indigo-500/15';

  const waveStroke =
    activeDirection === 'BUY'
      ? 'stroke-emerald-500/20 dark:stroke-emerald-400/15'
      : activeDirection === 'SELL'
        ? 'stroke-rose-500/20 dark:stroke-rose-400/15'
        : 'stroke-blue-500/18 dark:stroke-blue-400/14';

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle coordinate grid with radial edge fade */}
      <div
        className="absolute inset-0 bg-terminal-grid opacity-80"
        style={{
          maskImage: 'radial-gradient(ellipse 80% 70% at 50% 35%, #000 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 35%, #000 35%, transparent 100%)',
        }}
      />

      {/* Top-right drifting atmospheric light field */}
      <div
        className={`absolute -top-32 right-[-8%] w-[560px] h-[560px] rounded-full blur-[120px] transition-colors duration-700 animate-bg-drift-a ${primaryGlow}`}
      />

      {/* Bottom-left counter-drifting light field */}
      <div
        className={`absolute -bottom-40 left-[12%] w-[520px] h-[520px] rounded-full blur-[130px] transition-colors duration-700 animate-bg-drift-b ${secondaryGlow}`}
      />

      {/* Subtle continuous market-wave horizon curves */}
      <div className="absolute inset-x-0 bottom-0 h-56 overflow-hidden opacity-75">
        <div className="w-[200%] h-full flex animate-bg-wave">
          {[0, 1].map((idx) => (
            <svg
              key={idx}
              viewBox="0 0 1200 220"
              preserveAspectRatio="none"
              className="w-1/2 h-full shrink-0"
              fill="none"
            >
              <path
                d="M0 155 C 120 120, 210 185, 330 135 C 450 85, 540 165, 670 112 C 800 60, 910 148, 1040 96 C 1110 68, 1160 118, 1200 155"
                className={`transition-colors duration-700 ${waveStroke}`}
                strokeWidth="1.5"
              />
              <path
                d="M0 185 C 150 150, 260 205, 410 160 C 560 115, 690 190, 840 142 C 970 100, 1090 162, 1200 185"
                className="stroke-slate-400/15 dark:stroke-slate-500/12"
                strokeWidth="1"
              />
            </svg>
          ))}
        </div>
      </div>
    </div>
  );
};
