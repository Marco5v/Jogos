import React from 'react';
import { getAvatarPreset } from '../data/gameCatalog';
import { AvatarId } from '../types/game';

interface AvatarBadgeProps {
  avatarId: AvatarId;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-7 h-7 text-sm',
  md: 'w-10 h-10 text-xl',
  lg: 'w-14 h-14 text-3xl',
};

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({ avatarId, size = 'md' }) => {
  const preset = getAvatarPreset(avatarId);
  return (
    <span
      className={`${SIZE_CLASSES[size]} ${preset.bgClass} rounded-full inline-flex items-center justify-center shrink-0 ring-1 ring-navy/10 select-none`}
      aria-label={preset.label}
    >
      {preset.emoji}
    </span>
  );
};
