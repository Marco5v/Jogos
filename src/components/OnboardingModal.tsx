import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AVATAR_PRESETS } from '../data/gameCatalog';
import { AvatarId, UserProfile } from '../types/game';
import { AvatarBadge } from './AvatarBadge';

interface OnboardingModalProps {
  initialProfile: UserProfile | null;
  initialRoomCode: string;
  onComplete: (profile: UserProfile, roomCode: string) => void;
  onClose?: () => void;
  inline?: boolean;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialProfile,
  initialRoomCode,
  onComplete,
  onClose,
  inline = false,
}) => {
  const [nickname, setNickname] = useState(initialProfile?.nickname ?? '');
  const [avatarId, setAvatarId] = useState<AvatarId>(
    initialProfile?.avatarId ?? 'avatar_01'
  );
  const [pairCode, setPairCode] = useState(initialProfile?.pairCode ?? '');
  const [roomCode, setRoomCode] = useState(initialRoomCode || 'SALA-HOJE');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (trimmed.length < 2 || trimmed.length > 20) {
      setError('Digite um apelido entre 2 e 20 caracteres.');
      return;
    }

    const cleanRoom = roomCode.trim().toUpperCase().replace(/\s+/g, '-') || 'SALA-HOJE';
    const cleanPair = pairCode.trim().toUpperCase().replace(/\s+/g, '') || null;

    const uid =
      initialProfile?.uid ??
      `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    onComplete(
      {
        uid,
        nickname: trimmed,
        avatarId,
        pairCode: cleanPair,
        online: true,
        lastSeenAt: new Date().toISOString(),
      },
      cleanRoom
    );
  };

  const formCard = (
    <div className="w-full max-w-md bg-white rounded-2xl border border-line p-6 shadow-xl">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-navy text-balance">
            {initialProfile ? 'Editar perfil e sala' : 'Entrar na Dupla Diária'}
          </h2>
          <p className="text-sm text-muted mt-1 leading-relaxed">
            Escolha seu apelido e avatar para disputar o ranking de hoje.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-surface text-navy hover:bg-line/60 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-bold text-navy mb-1.5" htmlFor="nickname-input">
            Apelido (2 a 20 caracteres)
          </label>
          <input
            id="nickname-input"
            type="text"
            maxLength={20}
            placeholder="Ex: Marina"
            value={nickname}
            onChange={(e) => {
              setNickname(e.target.value);
              if (error) setError('');
            }}
            required
            className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-line bg-white text-navy text-[15px] placeholder:text-muted/60 focus:border-navy transition-colors"
          />
        </div>

        <div>
          <span className="block text-sm font-bold text-navy mb-2">Escolha seu avatar</span>
          <div className="grid grid-cols-4 gap-2.5">
            {AVATAR_PRESETS.map((preset) => {
              const selected = avatarId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAvatarId(preset.id)}
                  className={`min-h-[76px] rounded-xl p-2 flex flex-col items-center justify-center gap-1.5 border transition-colors ${
                    selected
                      ? 'border-gold bg-gold-soft ring-2 ring-gold/30'
                      : 'border-line bg-surface hover:border-navy/30'
                  }`}
                >
                  <AvatarBadge avatarId={preset.id} size="md" />
                  <span className="text-[11px] font-semibold text-navy leading-none">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-bold text-navy mb-1.5" htmlFor="room-input">
              Código da sala
            </label>
            <input
              id="room-input"
              type="text"
              maxLength={16}
              placeholder="SALA-HOJE"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border border-line bg-white text-navy font-mono text-sm uppercase placeholder:text-muted/60 focus:border-navy transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-navy mb-1.5" htmlFor="pair-input">
              Código do par
            </label>
            <input
              id="pair-input"
              type="text"
              maxLength={12}
              placeholder="Opcional"
              value={pairCode}
              onChange={(e) => setPairCode(e.target.value.toUpperCase())}
              className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border border-line bg-white text-navy font-mono text-sm uppercase placeholder:text-muted/60 focus:border-navy transition-colors"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="text-sm font-semibold text-loss bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft active:scale-[0.99] transition-all"
        >
          {initialProfile ? 'Salvar alterações' : 'Entrar na sala'}
        </button>
      </form>
    </div>
  );

  if (inline) {
    return (
      <div className="min-h-[calc(100vh-120px)] flex items-center justify-center py-6 px-4">
        {formCard}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-navy/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      {formCard}
    </div>
  );
};
