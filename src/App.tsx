import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  LogOut,
  Pencil,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import { AvatarBadge } from './components/AvatarBadge';
import { DailyRankingBoard } from './components/DailyRankingBoard';
import { LobbyGames } from './components/LobbyGames';
import { OnboardingModal } from './components/OnboardingModal';
import { AdedonhaGame } from './components/games/AdedonhaGame';
import { FalsoOuFatoGame } from './components/games/FalsoOuFatoGame';
import { LinhaDoTempoGame } from './components/games/LinhaDoTempoGame';
import { QuemDisseGame } from './components/games/QuemDisseGame';
import { SintoniaGame } from './components/games/SintoniaGame';
import {
  clearRoomDailyRanking,
  getFortalezaDateKey,
  loadDailyRanking,
  mergeRemoteRankingEntry,
  upsertPlayerDailyScore,
} from './services/dailyRanking';
import { realtimeClient, RealtimeMode } from './services/realtimeClient';
import {
  DailyRankingEntry,
  GameId,
  MatchStartPayload,
  UserProfile,
} from './types/game';

type ActiveTab = 'jogos' | 'ranking' | 'perfil';

const PROFILE_STORAGE_KEY = 'dupla_diaria_profile_v1';
const ROOM_STORAGE_KEY = 'dupla_diaria_room_v1';

function loadStoredProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function loadInitialRoom(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('sala')?.trim().toUpperCase();
    if (urlRoom) {
      localStorage.setItem(ROOM_STORAGE_KEY, urlRoom);
      return urlRoom;
    }
    return localStorage.getItem(ROOM_STORAGE_KEY) || 'SALA-HOJE';
  } catch {
    return 'SALA-HOJE';
  }
}

export function App() {
  const [dateKey] = useState<string>(() => getFortalezaDateKey());
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => loadStoredProfile());
  const [roomCode, setRoomCode] = useState<string>(() => loadInitialRoom());
  const [activeTab, setActiveTab] = useState<ActiveTab>('jogos');
  const [onlinePlayers, setOnlinePlayers] = useState<UserProfile[]>([]);
  const [connectionMode, setConnectionMode] = useState<RealtimeMode>('local_broadcast');
  const [rankingEntries, setRankingEntries] = useState<DailyRankingEntry[]>(() =>
    loadDailyRanking(loadInitialRoom(), getFortalezaDateKey()).entries
  );
  const [activeMatch, setActiveMatch] = useState<MatchStartPayload | null>(null);
  const [activeInvite, setActiveInvite] = useState<MatchStartPayload | null>(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    realtimeClient.connect(roomCode, dateKey, currentUser);
    setRankingEntries(loadDailyRanking(roomCode, dateKey).entries);

    const unsubPresence = realtimeClient.onPresenceChange((players) => {
      setOnlinePlayers(players);
    });

    const unsubMode = realtimeClient.onModeChange((mode) => {
      setConnectionMode(mode);
    });

    const unsubEvents = realtimeClient.onEvent((envelope) => {
      if (envelope.type === 'MATCH_STARTED') {
        const invite = envelope.payload as MatchStartPayload;
        if (envelope.senderUid !== currentUser.uid) {
          setActiveInvite(invite);
        }
      }

      if (envelope.type === 'DAILY_SCORE_UPDATED') {
        const payload = envelope.payload as { entry?: DailyRankingEntry } | undefined;
        if (payload?.entry) {
          const updatedBoard = mergeRemoteRankingEntry(roomCode, dateKey, payload.entry);
          setRankingEntries(updatedBoard.entries);
        }
      }
    });

    return () => {
      unsubPresence();
      unsubMode();
      unsubEvents();
      realtimeClient.disconnect();
    };
  }, [currentUser, roomCode, dateKey]);

  const handleOnboardingComplete = (profile: UserProfile, nextRoomCode: string) => {
    const cleanRoom = nextRoomCode.trim().toUpperCase() || 'SALA-HOJE';
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      localStorage.setItem(ROOM_STORAGE_KEY, cleanRoom);
      const url = new URL(window.location.href);
      url.searchParams.set('sala', cleanRoom);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore storage or history errors
    }

    const roomChanged = cleanRoom !== roomCode;
    setCurrentUser(profile);
    setRoomCode(cleanRoom);
    setShowEditProfile(false);
    setRankingEntries(loadDailyRanking(cleanRoom, dateKey).entries);

    if (currentUser && !roomChanged) {
      realtimeClient.updateProfile(profile);
    }
  };

  const handleStartGame = (gameId: GameId) => {
    const match: MatchStartPayload = {
      matchId: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      gameId,
      startedAt: new Date().toISOString(),
      seed: Math.floor(Math.random() * 10000),
      roundConfig: {},
    };
    setActiveInvite(null);
    setActiveMatch(match);
    realtimeClient.emit<MatchStartPayload>('MATCH_STARTED', match);
  };

  const handleJoinInvite = (invite: MatchStartPayload) => {
    setActiveInvite(null);
    setActiveMatch(invite);
  };

  const handleScoreSaved = useCallback(
    (points: number, incrementGames = true) => {
      if (!currentUser || !activeMatch) return;
      const { board, updatedEntry } = upsertPlayerDailyScore(
        roomCode,
        dateKey,
        currentUser,
        activeMatch.gameId,
        points,
        incrementGames
      );
      setRankingEntries(board.entries);
      realtimeClient.emit('DAILY_SCORE_UPDATED', { entry: updatedEntry });
    },
    [activeMatch, currentUser, dateKey, roomCode]
  );

  const handleExitGame = () => {
    setActiveMatch(null);
  };

  const handleCopyInvite = async () => {
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?sala=${encodeURIComponent(roomCode)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setCopiedInvite(false);
    }
  };

  const handleClearTodayRanking = () => {
    clearRoomDailyRanking(roomCode, dateKey);
    setRankingEntries([]);
  };

  const handleLogoutReset = () => {
    realtimeClient.disconnect();
    try {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
    setActiveMatch(null);
    setActiveInvite(null);
    setCurrentUser(null);
  };

  const currentEntry = currentUser
    ? rankingEntries.find((entry) => entry.uid === currentUser.uid)
    : undefined;

  const renderActiveGame = () => {
    if (!currentUser || !activeMatch) return null;
    const commonProps = {
      matchId: activeMatch.matchId,
      seed: activeMatch.seed,
      currentUser,
      onlinePlayers: onlinePlayers.length > 0 ? onlinePlayers : [currentUser],
      onScoreSaved: handleScoreSaved,
      onExit: handleExitGame,
    };

    switch (activeMatch.gameId) {
      case 'adedonha_casais':
        return <AdedonhaGame {...commonProps} />;
      case 'quem_disse':
        return <QuemDisseGame {...commonProps} />;
      case 'sintonia_palavras':
        return <SintoniaGame {...commonProps} />;
      case 'falso_ou_fato':
        return <FalsoOuFatoGame {...commonProps} />;
      case 'linha_do_tempo':
        return <LinhaDoTempoGame {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <header className="sticky top-0 z-30 h-14 bg-navy text-white px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm">
        <div className="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0">
          Dupla Diária
        </div>

        {currentUser && !activeMatch && (
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-semibold"
            aria-label="Navegação desktop"
          >
            <button
              type="button"
              onClick={() => setActiveTab('jogos')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'jogos'
                  ? 'border-gold text-white'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              Jogos
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ranking')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'ranking'
                  ? 'border-gold text-white'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              Ranking Diário
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('perfil')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'perfil'
                  ? 'border-gold text-white'
                  : 'border-transparent text-white/75 hover:text-white'
              }`}
            >
              Perfil
            </button>
          </nav>
        )}

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
          <span className="font-bold text-white">{roomCode}</span>
          <span className="text-white/40" aria-hidden="true">·</span>
          <span className="text-gold font-bold">{dateKey}</span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-10">
        {!currentUser ? (
          <OnboardingModal
            initialProfile={null}
            initialRoomCode={roomCode}
            onComplete={handleOnboardingComplete}
            inline
          />
        ) : activeMatch ? (
          renderActiveGame()
        ) : (
          <>
            {activeTab === 'jogos' && (
              <LobbyGames
                currentUser={currentUser}
                onlinePlayers={onlinePlayers.length > 0 ? onlinePlayers : [currentUser]}
                currentEntry={currentEntry}
                activeInvite={activeInvite}
                connectionMode={connectionMode}
                onStartGame={handleStartGame}
                onJoinInvite={handleJoinInvite}
                onAddDemoBot={() => realtimeClient.addDemoBot()}
                onClearDemoBots={() => realtimeClient.removeDemoBots()}
              />
            )}

            {activeTab === 'ranking' && (
              <DailyRankingBoard
                dateKey={dateKey}
                roomCode={roomCode}
                currentUid={currentUser.uid}
                entries={rankingEntries}
              />
            )}

            {activeTab === 'perfil' && (
              <div className="max-w-2xl mx-auto space-y-4">
                <section className="rounded-2xl bg-white border border-line p-5 flex items-center gap-4">
                  <AvatarBadge avatarId={currentUser.avatarId} size="lg" />
                  <div className="min-w-0">
                    <h2 className="text-xl font-extrabold text-navy truncate">
                      {currentUser.nickname}
                    </h2>
                    <div className="text-xs text-muted flex items-center flex-wrap gap-x-2 mt-1">
                      <span className="font-mono font-bold text-navy">Sala {roomCode}</span>
                      {currentUser.pairCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-bold text-navy">
                            Par {currentUser.pairCode}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>
                        {connectionMode === 'supabase_realtime'
                          ? 'Realtime online'
                          : 'Modo local'}
                      </span>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl bg-white border border-line p-5 space-y-4">
                  <h3 className="text-base font-bold text-navy">
                    Resumo de hoje ({dateKey})
                  </h3>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-surface p-4 text-center">
                      <div className="text-3xl font-extrabold text-navy tabular-nums">
                        {currentEntry?.totalPoints ?? 0}
                      </div>
                      <div className="text-xs font-semibold text-muted mt-1">
                        Pontos totais
                      </div>
                    </div>
                    <div className="rounded-xl bg-surface p-4 text-center">
                      <div className="text-3xl font-extrabold text-navy tabular-nums">
                        {currentEntry?.gamesPlayedCount ?? 0}
                      </div>
                      <div className="text-xs font-semibold text-muted mt-1">
                        Partidas jogadas
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gold text-navy text-sm font-extrabold hover:brightness-95 transition-all inline-flex items-center justify-center gap-2"
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="w-4 h-4" />
                          Link da sala copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copiar link de convite da sala
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowEditProfile(true)}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-navy text-white text-sm font-bold hover:bg-navy-soft transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <Pencil className="w-4 h-4" />
                      Editar perfil ou trocar de sala
                    </button>

                    <button
                      type="button"
                      onClick={handleClearTodayRanking}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-surface text-navy border border-line text-sm font-bold hover:bg-line/50 transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Zerar ranking local de hoje
                    </button>

                    <button
                      type="button"
                      onClick={handleLogoutReset}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-white text-loss border border-red-200 text-sm font-bold hover:bg-red-50 transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      Sair do perfil atual
                    </button>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {currentUser && !activeMatch && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-line grid grid-cols-3 safe-bottom"
          aria-label="Navegação principal"
        >
          <button
            type="button"
            onClick={() => setActiveTab('jogos')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
              activeTab === 'jogos'
                ? 'text-navy font-extrabold'
                : 'text-muted font-semibold'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
            <span>Jogos</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ranking')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
              activeTab === 'ranking'
                ? 'text-navy font-extrabold'
                : 'text-muted font-semibold'
            }`}
          >
            <Trophy className="w-5 h-5" />
            <span>Ranking Diário</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('perfil')}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
              activeTab === 'perfil'
                ? 'text-navy font-extrabold'
                : 'text-muted font-semibold'
            }`}
          >
            <User className="w-5 h-5" />
            <span>Perfil</span>
          </button>
        </nav>
      )}

      {showEditProfile && currentUser && (
        <OnboardingModal
          initialProfile={currentUser}
          initialRoomCode={roomCode}
          onComplete={handleOnboardingComplete}
          onClose={() => setShowEditProfile(false)}
        />
      )}
    </div>
  );
}

export default App;
