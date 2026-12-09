import type {
  ActiveEventState,
  ArenaEventType,
  GameSnapshot,
  MatchResult,
  RoomState,
} from './game.js';

export interface CreateRoomPayload {
  playerName: string;
  preferredColorIndex?: number;
}

export interface JoinRoomPayload {
  roomCode: string;
  playerName: string;
  reconnectToken?: string;
  preferredColorIndex?: number;
}

export interface SelectColorPayload {
  colorIndex: number;
}

export interface PlayerReadyPayload {
  ready: boolean;
}

export interface PlayerInputPayload {
  seq: number;
  moveX: number; // -1 to 1
  moveZ: number; // -1 to 1
}

export interface RoomCreatedPayload {
  room: RoomState;
  playerId: string;
  reconnectToken: string;
}

export interface RoomJoinedPayload {
  room: RoomState;
  playerId: string;
  reconnectToken: string;
  snapshot?: GameSnapshot | null;
}

export interface PlayerEliminatedPayload {
  playerId: string;
  playerName: string;
  remainingCount: number;
  finalShowdown: boolean;
}

export interface EventWarningPayload {
  event: ActiveEventState;
}

export interface EventStartedPayload {
  event: ActiveEventState;
}

export interface EventEndedPayload {
  eventId: string;
  type: ArenaEventType;
}

export interface CountdownStartedPayload {
  matchId: string;
  durationMs: number;
  snapshot: GameSnapshot;
}

export interface MatchStartedPayload {
  matchId: string;
}

export interface MatchFinishedPayload {
  result: MatchResult;
}

export interface ConnectionErrorPayload {
  code: string;
  message: string;
}
