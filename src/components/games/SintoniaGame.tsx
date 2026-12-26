import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, UserPlus } from 'lucide-react';
import {
  normalizeWord,
  SINTONIA_SYNONYM_GROUPS,
  SINTONIA_THEMES,
} from '../../data/gameCatalog';
import { realtimeClient } from '../../services/realtimeClient';
import { RoundRevealPayload, SubmissionPayload, UserProfile } from '../../types/game';
import { AvatarBadge } from '../AvatarBadge';
import { GameHeader } from './GameHeader';

interface SintoniaGameProps {
  matchId: string;
  seed: number;
  currentUser: UserProfile;
  onlinePlayers: UserProfile[];
  onScoreSaved: (points: number, incrementGames?: boolean) => void;
  onExit: () => void;
}

const BOT_WORDS_BY_THEME: Record<string, string[]> = {
  Praia: ['Mar', 'Areia', 'Sol'],
  'Café': ['Xícara', 'Expresso', 'Manhã'],
  Viagem: ['Mala', 'Avião', 'Férias'],
  Cinema: ['Pipoca', 'Filme', 'Tela'],
  Domingo: ['Descanso', 'Família', 'Almoço'],
  Chuva: ['Guarda-chuva', 'Cobertor', 'Café'],
  Festa: ['Música', 'Bolo', 'Amigos'],
  'Música': ['Violão', 'Show', 'Fone'],
  Madrugada: ['Lua', 'Sono', 'Silêncio'],
  Inverno: ['Casaco', 'Chocolate', 'Frio'],
};

function areValidatedSynonyms(wordA: string, wordB: string): boolean {
  const normA = normalizeWord(wordA);
  const normB = normalizeWord(wordB);
  if (!normA || !normB || normA === normB) return false;
  return SINTONIA_SYNONYM_GROUPS.some(
    (group) => group.includes(normA) && group.includes(normB)
  );
}

export const SintoniaGame: React.FC<SintoniaGameProps> = ({
  matchId,
  seed,
  currentUser,
  onlinePlayers,
  onScoreSaved,
  onExit,
}) => {
  const theme = SINTONIA_THEMES[seed % SINTONIA_THEMES.length];
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [word, setWord] = useState('');
  const [locked, setLocked] = useState(false);
  const [wordsByUid, setWordsByUid] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState(false);
  const [pointsByUid, setPointsByUid] = useState<Record<string, number>>({});
  const [synonymBonusApplied, setSynonymBonusApplied] = useState(false);
  const scoredRef = useRef(false);

  const wordRef = useRef(word);
  wordRef.current = word;

  useEffect(() => {
    const botWords: Record<string, string> = {};
    const bank = BOT_WORDS_BY_THEME[theme] ?? ['Sintonia', 'Alegria'];
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, idx) => {
        botWords[bot.uid] = bank[(seed + idx) % bank.length];
      });
    if (Object.keys(botWords).length > 0) {
      setWordsByUid((prev) => ({ ...botWords, ...prev }));
    }
  }, [onlinePlayers, seed, theme]);

  useEffect(() => {
    const unsubscribe = realtimeClient.onEvent((envelope) => {
      if (envelope.type === 'SUBMISSION_LOCKED') {
        const payload = envelope.payload as SubmissionPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'sintonia_palavras') return;
        setWordsByUid((prev) => ({
          ...prev,
          [payload.uid]: String(payload.data ?? ''),
        }));
      }
      if (envelope.type === 'ROUND_REVEALED') {
        const payload = envelope.payload as RoundRevealPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'sintonia_palavras') return;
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

  const lockWord = useCallback(() => {
    if (locked) return;
    const clean = wordRef.current.trim();
    setLocked(true);
    setWordsByUid((prev) => ({ ...prev, [currentUser.uid]: clean }));

    realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
      matchId,
      gameId: 'sintonia_palavras',
      uid: currentUser.uid,
      phase: 'submit',
      data: clean,
    });
  }, [currentUser.uid, locked, matchId]);

  useEffect(() => {
    if (revealed) return;
    if (secondsLeft <= 0) {
      if (!locked) lockWord();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, locked, revealed, lockWord]);

  const computedResults = useMemo(() => {
    const scores: Record<string, number> = {};

    onlinePlayers.forEach((player) => {
      const myWord = normalizeWord(wordsByUid[player.uid] ?? '');
      if (!myWord) {
        scores[player.uid] = 0;
        return;
      }

      const samePairOthers = player.pairCode
        ? onlinePlayers.filter(
            (other) => other.uid !== player.uid && other.pairCode === player.pairCode
          )
        : [];

      const comparisonPool =
        samePairOthers.length > 0
          ? samePairOthers
          : onlinePlayers.filter((other) => other.uid !== player.uid);

      let bestPoints = 0;
      comparisonPool.forEach((other) => {
        const otherWord = normalizeWord(wordsByUid[other.uid] ?? '');
        if (!otherWord) return;
        if (myWord === otherWord) {
          bestPoints = Math.max(bestPoints, 5);
        } else if (areValidatedSynonyms(myWord, otherWord)) {
          bestPoints = Math.max(bestPoints, 3);
        }
      });

      scores[player.uid] = bestPoints;
    });

    return scores;
  }, [onlinePlayers, wordsByUid]);

  const allSubmitted = onlinePlayers.every((p) => wordsByUid[p.uid] !== undefined);

  const handleReveal = useCallback(() => {
    setPointsByUid(computedResults);
    setRevealed(true);
    realtimeClient.emit<RoundRevealPayload>('ROUND_REVEALED', {
      matchId,
      gameId: 'sintonia_palavras',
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

  const handleManualSynonymAccept = () => {
    if (synonymBonusApplied || (pointsByUid[currentUser.uid] ?? 0) >= 3) return;
    setSynonymBonusApplied(true);
    setPointsByUid((prev) => ({
      ...prev,
      [currentUser.uid]: 3,
    }));
    onScoreSaved(3, false);
  };

  return (
    <div className="space-y-4 max-w-xl mx-auto">
      <GameHeader
        title="Sintonia de Palavras"
        subtitle="5 pts coincidência exata, 3 pts sinônimo validado."
        secondsLeft={secondsLeft}
        urgentThreshold={5}
        hideTimer={revealed}
        onExit={onExit}
      />

      <div className="rounded-2xl bg-navy text-white p-6 text-center">
        <div className="text-xs font-bold text-gold tracking-wide">
          Tema da rodada
        </div>
        <div className="text-3xl font-extrabold mt-1 tracking-tight">{theme}</div>
      </div>

      {!revealed ? (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          {onlinePlayers.length < 2 && (
            <div className="rounded-xl bg-surface border border-line p-3.5 flex items-center justify-between gap-3">
              <span className="text-xs text-muted">
                Sem outro jogador na sala? Teste com um par demo.
              </span>
              <button
                type="button"
                onClick={() => realtimeClient.addDemoBot()}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-line text-xs font-bold text-navy hover:bg-line/50 inline-flex items-center gap-1.5 shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Bot demo
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-navy mb-1.5" htmlFor="sintonia-word">
              Primeira palavra que vem à mente
            </label>
            <input
              id="sintonia-word"
              type="text"
              maxLength={30}
              disabled={locked}
              placeholder="Digite apenas uma palavra..."
              value={word}
              onChange={(e) => setWord(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !locked) {
                  e.preventDefault();
                  lockWord();
                }
              }}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-line bg-white text-navy text-base font-semibold placeholder:text-muted/60 placeholder:font-normal disabled:bg-surface disabled:text-muted"
            />
          </div>

          {!locked ? (
            <button
              type="button"
              onClick={lockWord}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
            >
              Enviar palavra
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Palavra travada ({Object.keys(wordsByUid).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={handleReveal}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
              >
                Revelar sintonia agora
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-navy">Sintonia Revelada</h3>
            <span className="text-sm font-extrabold text-navy tabular-nums">
              Você: +{pointsByUid[currentUser.uid] ?? 0} pts
            </span>
          </div>

          <div className="space-y-2.5">
            {onlinePlayers.map((player) => {
              const pts = pointsByUid[player.uid] ?? 0;
              return (
                <div
                  key={player.uid}
                  className="rounded-xl bg-surface border border-line p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge avatarId={player.avatarId} size="md" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-muted truncate">
                        {player.nickname}
                      </div>
                      <div className="text-base font-extrabold text-navy truncate">
                        {wordsByUid[player.uid]?.trim() || 'sem resposta'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-extrabold tabular-nums shrink-0 ${
                      pts > 0 ? 'text-win' : 'text-muted'
                    }`}
                  >
                    +{pts} pts
                  </span>
                </div>
              );
            })}
          </div>

          {(pointsByUid[currentUser.uid] ?? 0) === 0 &&
            onlinePlayers.length >= 2 &&
            wordsByUid[currentUser.uid]?.trim() && (
              <button
                type="button"
                onClick={handleManualSynonymAccept}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gold-soft border border-gold text-navy text-sm font-bold hover:bg-amber-100 transition-colors inline-flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                Validar como sinônimo com a sala (+3 pts)
              </button>
            )}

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
