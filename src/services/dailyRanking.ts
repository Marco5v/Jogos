import {
  BreakdownByGame,
  DailyRankingBoardData,
  DailyRankingEntry,
  GameId,
  UserProfile,
} from '../types/game';

const STORAGE_PREFIX = 'dupla_diaria_ranking_v1';

export function getFortalezaDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function createEmptyBreakdown(): BreakdownByGame {
  return {
    adedonha_casais: 0,
    quem_disse: 0,
    sintonia_palavras: 0,
    falso_ou_fato: 0,
    linha_do_tempo: 0,
  };
}

export function computeTotalPoints(breakdown: BreakdownByGame): number {
  return (
    breakdown.adedonha_casais +
    breakdown.quem_disse +
    breakdown.sintonia_palavras +
    breakdown.falso_ou_fato +
    breakdown.linha_do_tempo
  );
}

export function sortRankingEntries(entries: DailyRankingEntry[]): DailyRankingEntry[] {
  return [...entries].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) {
      return b.totalPoints - a.totalPoints;
    }
    if (b.gamesPlayedCount !== a.gamesPlayedCount) {
      return b.gamesPlayedCount - a.gamesPlayedCount;
    }
    return a.updatedAt.localeCompare(b.updatedAt);
  });
}

function getStorageKey(roomCode: string, dateKey: string): string {
  return `${STORAGE_PREFIX}:${roomCode.trim().toUpperCase()}:${dateKey}`;
}

export function loadDailyRanking(roomCode: string, dateKey: string): DailyRankingBoardData {
  try {
    const raw = localStorage.getItem(getStorageKey(roomCode, dateKey));
    if (!raw) {
      return { dateKey, entries: [] };
    }
    const parsed = JSON.parse(raw) as DailyRankingBoardData;
    return {
      dateKey,
      entries: sortRankingEntries(Array.isArray(parsed.entries) ? parsed.entries : []),
    };
  } catch {
    return { dateKey, entries: [] };
  }
}

export function saveDailyRanking(
  roomCode: string,
  board: DailyRankingBoardData
): DailyRankingBoardData {
  const normalized: DailyRankingBoardData = {
    dateKey: board.dateKey,
    entries: sortRankingEntries(board.entries),
  };
  try {
    localStorage.setItem(getStorageKey(roomCode, board.dateKey), JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
  return normalized;
}

export function upsertPlayerDailyScore(
  roomCode: string,
  dateKey: string,
  profile: UserProfile,
  gameId: GameId,
  pointsEarned: number,
  incrementGames = true
): { board: DailyRankingBoardData; updatedEntry: DailyRankingEntry } {
  const current = loadDailyRanking(roomCode, dateKey);
  const existing = current.entries.find((item) => item.uid === profile.uid);
  const now = new Date().toISOString();

  const nextBreakdown: BreakdownByGame = existing
    ? { ...existing.breakdownByGame }
    : createEmptyBreakdown();

  nextBreakdown[gameId] = (nextBreakdown[gameId] ?? 0) + Math.max(0, pointsEarned);

  const updatedEntry: DailyRankingEntry = {
    uid: profile.uid,
    nickname: profile.nickname,
    avatarId: profile.avatarId,
    pairCode: profile.pairCode,
    breakdownByGame: nextBreakdown,
    totalPoints: computeTotalPoints(nextBreakdown),
    gamesPlayedCount: (existing?.gamesPlayedCount ?? 0) + (incrementGames ? 1 : 0),
    updatedAt: now,
  };

  const nextEntries = current.entries.filter((item) => item.uid !== profile.uid);
  nextEntries.push(updatedEntry);

  const board = saveDailyRanking(roomCode, {
    dateKey,
    entries: nextEntries,
  });

  return { board, updatedEntry };
}

export function mergeRemoteRankingEntry(
  roomCode: string,
  dateKey: string,
  remoteEntry: DailyRankingEntry
): DailyRankingBoardData {
  const current = loadDailyRanking(roomCode, dateKey);
  const existing = current.entries.find((item) => item.uid === remoteEntry.uid);

  if (existing && existing.updatedAt > remoteEntry.updatedAt) {
    return current;
  }

  const nextEntries = current.entries.filter((item) => item.uid !== remoteEntry.uid);
  nextEntries.push(remoteEntry);

  return saveDailyRanking(roomCode, {
    dateKey,
    entries: nextEntries,
  });
}

export function clearRoomDailyRanking(roomCode: string, dateKey: string): void {
  try {
    localStorage.removeItem(getStorageKey(roomCode, dateKey));
  } catch {
    // Ignore storage removal errors
  }
}
