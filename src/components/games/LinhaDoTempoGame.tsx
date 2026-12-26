import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { TIMELINE_DECKS } from '../../data/gameCatalog';
import { realtimeClient } from '../../services/realtimeClient';
import {
  RoundRevealPayload,
  SubmissionPayload,
  TimelineCard,
  UserProfile,
} from '../../types/game';
import { AvatarBadge } from '../AvatarBadge';
import { GameHeader } from './GameHeader';

interface LinhaDoTempoGameProps {
  matchId: string;
  seed: number;
  currentUser: UserProfile;
  onlinePlayers: UserProfile[];
  onScoreSaved: (points: number) => void;
  onExit: () => void;
}

function deterministicShuffle(cards: TimelineCard[], seed: number): TimelineCard[] {
  const arr = [...cards];
  let currentSeed = seed + 17;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280;
    const j = currentSeed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const alreadySorted = arr.every(
    (card, idx) => idx === 0 || arr[idx - 1].year <= card.year
  );
  if (alreadySorted && arr.length >= 2) {
    [arr[0], arr[arr.length - 1]] = [arr[arr.length - 1], arr[0]];
  }
  return arr;
}

export const LinhaDoTempoGame: React.FC<LinhaDoTempoGameProps> = ({
  matchId,
  seed,
  currentUser,
  onlinePlayers,
  onScoreSaved,
  onExit,
}) => {
  const deck = useMemo(() => TIMELINE_DECKS[seed % TIMELINE_DECKS.length], [seed]);
  const sortedDeck = useMemo(() => [...deck].sort((a, b) => a.year - b.year), [deck]);

  const [cards, setCards] = useState<TimelineCard[]>(() =>
    deterministicShuffle(deck, seed)
  );
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [locked, setLocked] = useState(false);
  const [ordersByUid, setOrdersByUid] = useState<Record<string, string[]>>({});
  const [revealed, setRevealed] = useState(false);
  const [pointsByUid, setPointsByUid] = useState<Record<string, number>>({});
  const scoredRef = useRef(false);

  const cardsRef = useRef(cards);
  cardsRef.current = cards;

  useEffect(() => {
    const botOrders: Record<string, string[]> = {};
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, idx) => {
        const shuffled = deterministicShuffle(deck, seed + idx + 3);
        botOrders[bot.uid] = shuffled.map((c) => c.id);
      });
    if (Object.keys(botOrders).length > 0) {
      setOrdersByUid((prev) => ({ ...botOrders, ...prev }));
    }
  }, [deck, onlinePlayers, seed]);

  useEffect(() => {
    const unsubscribe = realtimeClient.onEvent((envelope) => {
      if (envelope.type === 'SUBMISSION_LOCKED') {
        const payload = envelope.payload as SubmissionPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'linha_do_tempo') return;
        setOrdersByUid((prev) => ({
          ...prev,
          [payload.uid]: payload.data as string[],
        }));
      }
      if (envelope.type === 'ROUND_REVEALED') {
        const payload = envelope.payload as RoundRevealPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'linha_do_tempo') return;
        setPointsByUid(payload.resultsByUid);
        setRevealed(true);
        if (!scoredRef.current) {
          scoredRef.current = true;
          onScoreSaved(payload.resultsByUid[currentUser.uid] ?? 0);
        }
      }
    });
    return unsubscribe;
  }, [currentUser.uid, matchId, onScoreSaved]);

  const moveCard = (index: number, direction: -1 | 1) => {
    if (locked) return;
    const target = index + direction;
    if (target < 0 || target >= cards.length) return;
    setCards((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const lockOrder = useCallback(() => {
    if (locked) return;
    setLocked(true);
    const orderedIds = cardsRef.current.map((c) => c.id);
    setOrdersByUid((prev) => ({ ...prev, [currentUser.uid]: orderedIds }));

    realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
      matchId,
      gameId: 'linha_do_tempo',
      uid: currentUser.uid,
      phase: 'submit',
      data: orderedIds,
    });
  }, [currentUser.uid, locked, matchId]);

  useEffect(() => {
    if (revealed) return;
    if (secondsLeft <= 0) {
      if (!locked) lockOrder();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, locked, revealed, lockOrder]);

  const computedResults = useMemo(() => {
    const scores: Record<string, number> = {};
    onlinePlayers.forEach((player) => {
      const submittedOrder = ordersByUid[player.uid];
      if (!submittedOrder) {
        scores[player.uid] = 0;
        return;
      }
      let exactMatches = 0;
      sortedDeck.forEach((card, idx) => {
        if (submittedOrder[idx] === card.id) {
          exactMatches += 1;
        }
      });
      const bonus = exactMatches === 5 ? 3 : 0;
      scores[player.uid] = exactMatches + bonus;
    });
    return scores;
  }, [onlinePlayers, ordersByUid, sortedDeck]);

  const allSubmitted = onlinePlayers.every((p) => Boolean(ordersByUid[p.uid]));

  const handleReveal = useCallback(() => {
    setPointsByUid(computedResults);
    setRevealed(true);
    realtimeClient.emit<RoundRevealPayload>('ROUND_REVEALED', {
      matchId,
      gameId: 'linha_do_tempo',
      resultsByUid: computedResults,
    });
    if (!scoredRef.current) {
      scoredRef.current = true;
      onScoreSaved(computedResults[currentUser.uid] ?? 0);
    }
  }, [computedResults, currentUser.uid, matchId, onScoreSaved]);

  useEffect(() => {
    if (locked && allSubmitted && !revealed) {
      handleReveal();
    }
  }, [locked, allSubmitted, revealed, handleReveal]);

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <GameHeader
        title="Linha do Tempo"
        subtitle="Ordene do mais antigo (1) para o mais recente (5). 1 pt por posição exata e +3 bônus se acertar 5/5."
        secondsLeft={secondsLeft}
        urgentThreshold={10}
        hideTimer={revealed}
        onExit={onExit}
      />

      {!revealed ? (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-3">
          {cards.map((card, idx) => (
            <div
              key={card.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-surface border border-line p-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-gold text-navy font-mono text-sm font-extrabold tabular-nums flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <span className="text-sm sm:text-[15px] font-semibold text-navy leading-snug">
                  {card.title}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={locked || idx === 0}
                  onClick={() => moveCard(idx, -1)}
                  aria-label="Mover para cima"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-line text-navy hover:bg-line/50 disabled:opacity-35 flex items-center justify-center transition-colors"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={locked || idx === cards.length - 1}
                  onClick={() => moveCard(idx, 1)}
                  aria-label="Mover para baixo"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white border border-line text-navy hover:bg-line/50 disabled:opacity-35 flex items-center justify-center transition-colors"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            </div>
          ))}

          {!locked ? (
            <button
              type="button"
              onClick={lockOrder}
              className="w-full min-h-[48px] mt-2 px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
            >
              Confirmar ordem cronológica
            </button>
          ) : (
            <div className="space-y-2.5 pt-1">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Ordem travada ({Object.keys(ordersByUid).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={handleReveal}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
              >
                Revelar gabarito agora
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-navy">Ordem Correta</h3>
            <span className="text-sm font-extrabold text-navy tabular-nums">
              Você: +{pointsByUid[currentUser.uid] ?? 0} pts
            </span>
          </div>

          <div className="space-y-2.5">
            {sortedDeck.map((card, idx) => {
              const myCardId = ordersByUid[currentUser.uid]?.[idx];
              const isCorrect = myCardId === card.id;
              return (
                <div
                  key={card.id}
                  className={`rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                    isCorrect
                      ? 'bg-emerald-50 border-win/40'
                      : 'bg-surface border-line'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-navy tabular-nums">
                      #{idx + 1} · {card.year}
                    </div>
                    <div className="text-sm font-semibold text-navy mt-0.5 leading-snug">
                      {card.title}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-extrabold tabular-nums shrink-0 ${
                      isCorrect ? 'text-win' : 'text-muted'
                    }`}
                  >
                    {isCorrect ? '+1 pt' : 'Errou'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-line/70 space-y-2">
            {onlinePlayers.map((player) => (
              <div
                key={player.uid}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <AvatarBadge avatarId={player.avatarId} size="sm" />
                  <span className="font-bold text-navy text-sm">{player.nickname}</span>
                </div>
                <span className="text-sm font-extrabold text-win tabular-nums">
                  +{pointsByUid[player.uid] ?? 0} pts
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={onExit}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
          >
            Concluir e voltar aos jogos
          </button>
        </div>
      )}
    </div>
  );
};
