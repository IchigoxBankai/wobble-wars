import { create } from 'zustand';
import type {
  ActiveEventState,
  MatchResult,
  PowerupType,
  RoomState,
} from '@wobble-wars/shared';

export type AppScreen =
  | 'home'
  | 'roomMenu'
  | 'lobby'
  | 'gameplay'
  | 'result'
  | 'howToPlay';

export interface EliminationNotice {
  id: string;
  playerName: string;
  remainingCount: number;
  createdAt: number;
}

interface GameUIState {
  screen: AppScreen;
  connectionStatus: 'disconnected' | 'connecting' | 'connected';
  room: RoomState | null;
  playerId: string | null;
  reconnectToken: string | null;

  matchId: string | null;
  matchStatus: 'countdown' | 'playing' | 'finished' | null;
  countdownRemainingMs: number;
  elapsedMs: number;
  remainingPlayers: number;
  finalShowdown: boolean;
  activeEvent: ActiveEventState | null;
  eliminations: EliminationNotice[];
  matchResult: MatchResult | null;

  localAlive: boolean;
  localDashCharge: number;
  localDashCooldown: number;
  localPowerup: PowerupType | null;
  localPowerupRemainingMs: number;
  localBombFuse: number;
  spectatingId: string | null;

  errorMessage: string | null;
  infoMessage: string | null;
  settingsOpen: boolean;

  setScreen: (screen: AppScreen) => void;
  setConnectionStatus: (status: 'disconnected' | 'connecting' | 'connected') => void;
  setRoomSession: (room: RoomState, playerId: string, reconnectToken: string) => void;
  updateRoom: (room: RoomState) => void;
  clearRoomSession: () => void;

  setCountdownStarted: (matchId: string, durationMs: number, totalPlayers: number) => void;
  setMatchStarted: () => void;
  updateHudFromSnapshot: (payload: {
    countdownRemainingMs: number;
    elapsedMs: number;
    remainingPlayers: number;
    finalShowdown: boolean;
    activeEvent: ActiveEventState | null;
    localAlive: boolean;
    localDashCharge: number;
    localDashCooldown: number;
    localPowerup: PowerupType | null;
    localPowerupRemainingMs: number;
    localBombFuse: number;
  }) => void;
  pushElimination: (playerName: string, remainingCount: number) => void;
  setActiveEvent: (event: ActiveEventState | null) => void;
  setMatchFinished: (result: MatchResult) => void;
  setSpectatingId: (id: string | null) => void;

  setError: (msg: string | null) => void;
  setInfo: (msg: string | null) => void;
  setSettingsOpen: (open: boolean) => void;
}

export const useGameStore = create<GameUIState>((set, get) => ({
  screen: 'home',
  connectionStatus: 'disconnected',
  room: null,
  playerId: null,
  reconnectToken: null,

  matchId: null,
  matchStatus: null,
  countdownRemainingMs: 0,
  elapsedMs: 0,
  remainingPlayers: 0,
  finalShowdown: false,
  activeEvent: null,
  eliminations: [],
  matchResult: null,

  localAlive: true,
  localDashCharge: 0,
  localDashCooldown: 0,
  localPowerup: null,
  localPowerupRemainingMs: 0,
  localBombFuse: 0,
  spectatingId: null,

  errorMessage: null,
  infoMessage: null,
  settingsOpen: false,

  setScreen: (screen) => set({ screen }),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

  setRoomSession: (room, playerId, reconnectToken) => {
    try {
      sessionStorage.setItem(
        'wobble_wars_session',
        JSON.stringify({ roomCode: room.code, playerId, reconnectToken })
      );
    } catch {
      // ignore
    }
    const nextScreen: AppScreen =
      room.status === 'countdown' || room.status === 'playing'
        ? 'gameplay'
        : room.status === 'finished'
        ? 'result'
        : 'lobby';

    set({
      room,
      playerId,
      reconnectToken,
      screen: nextScreen,
      errorMessage: null,
    });
  },

  updateRoom: (room) => {
    const current = get();
    let nextScreen = current.screen;
    if (room.status === 'waiting' && (current.screen === 'gameplay' || current.screen === 'result')) {
      nextScreen = 'lobby';
    }
    set({ room, screen: nextScreen });
  },

  clearRoomSession: () => {
    try {
      sessionStorage.removeItem('wobble_wars_session');
    } catch {
      // ignore
    }
    set({
      room: null,
      playerId: null,
      reconnectToken: null,
      matchId: null,
      matchStatus: null,
      activeEvent: null,
      eliminations: [],
      matchResult: null,
      finalShowdown: false,
      spectatingId: null,
      screen: 'home',
    });
  },

  setCountdownStarted: (matchId, durationMs, totalPlayers) =>
    set({
      screen: 'gameplay',
      matchId,
      matchStatus: 'countdown',
      countdownRemainingMs: durationMs,
      elapsedMs: 0,
      remainingPlayers: totalPlayers,
      finalShowdown: false,
      activeEvent: null,
      eliminations: [],
      matchResult: null,
      localAlive: true,
      localDashCharge: 0,
      localDashCooldown: 0,
      localPowerup: null,
      localPowerupRemainingMs: 0,
      localBombFuse: 0,
      spectatingId: null,
    }),

  setMatchStarted: () => set({ matchStatus: 'playing', countdownRemainingMs: 0 }),

  updateHudFromSnapshot: (payload) => {
    const prev = get();
    // Prune elimination notices older than 3.5s
    const now = Date.now();
    const freshElims = prev.eliminations.filter((e) => now - e.createdAt < 3500);
    set({
      countdownRemainingMs: payload.countdownRemainingMs,
      elapsedMs: payload.elapsedMs,
      remainingPlayers: payload.remainingPlayers,
      finalShowdown: payload.finalShowdown,
      activeEvent: payload.activeEvent,
      localAlive: payload.localAlive,
      localDashCharge: payload.localDashCharge,
      localDashCooldown: payload.localDashCooldown,
      localPowerup: payload.localPowerup,
      localPowerupRemainingMs: payload.localPowerupRemainingMs,
      localBombFuse: payload.localBombFuse,
      eliminations: freshElims.length !== prev.eliminations.length ? freshElims : prev.eliminations,
    });
  },

  pushElimination: (playerName, remainingCount) =>
    set((state) => ({
      eliminations: [
        ...state.eliminations.slice(-2),
        {
          id: `${Date.now()}_${Math.random()}`,
          playerName,
          remainingCount,
          createdAt: Date.now(),
        },
      ],
    })),

  setActiveEvent: (activeEvent) => set({ activeEvent }),

  setMatchFinished: (matchResult) =>
    set({
      matchStatus: 'finished',
      matchResult,
      activeEvent: null,
      screen: 'result',
    }),

  setSpectatingId: (spectatingId) => set({ spectatingId }),
  setError: (errorMessage) => set({ errorMessage }),
  setInfo: (infoMessage) => set({ infoMessage }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
}));
