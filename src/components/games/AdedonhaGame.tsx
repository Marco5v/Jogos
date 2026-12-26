import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ADEDONHA_CATEGORIES,
  ADEDONHA_LETTERS,
  normalizeWord,
} from '../../data/gameCatalog';
import { realtimeClient } from '../../services/realtimeClient';
import { RoundRevealPayload, SubmissionPayload, UserProfile } from '../../types/game';
import { AvatarBadge } from '../AvatarBadge';
import { GameHeader } from './GameHeader';

interface AdedonhaGameProps {
  matchId: string;
  seed: number;
  currentUser: UserProfile;
  onlinePlayers: UserProfile[];
  onScoreSaved: (points: number) => void;
  onExit: () => void;
}

type AnswersMap = Record<string, string>;

type CategoryEvaluation = {
  word: string;
  points: number;
  reason: 'unique' | 'shared' | 'pair_dup' | 'invalid';
};

const BOT_FALLBACK_WORDS: Record<string, Record<string, string[]>> = {
  A: { Pais: ['Argentina', 'Alemanha'], Objeto: ['Anel', 'Abajur'], Filme: ['Avatar', 'Aladdin'], Comida: ['Arroz', 'Abacaxi'], Profissao: ['Arquiteto', 'Advogado'] },
  B: { Pais: ['Brasil', 'Bélgica'], Objeto: ['Bola', 'Balde'], Filme: ['Barbie', 'Batman'], Comida: ['Banana', 'Bolo'], Profissao: ['Bombeiro', 'Biólogo'] },
  C: { Pais: ['Canadá', 'Chile'], Objeto: ['Cadeira', 'Caneta'], Filme: ['Carros', 'Coringa'], Comida: ['Cuscuz', 'Coxinha'], Profissao: ['Cozinheiro', 'Contador'] },
  D: { Pais: ['Dinamarca'], Objeto: ['Dado', 'Dicionário'], Filme: ['Duna'], Comida: ['Doce'], Profissao: ['Dentista'] },
  E: { Pais: ['Espanha', 'Egito'], Objeto: ['Espelho', 'Escova'], Filme: ['Encanto'], Comida: ['Empada'], Profissao: ['Enfermeiro'] },
  F: { Pais: ['França'], Objeto: ['Faca', 'Fita'], Filme: ['Frozen'], Comida: ['Feijoada'], Profissao: ['Farmacêutico'] },
  G: { Pais: ['Grécia'], Objeto: ['Garfo', 'Gaiola'], Filme: ['Gladiador'], Comida: ['Goiaba'], Profissao: ['Geólogo'] },
  L: { Pais: ['Líbano'], Objeto: ['Lápis', 'Livro'], Filme: ['Luca'], Comida: ['Lasanha'], Profissao: ['Locutor'] },
  M: { Pais: ['México', 'Marrocos'], Objeto: ['Mesa', 'Mala'], Filme: ['Matrix', 'Moana'], Comida: ['Macarrão'], Profissao: ['Médico', 'Músico'] },
  P: { Pais: ['Portugal', 'Peru'], Objeto: ['Prato', 'Porta'], Filme: ['Parasita'], Comida: ['Pizza', 'Pudim'], Profissao: ['Professor', 'Piloto'] },
  R: { Pais: ['Rússia'], Objeto: ['Relógio', 'Remo'], Filme: ['Ratatouille'], Comida: ['Risoto'], Profissao: ['Repórter'] },
  S: { Pais: ['Suíça', 'Suécia'], Objeto: ['Sofá', 'Sacola'], Filme: ['Shrek'], Comida: ['Sorvete'], Profissao: ['Soldador'] },
  T: { Pais: ['Turquia'], Objeto: ['Tapete', 'Tesoura'], Filme: ['Titanic'], Comida: ['Tapioca'], Profissao: ['Tradutor'] },
  V: { Pais: ['Venezuela'], Objeto: ['Vaso', 'Vela'], Filme: ['Valente'], Comida: ['Vatapá'], Profissao: ['Veterinário'] },
};

export const AdedonhaGame: React.FC<AdedonhaGameProps> = ({
  matchId,
  seed,
  currentUser,
  onlinePlayers,
  onScoreSaved,
  onExit,
}) => {
  const letter = ADEDONHA_LETTERS[seed % ADEDONHA_LETTERS.length];
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [answers, setAnswers] = useState<AnswersMap>({
    Pais: '',
    Objeto: '',
    Filme: '',
    Comida: '',
    Profissao: '',
  });
  const [locked, setLocked] = useState(false);
  const [submissionsByUid, setSubmissionsByUid] = useState<Record<string, AnswersMap>>({});
  const [revealed, setRevealed] = useState(false);
  const [pointsByUid, setPointsByUid] = useState<Record<string, number>>({});
  const scoredRef = useRef(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;

  useEffect(() => {
    const botSubmissions: Record<string, AnswersMap> = {};
    onlinePlayers
      .filter((p) => p.isBot)
      .forEach((bot, idx) => {
        const bank = BOT_FALLBACK_WORDS[letter] ?? BOT_FALLBACK_WORDS.A;
        botSubmissions[bot.uid] = {
          Pais: bank.Pais[idx % bank.Pais.length] ?? '',
          Objeto: bank.Objeto[idx % bank.Objeto.length] ?? '',
          Filme: bank.Filme[idx % bank.Filme.length] ?? '',
          Comida: bank.Comida[idx % bank.Comida.length] ?? '',
          Profissao: bank.Profissao[idx % bank.Profissao.length] ?? '',
        };
      });
    if (Object.keys(botSubmissions).length > 0) {
      setSubmissionsByUid((prev) => ({ ...botSubmissions, ...prev }));
    }
  }, [letter, onlinePlayers]);

  useEffect(() => {
    const unsubscribe = realtimeClient.onEvent((envelope) => {
      if (envelope.type === 'SUBMISSION_LOCKED') {
        const payload = envelope.payload as SubmissionPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'adedonha_casais') return;
        setSubmissionsByUid((prev) => ({
          ...prev,
          [payload.uid]: payload.data as AnswersMap,
        }));
      }
      if (envelope.type === 'ROUND_REVEALED') {
        const payload = envelope.payload as RoundRevealPayload;
        if (payload.matchId !== matchId || payload.gameId !== 'adedonha_casais') return;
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

  const lockSubmission = useCallback(
    (triggerStop: boolean) => {
      if (locked) return;
      setLocked(true);
      const currentAns = answersRef.current;
      setSubmissionsByUid((prev) => ({
        ...prev,
        [currentUser.uid]: currentAns,
      }));

      realtimeClient.emit<SubmissionPayload>('SUBMISSION_LOCKED', {
        matchId,
        gameId: 'adedonha_casais',
        uid: currentUser.uid,
        phase: 'submit',
        data: currentAns,
      });

      if (triggerStop) {
        setSecondsLeft(0);
      }
    },
    [currentUser.uid, locked, matchId]
  );

  useEffect(() => {
    if (revealed) return;
    if (secondsLeft <= 0) {
      if (!locked) {
        lockSubmission(false);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, locked, revealed, lockSubmission]);

  const evaluation = useMemo(() => {
    const scores: Record<string, number> = {};
    const details: Record<string, Record<string, CategoryEvaluation>> = {};
    const participants = onlinePlayers.map((p) => p.uid);

    participants.forEach((uid) => {
      scores[uid] = 0;
      details[uid] = {};
    });

    const targetStart = normalizeWord(letter);

    ADEDONHA_CATEGORIES.forEach((cat) => {
      const validWordsByUid: Record<string, string> = {};
      const wordCounts: Record<string, number> = {};

      participants.forEach((uid) => {
        const raw = submissionsByUid[uid]?.[cat.key] ?? '';
        const norm = normalizeWord(raw);
        if (norm.length >= 2 && norm.startsWith(targetStart)) {
          validWordsByUid[uid] = norm;
          wordCounts[norm] = (wordCounts[norm] ?? 0) + 1;
        }
      });

      const pairWinnerUsed = new Set<string>();

      participants.forEach((uid) => {
        const rawWord = submissionsByUid[uid]?.[cat.key]?.trim() ?? '';
        const word = validWordsByUid[uid];
        if (!word) {
          details[uid][cat.key] = {
            word: rawWord || 'vazio',
            points: 0,
            reason: 'invalid',
          };
          return;
        }

        const player = onlinePlayers.find((p) => p.uid === uid);
        if (player?.pairCode) {
          const pairWordKey = `${player.pairCode}:${word}`;
          if (pairWinnerUsed.has(pairWordKey)) {
            details[uid][cat.key] = {
              word: rawWord,
              points: 0,
              reason: 'pair_dup',
            };
            return;
          }
          pairWinnerUsed.add(pairWordKey);
        }

        const totalWithSameWord = wordCounts[word] ?? 1;
        const pts = totalWithSameWord === 1 ? 10 : 5;
        scores[uid] = (scores[uid] ?? 0) + pts;
        details[uid][cat.key] = {
          word: rawWord,
          points: pts,
          reason: totalWithSameWord === 1 ? 'unique' : 'shared',
        };
      });
    });

    return { scores, details };
  }, [letter, onlinePlayers, submissionsByUid]);

  const allSubmitted = onlinePlayers.every((p) => Boolean(submissionsByUid[p.uid]));

  const handleReveal = useCallback(() => {
    setPointsByUid(evaluation.scores);
    setRevealed(true);
    realtimeClient.emit<RoundRevealPayload>('ROUND_REVEALED', {
      matchId,
      gameId: 'adedonha_casais',
      resultsByUid: evaluation.scores,
    });
    if (!scoredRef.current) {
      scoredRef.current = true;
      onScoreSaved(evaluation.scores[currentUser.uid] ?? 0);
    }
  }, [evaluation.scores, currentUser.uid, matchId, onScoreSaved]);

  useEffect(() => {
    if (locked && allSubmitted && !revealed) {
      handleReveal();
    }
  }, [locked, allSubmitted, revealed, handleReveal]);

  const reasonLabel: Record<CategoryEvaluation['reason'], string> = {
    unique: 'única',
    shared: 'repetida',
    pair_dup: 'duplicada no par',
    invalid: 'inválida',
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      <GameHeader
        title="Adedonha / Stop! de Casais"
        subtitle="10 pts palavra única, 5 pts repetida. Dupla com mesma palavra pontua apenas uma vez."
        secondsLeft={secondsLeft}
        urgentThreshold={10}
        hideTimer={revealed}
        onExit={onExit}
        rightSlot={
          <div className="w-14 h-14 rounded-2xl bg-navy text-gold font-extrabold text-3xl flex items-center justify-center shadow-sm">
            {letter}
          </div>
        }
      />

      {!revealed ? (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {ADEDONHA_CATEGORIES.map((cat) => (
              <div key={cat.key}>
                <label
                  className="block text-sm font-bold text-navy mb-1.5"
                  htmlFor={`cat-${cat.key}`}
                >
                  {cat.label}
                </label>
                <input
                  id={`cat-${cat.key}`}
                  type="text"
                  disabled={locked}
                  placeholder={`Começa com ${letter}...`}
                  value={answers[cat.key]}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [cat.key]: e.target.value }))
                  }
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-line bg-white text-navy text-[15px] placeholder:text-muted/60 disabled:bg-surface disabled:text-muted"
                />
              </div>
            ))}
          </div>

          {!locked ? (
            <button
              type="button"
              onClick={() => lockSubmission(true)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-loss text-white text-sm font-extrabold hover:opacity-95 active:scale-[0.99] transition-all"
            >
              STOP! Travar respostas
            </button>
          ) : (
            <div className="space-y-2.5">
              <div className="text-center text-sm font-semibold text-win bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3 tabular-nums">
                Respostas enviadas ({Object.keys(submissionsByUid).length}/{onlinePlayers.length})
              </div>
              <button
                type="button"
                onClick={handleReveal}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors"
              >
                Revelar placar da rodada agora
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-line p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-navy">
              Resultado da Rodada (Letra {letter})
            </h3>
            <span className="text-sm font-extrabold text-navy tabular-nums">
              Você: +{pointsByUid[currentUser.uid] ?? 0} pts
            </span>
          </div>

          <div className="space-y-3">
            {onlinePlayers.map((player) => (
              <div
                key={player.uid}
                className="rounded-xl bg-surface border border-line p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AvatarBadge avatarId={player.avatarId} size="sm" />
                    <span className="font-bold text-navy text-sm">{player.nickname}</span>
                  </div>
                  <span className="text-sm font-extrabold text-win tabular-nums">
                    +{pointsByUid[player.uid] ?? 0} pts
                  </span>
                </div>

                <div className="divide-y divide-line/60 text-xs">
                  {ADEDONHA_CATEGORIES.map((cat) => {
                    const info = evaluation.details[player.uid]?.[cat.key];
                    return (
                      <div
                        key={cat.key}
                        className="py-1.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="text-muted font-medium">{cat.label}: </span>
                          <span className="font-semibold text-navy">
                            {info?.word ?? 'vazio'}
                          </span>
                        </div>
                        <div className="shrink-0 tabular-nums font-bold text-right">
                          <span className="text-muted font-normal mr-1.5">
                            {info ? reasonLabel[info.reason] : 'inválida'}
                          </span>
                          <span className={info && info.points > 0 ? 'text-win' : 'text-muted'}>
                            +{info?.points ?? 0}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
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
