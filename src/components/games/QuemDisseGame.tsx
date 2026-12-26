import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { QUEM_DISSE_PROMPTS } from '../../data/gameCatalog';
import { realtimeClient } from '../../services/realtimeClient';
import { RoundRevealPayload, SubmissionPayload, UserProfile } from '../../types/game';
import { AvatarBadge } from '../AvatarBadge';
import { GameHeader } from './GameHeader';

interface QuemDisseGameProps {
  matchId: string;
  seed: number;
  currentUser: UserProfile;
  onlinePlayers: UserProfile[];
  onScoreSaved: (points: number) => void;
  onExit: () => void;
}

const BOT_PHRASES = [
  'Falei que estava sem internet o dia todo para ficar vendo série.',
  'Juro que faço risoto perfeito, mas sempre peço escondido.',
  'Canto no chuveiro fingindo que estou em um festival lotado.',
  'Comprei uma cafeteira caríssima que só usei duas vezes.',
  'Disse que amei o final da série sem nunca ter passado do episódio 2.',
  'Já dormi sentado no ônibus e passei três bairros do ponto.',
];

type Phase = 'write' | 'vote' | 'reveal';

export const QuemDisseGame: React.FC<QuemDisseGameProps> = ({
  matchId,
  seed,
  currentUser,
  onlinePlayers,
  onScoreSaved,
  onExit,
}) => {
  const prompt = QUEM_DISSE_PROMPTS[seed % QUEM_DISSE_PROMPTS.length];
  const [phase, setPhase] = useState<Phase>('write');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [myPhrase, setMyPhrase] = useState('');
  const [lockedWrite, setLockedWrite] = useState(false);
  const [phrasesByUid, setPhrasesByUid] = useState<Record<string, string>>({});
  const [myVotes, setMyVotes] = useState<Record<string, string>>({});
  const [lockedVote, setLockedVote] = useState(false);
  const [votesByVoter, setVotesByVoter] = useState<Record<string, Record<string, string>>>({});
  const [pointsByUid, setPointsByUid] = useState<Record<string, number>>({});
  const scoredRef = useRef(false);

  const myPhraseRef = useRef(myPhrase);
  myPhraseRef.current = myPhrase;
  const myVotesRef = useRef(myVotes);
  myVotesRef.current = myVotes;

  useEffect(() => {
    const botPhrases: Record<string, string> = {};
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, idx) => {
        botPhrases[bot.uid] = BOT_PHRASES[(seed + idx) % BOT_PHRASES.length];
      });
    if (Object.keys(botPhrases).length > 0) {
      setPhrasesByUid((prev) => ({ ...botPhrases, ...prev }));
    }
  }, [onlinePlayers, seed]);

  useEffect(() => {
    const unsubscribe = realtimeClient.onEvent((envelope) => {
      if (envelope.type === 'SUBMISSION_LOCKED') {
        const payload = envelope.payload as SubmissionPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'quem_disse') return;

        if (payload.phase === 'submit') {
          setPhrasesByUid((prev) => ({
            ...prev,
            [payload.uid]: String(payload.data ?? ''),
          }));
        } else if (payload.phase === 'vote') {
          setVotesByVoter((prev) => ({
            ...prev,
            [payload.uid]: (payload.data as Record<string, string>) ?? {},
          }));
        }
      }

      if (envelope.type === 'ROUND_REVEALED') {
        const payload = envelope.payload as RoundRevealPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'quem_disse') return;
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

  const submitPhrase = useCallback(() => {
    if (lockedWrite) return;
    const text = myPhraseRef.current.trim() || 'Preferiu manter mistério nesta rodada.';
    setLockedWrite(true);
    setPhrasesByUid((prev) => ({ ...prev, [currentUser.uid]: text }));

    realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
      matchId,
      gameId: 'quem_disse',
      uid: currentUser.uid,
      phase: 'submit',
      data: text,
    });
  }, [currentUser.uid, lockedWrite, matchId]);

  const orderedAuthorUids = useMemo(() => {
    const keys = Object.keys(phrasesByUid);
    return [...keys].sort((a, b) => {
      const hashA = (a.charCodeAt(a.length - 1) + seed) % 97;
      const hashB = (b.charCodeAt(b.length - 1) + seed) % 97;
      if (hashA !== hashB) return hashA - hashB;
      return a.localeCompare(b);
    });
  }, [phrasesByUid, seed]);

  const allWritten = onlinePlayers.every((p) => Boolean(phrasesByUid[p.uid]));

  useEffect(() => {
    if (phase === 'write' && lockedWrite && allWritten) {
      setPhase('vote');
      setSecondsLeft(30);
    }
  }, [phase, lockedWrite, allWritten]);

  useEffect(() => {
    if (phase !== 'vote') return;
    const botVotes: Record<string, Record<string, string>> = {};
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, bIdx) => {
        const targets = orderedAuthorUids.filter((u) => u !== bot.uid);
        const candidates = onlinePlayers.filter((p) => p.uid !== bot.uid);
        const map: Record<string, string> = {};
        targets.forEach((authorUid, tIdx) => {
          const picked =
            candidates[(seed + bIdx + tIdx) % Math.max(1, candidates.length)]?.uid ??
            currentUser.uid;
          map[authorUid] = picked;
        });
        botVotes[bot.uid] = map;
      });
    if (Object.keys(botVotes).length > 0) {
      setVotesByVoter((prev) => ({ ...botVotes, ...prev }));
    }
  }, [phase, onlinePlayers, orderedAuthorUids, seed, currentUser.uid]);

  const submitVotes = useCallback(() => {
    if (lockedVote) return;
    setLockedVote(true);
    const current = myVotesRef.current;
    setVotesByVoter((prev) => ({ ...prev, [currentUser.uid]: current }));

    realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
      matchId,
      gameId: 'quem_disse',
      uid: currentUser.uid,
      phase: 'vote',
      data: current,
    });
  }, [currentUser.uid, lockedVote, matchId]);

  useEffect(() => {
    if (phase === 'reveal') return;
    if (secondsLeft <= 0) {
      if (phase === 'write') {
        if (!lockedWrite) submitPhrase();
        setPhase('vote');
        setSecondsLeft(30);
      } else if (phase === 'vote') {
        if (!lockedVote) submitVotes();
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft, lockedWrite, lockedVote, submitPhrase, submitVotes]);

  const computedResults = useMemo(() => {
    const scores: Record<string, number> = {};
    onlinePlayers.forEach((p) => {
      scores[p.uid] = 0;
    });

    onlinePlayers.forEach((voter) => {
      const ballot = votesByVoter[voter.uid] ?? {};
      Object.entries(ballot).forEach(([actualAuthorUid, guessedUid]) => {
        if (actualAuthorUid === voter.uid) return;
        if (guessedUid === actualAuthorUid) {
          scores[voter.uid] = (scores[voter.uid] ?? 0) + 1;
        }
      });
    });

    orderedAuthorUids.forEach((authorUid) => {
      const otherVoters = onlinePlayers.filter((p) => p.uid !== authorUid);
      if (otherVoters.length === 0) return;
      const anyoneGuessedRight = otherVoters.some(
        (voter) => votesByVoter[voter.uid]?.[authorUid] === authorUid
      );
      if (!anyoneGuessedRight) {
        scores[authorUid] = (scores[authorUid] ?? 0) + 2;
      }
    });

    return scores;
  }, [onlinePlayers, orderedAuthorUids, votesByVoter]);

  const allVoted = onlinePlayers.every((p) => Boolean(votesByVoter[p.uid]));

  const handleReveal = useCallback(() => {
    setPointsByUid(computedResults);
    setPhase('reveal');
    realtimeClient.emit<RoundRevealPayload>('ROUND_REVEALED', {
      matchId,
      gameId: 'quem_disse',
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

  const phrasesToVote = orderedAuthorUids.filter((uid) => uid !== currentUser.uid);

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <GameHeader
        title="Quem Disse Isso?"
        subtitle={prompt}
        secondsLeft={secondsLeft}
        hideTimer={phase === 'reveal'}
        onExit={onExit}
      />

      {phase === 'write' && (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div>
            <label className="block text-sm font-bold text-navy mb-1.5" htmlFor="quem-disse-input">
              Sua resposta anônima
            </label>
            <textarea
              id="quem-disse-input"
              rows={3}
              maxLength={140}
              disabled={lockedWrite}
              placeholder="Escreva uma resposta divertida..."
              value={myPhrase}
              onChange={(e) => setMyPhrase(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-line bg-white text-navy text-[15px] placeholder:text-muted/60 disabled:bg-surface disabled:text-muted"
            />
          </div>

          {!lockedWrite ? (
            <button
              type="button"
              onClick={submitPhrase}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
            >
              Enviar resposta anônima
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Aguardando sala ({Object.keys(phrasesByUid).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhase('vote');
                  setSecondsLeft(30);
                }}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-surface text-navy border border-line text-sm font-bold hover:bg-line/50 transition-colors"
              >
                Avançar para votação agora
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'vote' && (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-navy">
              Vote em quem escreveu cada frase
            </h3>
            <p className="text-xs text-muted mt-0.5">
              1 pt por acerto · +2 pts bônus se ninguém descobrir a sua frase.
            </p>
          </div>

          {phrasesToVote.length === 0 ? (
            <div className="rounded-xl bg-surface border border-line p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Você está sozinho na sala. Adicione um bot demo para experimentar a votação.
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
              {phrasesToVote.map((authorUid, index) => (
                <div
                  key={authorUid}
                  className="rounded-xl bg-surface border border-line p-4 space-y-3"
                >
                  <div className="text-xs font-semibold text-muted tabular-nums">
                    Frase {index + 1}
                  </div>
                  <p className="text-[15px] font-semibold text-navy leading-snug">
                    &ldquo;{phrasesByUid[authorUid]}&rdquo;
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {onlinePlayers
                      .filter((p) => p.uid !== currentUser.uid)
                      .map((candidate) => {
                        const selected = myVotes[authorUid] === candidate.uid;
                        return (
                          <button
                            key={candidate.uid}
                            type="button"
                            disabled={lockedVote}
                            onClick={() =>
                              setMyVotes((prev) => ({
                                ...prev,
                                [authorUid]: candidate.uid,
                              }))
                            }
                            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                              selected
                                ? 'bg-gold text-navy'
                                : 'bg-white text-navy border border-line hover:border-navy/40'
                            }`}
                          >
                            {candidate.nickname}
                          </button>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!lockedVote ? (
            <button
              type="button"
              onClick={submitVotes}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
            >
              Confirmar votos
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Votos travados ({Object.keys(votesByVoter).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={handleReveal}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
              >
                Revelar autores agora
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'reveal' && (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-navy">Autores Revelados</h3>
            <span className="text-sm font-extrabold text-navy tabular-nums">
              Você: +{pointsByUid[currentUser.uid] ?? 0} pts
            </span>
          </div>

          <div className="space-y-3">
            {orderedAuthorUids.map((authorUid) => {
              const author = onlinePlayers.find((p) => p.uid === authorUid);
              return (
                <div
                  key={authorUid}
                  className="rounded-xl bg-surface border border-line p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <AvatarBadge
                        avatarId={author?.avatarId ?? 'avatar_01'}
                        size="sm"
                      />
                      <span className="font-bold text-navy text-sm">
                        {author?.nickname ?? 'Jogador'}
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-win tabular-nums">
                      +{pointsByUid[authorUid] ?? 0} pts
                    </span>
                  </div>
                  <p className="text-sm text-navy/90 leading-relaxed">
                    &ldquo;{phrasesByUid[authorUid]}&rdquo;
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
