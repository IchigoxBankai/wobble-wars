import { io, type Socket } from 'socket.io-client';
import {
  SOCKET_EVENTS,
  type ConnectionErrorPayload,
  type CountdownStartedPayload,
  type EventEndedPayload,
  type EventStartedPayload,
  type EventWarningPayload,
  type GameSnapshot,
  type MatchFinishedPayload,
  type MatchStartedPayload,
  type PlayerEliminatedPayload,
  type RoomCreatedPayload,
  type RoomJoinedPayload,
  type RoomState,
} from '@wobble-wars/shared';
import { soundEngine } from '../game/audio/SoundEngine';
import { gameRuntime } from '../game/physics/gameRuntime';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { vibrateEliminated, vibrateTap } from '../utils/haptics';

function resolveServerUrl(): string {
  const configured = import.meta.env.VITE_SERVER_URL;
  if (configured && configured.trim() !== '') {
    return configured.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `${protocol}//${hostname}:10000`;
    }
  }
  return 'http://localhost:10000';
}

class SocketClient {
  private socket: Socket | null = null;
  private lastCountdownNum = -1;

  public connect(): Socket {
    if (this.socket) return this.socket;

    const url = resolveServerUrl();
    useGameStore.getState().setConnectionStatus('connecting');

    const socket = io(url, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 12,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });

    socket.on('connect', () => {
      useGameStore.getState().setConnectionStatus('connected');
      // Try automatic session restore if we were in a room
      try {
        const saved = sessionStorage.getItem('wobble_wars_session');
        const store = useGameStore.getState();
        if (saved && store.room && store.reconnectToken) {
          const parsed = JSON.parse(saved) as {
            roomCode: string;
            reconnectToken: string;
          };
          const me = store.room.players.find((p) => p.id === store.playerId);
          if (parsed.roomCode && parsed.reconnectToken && me) {
            socket.emit(SOCKET_EVENTS.JOIN_ROOM, {
              roomCode: parsed.roomCode,
              playerName: me.name,
              reconnectToken: parsed.reconnectToken,
            });
          }
        }
      } catch {
        // ignore
      }
    });

    socket.on('disconnect', () => {
      useGameStore.getState().setConnectionStatus('disconnected');
    });

    socket.on('connect_error', () => {
      useGameStore.getState().setConnectionStatus('disconnected');
    });

    socket.on(SOCKET_EVENTS.ROOM_CREATED, (payload: RoomCreatedPayload) => {
      gameRuntime.setLocalPlayerId(payload.playerId);
      useGameStore.getState().setRoomSession(payload.room, payload.playerId, payload.reconnectToken);
    });

    socket.on(SOCKET_EVENTS.ROOM_JOINED, (payload: RoomJoinedPayload) => {
      gameRuntime.setLocalPlayerId(payload.playerId);
      useGameStore.getState().setRoomSession(payload.room, payload.playerId, payload.reconnectToken);
      if (payload.snapshot) {
        gameRuntime.ingestSnapshot(payload.snapshot);
      }
    });

    socket.on(SOCKET_EVENTS.ROOM_UPDATED, (payload: { room: RoomState }) => {
      useGameStore.getState().updateRoom(payload.room);
    });

    socket.on(SOCKET_EVENTS.RETURNED_TO_LOBBY, (payload: { room: RoomState }) => {
      gameRuntime.reset();
      soundEngine.stopMusic();
      useGameStore.getState().updateRoom(payload.room);
      useGameStore.getState().setScreen('lobby');
    });

    socket.on(SOCKET_EVENTS.REMATCH_STARTED, () => {
      gameRuntime.reset();
    });

    socket.on(SOCKET_EVENTS.COUNTDOWN_STARTED, (payload: CountdownStartedPayload) => {
      gameRuntime.reset();
      gameRuntime.setLocalPlayerId(useGameStore.getState().playerId);
      gameRuntime.ingestSnapshot(payload.snapshot);
      this.lastCountdownNum = -1;
      useGameStore
        .getState()
        .setCountdownStarted(payload.matchId, payload.durationMs, payload.snapshot.players.length);
      soundEngine.startMusic(false);
    });

    socket.on(SOCKET_EVENTS.MATCH_STARTED, (_payload: MatchStartedPayload) => {
      soundEngine.playCountdown(true);
      useGameStore.getState().setMatchStarted();
    });

    socket.on(SOCKET_EVENTS.GAME_SNAPSHOT, (snapshot: GameSnapshot) => {
      gameRuntime.ingestSnapshot(snapshot);

      const store = useGameStore.getState();
      const localId = store.playerId;
      const localPlayer = snapshot.players.find((p) => p.id === localId);
      const aliveCount = snapshot.players.filter((p) => p.alive).length;

      if (snapshot.status === 'countdown') {
        const sec = Math.ceil(snapshot.countdownRemainingMs / 1000);
        if (sec > 0 && sec !== this.lastCountdownNum) {
          this.lastCountdownNum = sec;
          soundEngine.playCountdown(false);
        }
      }

      if (snapshot.recentImpacts && snapshot.recentImpacts.length > 0) {
        const strongest = snapshot.recentImpacts.reduce(
          (max, cur) => (cur.intensity > max.intensity ? cur : max),
          snapshot.recentImpacts[0]
        );
        if (strongest.bId === 'bounce_zone') {
          soundEngine.playBounce();
        } else {
          soundEngine.playCollision(strongest.intensity);
        }
      }

      if (snapshot.recentExplosions && snapshot.recentExplosions.length > 0) {
        soundEngine.playExplosion();
        vibrateTap(40);
      }

      if (localPlayer?.activePowerup && localPlayer.activePowerup !== store.localPowerup) {
        soundEngine.playPowerupPickup();
        vibrateTap(22);
      }

      if (snapshot.finalShowdown && !store.finalShowdown) {
        soundEngine.startMusic(true);
      }

      store.updateHudFromSnapshot({
        countdownRemainingMs: snapshot.countdownRemainingMs,
        elapsedMs: snapshot.elapsedMs,
        remainingPlayers: aliveCount,
        finalShowdown: snapshot.finalShowdown,
        activeEvent: snapshot.events[0] ?? null,
        localAlive: localPlayer?.alive ?? false,
        localDashCharge: localPlayer?.dashCharge ?? 0,
        localDashCooldown: localPlayer?.dashCooldown ?? 0,
        localPowerup: localPlayer?.activePowerup ?? null,
        localPowerupRemainingMs: localPlayer?.powerupRemainingMs ?? 0,
        localBombFuse: localPlayer?.bombFuseProgress ?? 0,
      });
    });

    socket.on(SOCKET_EVENTS.PLAYER_ELIMINATED, (payload: PlayerEliminatedPayload) => {
      soundEngine.playElimination();
      const store = useGameStore.getState();
      store.pushElimination(payload.playerName, payload.remainingCount);
      if (payload.playerId === store.playerId) {
        vibrateEliminated();
      }
    });

    socket.on(SOCKET_EVENTS.EVENT_WARNING, (payload: EventWarningPayload) => {
      soundEngine.playEventWarning();
      useGameStore.getState().setActiveEvent(payload.event);
    });

    socket.on(SOCKET_EVENTS.EVENT_STARTED, (payload: EventStartedPayload) => {
      useGameStore.getState().setActiveEvent(payload.event);
    });

    socket.on(SOCKET_EVENTS.EVENT_ENDED, (_payload: EventEndedPayload) => {
      useGameStore.getState().setActiveEvent(null);
    });

    socket.on(SOCKET_EVENTS.MATCH_FINISHED, (payload: MatchFinishedPayload) => {
      soundEngine.stopMusic();
      soundEngine.playVictory();
      useGameStore.getState().setMatchFinished(payload.result);
    });

    socket.on(SOCKET_EVENTS.CONNECTION_ERROR, (payload: ConnectionErrorPayload) => {
      useGameStore.getState().setError(payload.message);
    });

    this.socket = socket;
    return socket;
  }

  public createRoom(playerName: string): void {
    const socket = this.connect();
    const preferredColorIndex = useSettingsStore.getState().preferredColorIndex;
    socket.emit(SOCKET_EVENTS.CREATE_ROOM, { playerName, preferredColorIndex });
  }

  public joinRoom(roomCode: string, playerName: string): void {
    const socket = this.connect();
    const preferredColorIndex = useSettingsStore.getState().preferredColorIndex;
    socket.emit(SOCKET_EVENTS.JOIN_ROOM, {
      roomCode: roomCode.trim().toUpperCase(),
      playerName,
      preferredColorIndex,
    });
  }

  public selectColor(colorIndex: number): void {
    useSettingsStore.getState().setPreferredColorIndex(colorIndex);
    this.socket?.emit(SOCKET_EVENTS.SELECT_COLOR, { colorIndex });
  }

  public leaveRoom(): void {
    this.socket?.emit(SOCKET_EVENTS.LEAVE_ROOM);
    gameRuntime.reset();
    soundEngine.stopMusic();
    useGameStore.getState().clearRoomSession();
  }

  public setReady(ready: boolean): void {
    this.socket?.emit(SOCKET_EVENTS.PLAYER_READY, { ready });
  }

  public startMatch(): void {
    this.socket?.emit(SOCKET_EVENTS.START_MATCH);
  }

  public requestRematch(): void {
    this.socket?.emit(SOCKET_EVENTS.REQUEST_REMATCH);
  }

  public returnToLobby(): void {
    this.socket?.emit(SOCKET_EVENTS.RETURN_TO_LOBBY);
  }

  public sendInput(seq: number, moveX: number, moveZ: number): void {
    if (!this.socket?.connected) return;
    this.socket.emit(SOCKET_EVENTS.PLAYER_INPUT, { seq, moveX, moveZ });
  }

  public sendDashCharge(): void {
    if (!this.socket?.connected) return;
    this.socket.emit(SOCKET_EVENTS.DASH_CHARGE);
  }

  public sendDashRelease(): void {
    if (!this.socket?.connected) return;
    this.socket.emit(SOCKET_EVENTS.DASH_RELEASE);
  }
}

export const socketClient = new SocketClient();
