import React from 'react';
import { ArrowLeft, Timer } from 'lucide-react';

interface GameHeaderProps {
  title: string;
  subtitle: string;
  secondsLeft: number;
  urgentThreshold?: number;
  hideTimer?: boolean;
  onExit: () => void;
  rightSlot?: React.ReactNode;
}

export const GameHeader: React.FC<GameHeaderProps> = ({
  title,
  subtitle,
  secondsLeft,
  urgentThreshold = 8,
  hideTimer = false,
  onExit,
  rightSlot,
}) => {
  const isUrgent = secondsLeft <= urgentThreshold;

  return (
    <div className="rounded-2xl bg-white border border-line p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-surface text-navy text-sm font-bold hover:bg-line/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        {!hideTimer && (
          <div
            className={`min-h-[36px] px-3 py-1 rounded-full font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1.5 shrink-0 ${
              isUrgent ? 'bg-loss text-white' : 'bg-navy text-gold'
            }`}
          >
            <Timer className="w-4 h-4" />
            {secondsLeft}s
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-extrabold text-navy tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-muted mt-0.5 leading-relaxed">{subtitle}</p>
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
};
