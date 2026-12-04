import type { AnswerPayload, HostJoinPayload, KickPayload, PlayerJoinPayload, QuestionType } from './schemas';

/** Lifecycle of a live game. The server is the only authority that moves between phases. */
export type GamePhase = 'lobby' | 'countdown' | 'question' | 'reveal' | 'leaderboard' | 'finished';

export const COUNTDOWN_MS = 3_000;

/** Question as players see it while answering — never contains the correct answer. */
export interface PublicQuestion {
  index: number;
  type: QuestionType;
  text: string;
  options: string[];
  timeLimitSec: number;
}

/** Question after the answer phase closed — includes the answer. */
export interface RevealedQuestion extends PublicQuestion {
  correctIndex: number;
  explanation: string;
}

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  score: number;
  rank: number;
  prevRank: number;
  streak: number;
  lastPoints: number;
}

export interface LobbyPlayer {
  id: string;
  nickname: string;
  score: number;
  connected: boolean;
}

export interface QuestionReport {
  index: number;
  text: string;
  options: string[];
  correctIndex: number;
  distribution: number[];
  answeredCount: number;
  correctCount: number;
  /** 0..1, relative to number of players in the game at that time */
  accuracy: number;
  avgResponseMs: number;
}

export interface GameReport {
  id: string;
  pin: string;
  quizId: string;
  quizTitle: string;
  startedAt: string;
  endedAt: string;
  playerCount: number;
  questionsPlayed: number;
  totalQuestions: number;
  leaderboard: Array<{ rank: number; nickname: string; score: number; correctCount: number }>;
  questions: QuestionReport[];
}

interface BaseView {
  pin: string;
  phase: GamePhase;
  quizTitle: string;
  questionIndex: number;
  totalQuestions: number;
  /** Server timestamp when the view was produced — used by clients to correct clock skew. */
  serverNow: number;
  /** Server timestamp when the current countdown / question ends. */
  endsAt: number | null;
}

export interface HostView extends BaseView {
  question: PublicQuestion | RevealedQuestion | null;
  players: LobbyPlayer[];
  playerCount: number;
  connectedCount: number;
  answeredCount: number;
  distribution: number[] | null;
  leaderboard: LeaderboardEntry[];
  report: GameReport | null;
}

export interface PlayerResult {
  questionIndex: number;
  answered: boolean;
  correct: boolean;
  points: number;
  correctIndex: number;
}

export interface PlayerView extends BaseView {
  question: PublicQuestion | RevealedQuestion | null;
  me: {
    id: string;
    nickname: string;
    score: number;
    rank: number;
    streak: number;
    correctCount: number;
  };
  myAnswer: number | null;
  /** Number of questions that have been revealed so far. */
  questionsPlayed: number;
  lastResult: PlayerResult | null;
  leaderboard: LeaderboardEntry[];
  playerCount: number;
  /** Points needed to overtake the player directly above (null when 1st). */
  gapToNext: { nickname: string; points: number } | null;
}

export type AckResponse<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };
export type Ack<T extends object = object> = (res: AckResponse<T>) => void;

/** Strongly typed Socket.IO contract shared by client and server. */
export interface ClientToServerEvents {
  'host:join': (payload: HostJoinPayload, ack: Ack) => void;
  'host:next': (ack: Ack) => void;
  'host:kick': (payload: KickPayload, ack: Ack) => void;
  'host:end': (ack: Ack) => void;
  'player:join': (payload: PlayerJoinPayload, ack: Ack<{ playerId: string }>) => void;
  'player:answer': (payload: AnswerPayload, ack: Ack) => void;
  'player:leave': () => void;
}

export interface ServerToClientEvents {
  'host:state': (view: HostView) => void;
  'player:state': (view: PlayerView) => void;
  'player:kicked': () => void;
  'game:closed': (reason: string) => void;
}

export interface CreateGameResponse {
  pin: string;
  hostKey: string;
}

export interface GameLookupResponse {
  pin: string;
  quizTitle: string;
  phase: GamePhase;
  playerCount: number;
}

export interface AIStatusResponse {
  provider: string;
  model: string;
  demoMode: boolean;
}

export interface GenerateQuizResponse {
  quiz: import('./schemas').Quiz;
  warnings: string[];
}

export interface QuizSummary {
  id: string;
  title: string;
  topic: string;
  difficulty: import('./schemas').Difficulty;
  questionCount: number;
  source: import('./schemas').QuizSource;
  createdAt: string;
  updatedAt: string;
}

export interface ReportSummary {
  id: string;
  quizTitle: string;
  playerCount: number;
  questionsPlayed: number;
  endedAt: string;
  winner: string | null;
}
