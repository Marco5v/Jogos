import React from 'react';
import {
  Clock,
  HelpCircle,
  MessageSquareQuote,
  Play,
  Sparkles,
  Type,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GAME_CATALOG } from '../data/gameCatalog';
import {
  DailyRankingEntry,
  GameId,
  MatchStartPayload,
  UserProfile,
} from '../types/game';
import { AvatarBadge } from './AvatarBadge';

interface LobbyGamesProps {
  currentUser: UserProfile;
  onlinePlayers: UserProfile[];
  currentEntry: DailyRankingEntry | undefined;
  activeInvite: MatchStartPayload | null;
  connectionMode: 'supabase_realtime' | 'local_broadcast';
  onStartGame: (gameId: GameId) => void;
  onJoinInvite: (invite: MatchStartPayload) => void;
  onAddDemoBot: () => void;
  onClearDemoBots: () => void;
}

const GAME_ICONS: Record<GameId, React.ReactNode> = {
  adedonha_casais: <Type className="w-5 h-5" />,
  quem_disse: <MessageSquareQuote className="w-5 h-5" />,
  sintonia_palavras: <Sparkles className="w-5 h-5" />,
  falso_ou_fato: <HelpCircle className="w-5 h-5" />,
  linha_do_tempo: <Clock className="w-5 h-5" />,
};

export const LobbyGames: React.FC<LobbyGamesProps> = ({
  currentUser,
  onlinePlayers,
  currentEntry,
  activeInvite,
  connectionMode,
  onStartGame,
  onJoinInvite,
  onAddDemoBot,
  onClearDemoBots,
}) => {
  const hasBots = onlinePlayers.some((p) => p.isBot);
  const invitedGame = activeInvite
    ? GAME_CATALOG.find((g) => g.id === activeInvite.gameId)
    : null;

  return (
    <div className="space-y-5">
      {activeInvite && invitedGame && (
        <section className="rounded-2xl border border-gold bg-gold-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-bold text-navy/80">
              Partida em andamento na sala
            </div>
            <h2 className="text-base font-extrabold text-navy mt-0.5 truncate">
              {invitedGame.title}
            </h2>
            <p className="text-sm text-muted mt-0.5">
              Outro jogador iniciou este desafio agora. Entre para pontuar na mesma rodada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onJoinInvite(activeInvite)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft active:scale-[0.98] transition-all whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4" />
            Entrar agora
          </button>
        </section>
      )}

      <section className="rounded-2xl bg-white border border-line p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-navy" />
              <h2 className="text-base font-bold text-navy tabular-nums">
                Jogadores na sala ({onlinePlayers.length})
              </h2>
            </div>
            <p className="text-xs text-muted mt-1">
              {connectionMode === 'supabase_realtime'
                ? 'Sincronização em tempo real ativa entre dispositivos.'
                : 'Sincronização local ativa. Abra outra aba ou adicione um bot demo para testar.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAddDemoBot}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-surface text-navy border border-line text-xs font-bold hover:bg-line/50 transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Bot demo
            </button>
            {hasBots && (
              <button
                type="button"
                onClick={onClearDemoBots}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white text-loss border border-red-200 text-xs font-bold hover:bg-red-50 transition-colors whitespace-nowrap inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Limpar bots
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
          {onlinePlayers.map((player) => {
            const isMe = player.uid === currentUser.uid;
            return (
              <div
                key={player.uid}
                className={`flex items-center gap-2.5 pr-3.5 pl-1.5 py-1.5 rounded-full shrink-0 border ${
                  isMe ? 'border-navy/25 bg-surface' : 'border-line bg-white'
                }`}
              >
                <AvatarBadge avatarId={player.avatarId} size="sm" />
                <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                  <span className="text-sm font-semibold text-navy">
                    {player.nickname}
                  </span>
                  {isMe && (
                    <span className="text-[11px] font-medium text-muted">você</span>
                  )}
                  {player.isBot && (
                    <span className="text-[11px] font-medium text-muted">bot</span>
                  )}
                  {player.pairCode && (
                    <>
                      <span className="text-muted/40" aria-hidden="true">·</span>
                      <span className="text-[11px] font-mono font-bold text-navy/80">
                        {player.pairCode}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <h2 className="text-lg font-extrabold text-navy tracking-tight">
            Desafios de hoje
          </h2>
          <span className="text-xs font-semibold text-muted tabular-nums">
            Total hoje: {currentEntry?.totalPoints ?? 0} pts
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {GAME_CATALOG.map((game, index) => {
            const scoreToday = currentEntry?.breakdownByGame[game.id] ?? 0;
            return (
              <article
                key={game.id}
                className="rounded-2xl bg-white border border-line p-5 flex flex-col justify-between gap-4 hover:border-navy/30 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl bg-surface text-navy flex items-center justify-center shrink-0">
                      {GAME_ICONS[game.id]}
                    </div>
                    <span className="text-xs font-mono font-semibold text-muted tabular-nums">
                      0{index + 1} · {game.durationSec}s
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-navy mt-3.5 leading-snug">
                    {game.title}
                  </h3>
                  <p className="text-sm text-muted mt-1.5 leading-relaxed">
                    {game.shortDescription}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-line/70 space-y-3">
                  <div className="text-xs text-muted flex items-center flex-wrap gap-x-2 gap-y-1">
                    <span>{game.scoringLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-win tabular-nums">
                      Hoje: {scoreToday} pts
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartGame(game.id)}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4" />
                    Jogar agora
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
