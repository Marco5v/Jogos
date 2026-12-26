export type AvatarId =
  | 'avatar_01'
  | 'avatar_02'
  | 'avatar_03'
  | 'avatar_04'
  | 'avatar_05'
  | 'avatar_06'
  | 'avatar_07'
  | 'avatar_08';

export type GameId =
  | 'adedonha_casais'
  | 'quem_disse'
  | 'sintonia_palavras'
  | 'falso_ou_fato'
  | 'linha_do_tempo';

export interface UserProfile {
  uid: string;
  nickname: string;
  avatarId: AvatarId;
  pairCode: string | null;
  online: boolean;
  lastSeenAt: string;
  isBot?: boolean;
}

export type BreakdownByGame = Record<GameId, number>;

export interface DailyRankingEntry {
  uid: string;
  nickname: string;
  avatarId: AvatarId;
  pairCode: string | null;
  totalPoints: number;
  gamesPlayedCount: number;
  breakdownByGame: BreakdownByGame;
  updatedAt: string;
}

export interface DailyRankingBoardData {
  dateKey: string;
  entries: DailyRankingEntry[];
}

export type SyncEventType =
  | 'PLAYER_JOINED'
  | 'PLAYER_PRESENCE_PING'
  | 'MATCH_STARTED'
  | 'SUBMISSION_LOCKED'
  | 'ROUND_REVEALED'
  | 'DAILY_SCORE_UPDATED';

export interface SyncEnvelope<T = unknown> {
  id: string;
  type: SyncEventType;
  roomCode: string;
  dateKey: string;
  senderUid: string;
  timestamp: string;
  payload: T;
}

export interface GameDefinition {
  id: GameId;
  title: string;
  shortDescription: string;
  durationSec: number;
  scoringLabel: string;
  playersHint: string;
}

export interface MatchStartPayload {
  matchId: string;
  gameId: GameId;
  startedAt: string;
  seed: number;
  roundConfig: Record<string, unknown>;
}

export interface SubmissionPayload {
  matchId: string;
  gameId: GameId;
  uid: string;
  phase: 'submit' | 'vote';
  data: unknown;
}

export interface RoundRevealPayload {
  matchId: string;
  gameId: GameId;
  resultsByUid: Record<string, number>;
  summary?: unknown;
}

export interface TimelineCard {
  id: string;
  title: string;
  year: number;
}
