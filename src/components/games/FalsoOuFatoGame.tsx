import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { realtimeClient } from '../../services/realtimeClient';
import { RoundRevealPayload, SubmissionPayload, UserProfile } from '../../types/game';
import { AvatarBadge } from '../AvatarBadge';
import { GameHeader } from './GameHeader';

interface FalsoOuFatoGameProps {
  matchId: string;
  seed: number;
  currentUser: UserProfile;
  onlinePlayers: UserProfile[];
  onScoreSaved: (points: number) => void;
  onExit: () => void;
}

interface StatementEntry {
  text: string;
  isFact: boolean;
}

const BOT_STATEMENTS: StatementEntry[] = [
  { text: 'Já quebrei o mesmo braço duas vezes na infância.', isFact: true },
  { text: 'Aprendi a falar italiano morando seis meses em Roma.', isFact: false },
  { text: 'Nunca experimentei sushi na vida.', isFact: false },
  { text: 'Já ganhei uma rifa de bicicleta na escola.', isFact: true },
];

type Phase = 'write' | 'vote' | 'reveal';

export const FalsoOuFatoGame: React.FC<FalsoOuFatoGameProps> = ({
  matchId,
  seed,
  currentUser,
  onlinePlayers,
  onScoreSaved,
  onExit,
}) => {
  const [phase, setPhase] = useState<Phase>('write');
  const [secondsLeft, setSecondsLeft] = useState(45);
  const [statementText, setStatementText] = useState('');
  const [isFact, setIsFact] = useState(true);
  const [lockedWrite, setLockedWrite] = useState(false);
  const [statementsByUid, setStatementsByUid] = useState<Record<string, StatementEntry>>({});
  const [myGuesses, setMyGuesses] = useState<Record<string, boolean>>({});
  const [lockedVote, setLockedVote] = useState(false);
  const [guessesByVoter, setGuessesByVoter] = useState<Record<string, Record<string, boolean>>>({});
  const [pointsByUid, setPointsByUid] = useState<Record<string, number>>({});
  const scoredRef = useRef(false);

  const statementRef = useRef({ text: statementText, isFact });
  statementRef.current = { text: statementText, isFact };
  const myGuessesRef = useRef(myGuesses);
  myGuessesRef.current = myGuesses;

  useEffect(() => {
    const bots: Record<string, StatementEntry> = {};
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, idx) => {
        bots[bot.uid] = BOT_STATEMENTS[(seed + idx) % BOT_STATEMENTS.length];
      });
    if (Object.keys(bots).length > 0) {
      setStatementsByUid((prev) => ({ ...bots, ...prev }));
    }
  }, [onlinePlayers, seed]);

  useEffect(() => {
    const unsubscribe = realtimeClient.onEvent((envelope) => {
      if (envelope.type === 'SUBMISSION_LOCKED') {
        const payload = envelope.payload as SubmissionPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'falso_ou_fato') return;
        if (payload.phase === 'submit') {
          setStatementsByUid((prev) => ({
            ...prev,
            [payload.uid]: payload.data as StatementEntry,
          }));
        } else if (payload.phase === 'vote') {
          setGuessesByVoter((prev) => ({
            ...prev,
            [payload.uid]: payload.data as Record<string, boolean>,
          }));
        }
      }
      if (envelope.type === 'ROUND_REVEALED') {
        const payload = envelope.payload as RoundRevealPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'falso_ou_fato') return;
        setPointsByUid(payload.resultsByUid);
        setPhase('reveal');
        if (!scoredRef.current) {
          scoredRef.current = true;
          onScoreSaved(payload.resultsByUid[currentUser.uid] ?? 0);
        }
      }
    });
    return unsubscribe;
  }, [currentUser.uid, matchId, onScoreSaved]);

  const submitStatement = useCallback(() => {
    if (lockedWrite) return;
    const entry: StatementEntry = {
      text:
        statementRef.current.text.trim() ||
        'Já passei um ano inteiro sem tomar refrigerante.',
      isFact: statementRef.current.isFact,
    };
    setLockedWrite(true);
    setStatementsByUid((prev) => ({ ...prev, [currentUser.uid]: entry }));

    realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
      matchId,
      gameId: 'falso_ou_fato',
      uid: currentUser.uid,
      phase: 'submit',
      data: entry,
    });
  }, [currentUser.uid, lockedWrite, matchId]);

  const allWritten = onlinePlayers.every((p) => Boolean(statementsByUid[p.uid]));

  useEffect(() => {
    if (phase === 'write' && lockedWrite && allWritten) {
      setPhase('vote');
      setSecondsLeft(30);
    }
  }, [phase, lockedWrite, allWritten]);

  useEffect(() => {
    if (phase !== 'vote') return;
    const botGuesses: Record<string, Record<string, boolean>> = {};
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, bIdx) => {
        const map: Record<string, boolean> = {};
        Object.keys(statementsByUid)
          .filter((uid) => uid !== bot.uid)
          .forEach((authorUid, tIdx) => {
            map[authorUid] = (seed + bIdx + tIdx) % 2 === 0;
          });
        botGuesses[bot.uid] = map;
      });
    if (Object.keys(botGuesses).length > 0) {
      setGuessesByVoter((prev) => ({ ...botGuesses, ...prev }));
    }
  }, [phase, onlinePlayers, statementsByUid, seed]);

  const submitGuesses = useCallback(() => {
    if (lockedVote) return;
    setLockedVote(true);
    const guesses = myGuessesRef.current;
    setGuessesByVoter((prev) => ({ ...prev, [currentUser.uid]: guesses }));

    realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
      matchId,
      gameId: 'falso_ou_fato',
      uid: currentUser.uid,
      phase: 'vote',
      data: guesses,
    });
  }, [currentUser.uid, lockedVote, matchId]);

  useEffect(() => {
    if (phase === 'reveal') return;
    if (secondsLeft <= 0) {
      if (phase === 'write') {
        if (!lockedWrite) submitStatement();
        setPhase('vote');
        setSecondsLeft(30);
      } else if (phase === 'vote') {
        if (!lockedVote) submitGuesses();
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft, lockedWrite, lockedVote, submitStatement, submitGuesses]);

  const computedResults = useMemo(() => {
    const scores: Record<string, number> = {};
    onlinePlayers.forEach((p) => {
      scores[p.uid] = 0;
    });

    Object.entries(statementsByUid).forEach(([authorUid, statement]) => {
      const otherVoters = onlinePlayers.filter((p) => p.uid !== authorUid);
      let fooledCount = 0;

      otherVoters.forEach((voter) => {
        const guess = guessesByVoter[voter.uid]?.[authorUid];
        if (guess === undefined) return;
        if (guess === statement.isFact) {
          scores[voter.uid] = (scores[voter.uid] ?? 0) + 1;
        } else {
          fooledCount += 1;
        }
      });

      scores[authorUid] = (scores[authorUid] ?? 0) + fooledCount;
    });

    return scores;
  }, [onlinePlayers, statementsByUid, guessesByVoter]);

  const allVoted = onlinePlayers.every((p) => Boolean(guessesByVoter[p.uid]));

  const handleReveal = useCallback(() => {
    setPointsByUid(computedResults);
    setPhase('reveal');
    realtimeClient.emit<RoundRevealPayload>('ROUND_REVEALED', {
      matchId,
      gameId: 'falso_ou_fato',
      resultsByUid: computedResults,
    });
    if (!scoredRef.current) {
      scoredRef.current = true;
      onScoreSaved(computedResults[currentUser.uid] ?? 0);
    }
  }, [computedResults, currentUser.uid, matchId, onScoreSaved]);

  useEffect(() => {
    if (phase === 'vote' && lockedVote && allVoted) {
      handleReveal();
    }
  }, [phase, lockedVote, allVoted, handleReveal]);

  const statementsToVote = Object.entries(statementsByUid).filter(
    ([uid]) => uid !== currentUser.uid
  );

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <GameHeader
        title="Falso ou Fato?"
        subtitle="1 pt por acerto. +1 pt para o autor por cada jogador enganado."
        secondsLeft={secondsLeft}
        hideTimer={phase === 'reveal'}
        onExit={onExit}
      />

      {phase === 'write' && (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div>
            <label className="block text-sm font-bold text-navy mb-1.5" htmlFor="falso-fato-input">
              Escreva uma afirmação sobre você
            </label>
            <textarea
              id="falso-fato-input"
              rows={3}
              maxLength={140}
              disabled={lockedWrite}
              placeholder="Ex: Já comi um pote inteiro de sorvete no café da manhã."
              value={statementText}
              onChange={(e) => setStatementText(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-line bg-white text-navy text-[15px] placeholder:text-muted/60 disabled:bg-surface disabled:text-muted"
            />
          </div>

          <div>
            <span className="block text-sm font-bold text-navy mb-2">Essa frase é:</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={lockedWrite}
                onClick={() => setIsFact(true)}
                className={`min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-extrabold transition-colors ${
                  isFact
                    ? 'bg-win text-white'
                    : 'bg-surface text-navy border border-line hover:bg-line/50'
                }`}
              >
                Fato (Verdade)
              </button>
              <button
                type="button"
                disabled={lockedWrite}
                onClick={() => setIsFact(false)}
                className={`min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-extrabold transition-colors ${
                  !isFact
                    ? 'bg-loss text-white'
                    : 'bg-surface text-navy border border-line hover:bg-line/50'
                }`}
              >
                Falso (Blefe)
              </button>
            </div>
          </div>

          {!lockedWrite ? (
            <button
              type="button"
              onClick={submitStatement}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
            >
              Enviar afirmação
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Afirmações enviadas ({Object.keys(statementsByUid).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhase('vote');
                  setSecondsLeft(30);
                }}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-surface text-navy border border-line text-sm font-bold hover:bg-line/50 transition-colors"
              >
                Avançar para palpites agora
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'vote' && (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <h3 className="text-base font-bold text-navy">Julgue as afirmações da sala</h3>

          {statementsToVote.length === 0 ? (
            <div className="rounded-xl bg-surface border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Adicione um bot demo ou outro jogador na sala para julgar afirmações.
              </p>
              <button
                type="button"
                onClick={() => realtimeClient.addDemoBot()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                Adicionar bot demo
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {statementsToVote.map(([authorUid, entry]) => {
                const author = onlinePlayers.find((p) => p.uid === authorUid);
                const guess = myGuesses[authorUid];
                return (
                  <div
                    key={authorUid}
                    className="rounded-xl bg-surface border border-line p-4 space-y-3"
                  >
                    <div className="text-xs font-semibold text-muted">
                      {author?.nickname ?? 'Jogador'} disse:
                    </div>
                    <p className="text-[15px] font-semibold text-navy leading-snug">
                      &ldquo;{entry.text}&rdquo;
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={lockedVote}
                        onClick={() =>
                          setMyGuesses((prev) => ({ ...prev, [authorUid]: true }))
                        }
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                          guess === true
                            ? 'bg-win text-white'
                            : 'bg-white text-navy border border-line hover:border-win/50'
                        }`}
                      >
                        Fato
                      </button>
                      <button
                        type="button"
                        disabled={lockedVote}
                        onClick={() =>
                          setMyGuesses((prev) => ({ ...prev, [authorUid]: false }))
                        }
                        className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                          guess === false
                            ? 'bg-loss text-white'
                            : 'bg-white text-navy border border-line hover:border-loss/50'
                        }`}
                      >
                        Falso
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!lockedVote ? (
            <button
              type="button"
              onClick={submitGuesses}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
            >
              Travar palpites
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Palpites enviados ({Object.keys(guessesByVoter).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={handleReveal}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
              >
                Revelar verdades agora
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'reveal' && (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-navy">Verdade ou Blefe?</h3>
            <span className="text-sm font-extrabold text-navy tabular-nums">
              Você: +{pointsByUid[currentUser.uid] ?? 0} pts
            </span>
          </div>

          <div className="space-y-3">
            {Object.entries(statementsByUid).map(([authorUid, entry]) => {
              const author = onlinePlayers.find((p) => p.uid === authorUid);
              return (
                <div
                  key={authorUid}
                  className="rounded-xl bg-surface border border-line p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <AvatarBadge avatarId={author?.avatarId ?? 'avatar_01'} size="sm" />
                      <span className="font-bold text-navy text-sm">
                        {author?.nickname ?? 'Jogador'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-extrabold tabular-nums">
                      <span className={entry.isFact ? 'text-win' : 'text-loss'}>
                        {entry.isFact ? 'Fato' : 'Falso'}
                      </span>
                      <span className="text-muted" aria-hidden="true">·</span>
                      <span className="text-navy">
                        +{pointsByUid[authorUid] ?? 0} pts
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-navy/90 leading-relaxed">
                    &ldquo;{entry.text}&rdquo;
                  </p>
                </div>
              );
            })}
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
