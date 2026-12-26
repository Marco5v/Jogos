import React from 'react';
import { Trophy } from 'lucide-react';
import { GAME_CATALOG } from '../data/gameCatalog';
import { DailyRankingEntry } from '../types/game';
import { AvatarBadge } from './AvatarBadge';

interface DailyRankingBoardProps {
  dateKey: string;
  roomCode: string;
  currentUid: string;
  entries: DailyRankingEntry[];
}

const SHORT_GAME_LABELS = ['Stop', 'Frase', 'Sintonia', 'Fato', 'Tempo'];

export const DailyRankingBoard: React.FC<DailyRankingBoardProps> = ({
  dateKey,
  roomCode,
  currentUid,
  entries,
}) => {
  const pairTotals = new Map<
    string,
    { pairCode: string; members: string[]; totalPoints: number }
  >();

  entries.forEach((entry) => {
    if (!entry.pairCode) return;
    const prev = pairTotals.get(entry.pairCode) ?? {
      pairCode: entry.pairCode,
      members: [],
      totalPoints: 0,
    };
    prev.members.push(entry.nickname);
    prev.totalPoints += entry.totalPoints;
    pairTotals.set(entry.pairCode, prev);
  });

  const pairsList = Array.from(pairTotals.values()).sort(
    (a, b) => b.totalPoints - a.totalPoints
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-line p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-gold" />
            <h2 className="text-lg font-extrabold text-navy tracking-tight">
              Ranking Diário
            </h2>
          </div>
          <p className="text-sm text-muted mt-1">
            Sala {roomCode} · {dateKey} (America/Fortaleza) · Soma dos 5 jogos
          </p>
        </div>
        <div className="text-sm font-bold text-navy tabular-nums">
          {entries.length} {entries.length === 1 ? 'jogador' : 'jogadores'}
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="rounded-2xl bg-white border border-line p-10 text-center">
          <p className="text-base font-bold text-navy">
            Nenhuma pontuação registrada hoje
          </p>
          <p className="text-sm text-muted mt-1.5 max-w-sm mx-auto">
            Dispute qualquer um dos 5 jogos na aba Jogos para aparecer no placar de hoje.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className={`${pairsList.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-3`}>
            {entries.map((entry, idx) => {
              const isMe = entry.uid === currentUid;
              const rank = idx + 1;

              return (
                <article
                  key={entry.uid}
                  className={`rounded-2xl bg-white p-4 sm:p-5 border transition-colors ${
                    rank === 1
                      ? 'border-gold ring-1 ring-gold/30'
                      : isMe
                      ? 'border-navy/40'
                      : 'border-line'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg font-mono text-sm font-bold tabular-nums flex items-center justify-center shrink-0 ${
                          rank === 1
                            ? 'bg-gold text-navy'
                            : 'bg-surface text-navy'
                        }`}
                      >
                        {rank}
                      </span>

                      <AvatarBadge avatarId={entry.avatarId} size="md" />

                      <div className="min-w-0">
                        <div className="font-bold text-navy text-[15px] truncate">
                          {entry.nickname}
                          {isMe ? ' (você)' : ''}
                        </div>
                        <div className="text-xs text-muted flex items-center flex-wrap gap-x-2 mt-0.5 tabular-nums">
                          <span>
                            {entry.gamesPlayedCount}{' '}
                            {entry.gamesPlayedCount === 1 ? 'partida' : 'partidas'}
                          </span>
                          {entry.pairCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-semibold text-navy/80">
                                Par {entry.pairCode}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-2xl font-extrabold text-navy tabular-nums leading-none">
                        {entry.totalPoints}
                      </div>
                      <div className="text-[11px] font-semibold text-muted mt-1">
                        pontos
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-line/70 grid grid-cols-5 gap-2">
                    {GAME_CATALOG.map((g, gIdx) => (
                      <div
                        key={g.id}
                        title={g.title}
                        className="rounded-lg bg-surface py-2 px-1 text-center"
                      >
                        <div className="text-[10px] font-semibold text-muted truncate">
                          {SHORT_GAME_LABELS[gIdx]}
                        </div>
                        <div className="text-sm font-bold text-navy tabular-nums mt-0.5">
                          {entry.breakdownByGame[g.id] ?? 0}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          {pairsList.length > 0 && (
            <aside className="rounded-2xl bg-white border border-line p-5">
              <h3 className="text-base font-bold text-navy">
                Soma por dupla
              </h3>
              <p className="text-xs text-muted mt-1 mb-4">
                Bônus informativo para quem vinculou o mesmo código de par.
              </p>

              <div className="divide-y divide-line/70">
                {pairsList.map((pair, idx) => (
                  <div
                    key={pair.pairCode}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-mono font-bold text-navy">
                        {idx + 1}. {pair.pairCode}
                      </div>
                      <div className="text-xs text-muted truncate">
                        {pair.members.join(' e ')}
                      </div>
                    </div>
                    <div className="text-sm font-extrabold text-navy tabular-nums shrink-0">
                      {pair.totalPoints} pts
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
};
