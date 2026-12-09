import {
  GAME_CONFIG,
  WOBBLE_COLORS,
  type ActiveEventState,
  type GameSnapshot,
  type MatchResult,
  type PlayerInfo,
  type RoomState,
  type RoomStatus,
} from '@wobble-wars/shared';
import { MatchManager } from '../game/match/MatchManager.js';
import { generateId, generateReconnectToken, generateRoomCode } from '../utils/id.js';

export interface RoomMember {
  id: string;
  socketId: string | null;
  name: string;
  colorIndex: number;
  ready: boolean;
  connected: boolean;
  reconnectToken: string;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
}

export interface RoomRecord {
  id: string;
  code: string;
  hostId: string;
  status: RoomStatus;
  createdAt: number;
  members: RoomMember[];
  match: MatchManager | null;
  lastResult: MatchResult | null;
}

export interface RoomBroadcaster {
  emitToRoom: (roomCode: string, event: string, payload: unknown) => void;
}

export class RoomError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export class RoomManager {
  private readonly roomsByCode = new Map<string, RoomRecord>();
  private readonly socketToRoom = new Map<string, { roomCode: string; playerId: string }>();

  constructor(private readonly broadcaster: RoomBroadcaster) {}

  public createRoom(
    socketId: string,
    playerName: string,
    preferredColorIndex?: number
  ): {
    room: RoomState;
    playerId: string;
    reconnectToken: string;
  } {
    this.removeExistingSocketBinding(socketId);

    const existingCodes = new Set(this.roomsByCode.keys());
    const code = generateRoomCode(existingCodes);
    const playerId = generateId('p');
    const reconnectToken = generateReconnectToken();

    const safeColor =
      typeof preferredColorIndex === 'number' &&
      preferredColorIndex >= 0 &&
      preferredColorIndex < WOBBLE_COLORS.length
        ? preferredColorIndex
        : 0;

    const hostMember: RoomMember = {
      id: playerId,
      socketId,
      name: playerName,
      colorIndex: safeColor,
      ready: true,
      connected: true,
      reconnectToken,
      disconnectTimer: null,
    };

    const record: RoomRecord = {
      id: generateId('room'),
      code,
      hostId: playerId,
      status: 'waiting',
      createdAt: Date.now(),
      members: [hostMember],
      match: null,
      lastResult: null,
    };

    this.roomsByCode.set(code, record);
    this.socketToRoom.set(socketId, { roomCode: code, playerId });

    return {
      room: this.serializeRoom(record),
      playerId,
      reconnectToken,
    };
  }

  public joinRoom(
    socketId: string,
    roomCode: string,
    playerName: string,
    reconnectToken?: string,
    preferredColorIndex?: number
  ): {
    room: RoomState;
    playerId: string;
    reconnectToken: string;
    reconnected: boolean;
    snapshot: GameSnapshot | null;
  } {
    const normalizedCode = roomCode.trim().toUpperCase();
    const record = this.roomsByCode.get(normalizedCode);
    if (!record) {
      throw new RoomError('ROOM_NOT_FOUND', `Room "${normalizedCode}" was not found.`);
    }

    // Attempt reconnection first
    if (reconnectToken) {
      const existing = record.members.find((m) => m.reconnectToken === reconnectToken);
      if (existing) {
        if (existing.disconnectTimer) {
          clearTimeout(existing.disconnectTimer);
          existing.disconnectTimer = null;
        }
        if (existing.socketId && existing.socketId !== socketId) {
          this.socketToRoom.delete(existing.socketId);
        }
        this.removeExistingSocketBinding(socketId);
        existing.socketId = socketId;
        existing.connected = true;
        this.socketToRoom.set(socketId, { roomCode: normalizedCode, playerId: existing.id });

        const roomState = this.serializeRoom(record);
        this.broadcaster.emitToRoom(normalizedCode, 'room_updated', { room: roomState });

        return {
          room: roomState,
          playerId: existing.id,
          reconnectToken: existing.reconnectToken,
          reconnected: true,
          snapshot: record.match ? record.match.buildSnapshot() : null,
        };
      }
    }

    if (record.status !== 'waiting') {
      throw new RoomError('MATCH_IN_PROGRESS', 'This match has already started. Wait for the next round!');
    }

    if (record.members.length >= GAME_CONFIG.MAX_PLAYERS) {
      throw new RoomError('ROOM_FULL', `Room is full (max ${GAME_CONFIG.MAX_PLAYERS} players).`);
    }

    this.removeExistingSocketBinding(socketId);

    const usedColors = new Set(record.members.map((m) => m.colorIndex));
    let colorIndex =
      typeof preferredColorIndex === 'number' &&
      preferredColorIndex >= 0 &&
      preferredColorIndex < WOBBLE_COLORS.length &&
      !usedColors.has(preferredColorIndex)
        ? preferredColorIndex
        : 0;
    while (usedColors.has(colorIndex) && colorIndex < WOBBLE_COLORS.length - 1) {
      colorIndex++;
    }

    const playerId = generateId('p');
    const newToken = generateReconnectToken();
    const member: RoomMember = {
      id: playerId,
      socketId,
      name: playerName,
      colorIndex,
      ready: false,
      connected: true,
      reconnectToken: newToken,
      disconnectTimer: null,
    };

    record.members.push(member);
    this.socketToRoom.set(socketId, { roomCode: normalizedCode, playerId });

    const roomState = this.serializeRoom(record);
    return {
      room: roomState,
      playerId,
      reconnectToken: newToken,
      reconnected: false,
      snapshot: null,
    };
  }

  public leaveRoom(socketId: string): { roomCode: string; playerId: string; room: RoomState | null } | null {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return null;

    this.socketToRoom.delete(socketId);
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record) return null;

    this.removeMemberFromRoom(record, binding.playerId);

    return {
      roomCode: binding.roomCode,
      playerId: binding.playerId,
      room: this.roomsByCode.has(binding.roomCode) ? this.serializeRoom(record) : null,
    };
  }

  public handleDisconnect(socketId: string): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;

    this.socketToRoom.delete(socketId);
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record) return;

    const member = record.members.find((m) => m.id === binding.playerId);
    if (!member) return;

    member.socketId = null;
    member.connected = false;

    const roomState = this.serializeRoom(record);
    this.broadcaster.emitToRoom(record.code, 'room_updated', { room: roomState });

    member.disconnectTimer = setTimeout(() => {
      member.disconnectTimer = null;
      if (!member.connected && this.roomsByCode.has(record.code)) {
        this.removeMemberFromRoom(record, member.id);
        if (this.roomsByCode.has(record.code)) {
          const updated = this.serializeRoom(record);
          this.broadcaster.emitToRoom(record.code, 'player_left', {
            playerId: member.id,
            room: updated,
          });
          this.broadcaster.emitToRoom(record.code, 'room_updated', { room: updated });
        }
      }
    }, GAME_CONFIG.RECONNECT_GRACE_MS);
  }

  public setReady(socketId: string, ready: boolean): RoomState {
    const { record, member } = this.requireMember(socketId);
    if (record.status !== 'waiting') {
      throw new RoomError('INVALID_STATE', 'Cannot change ready state during a match.');
    }
    member.ready = ready;
    return this.serializeRoom(record);
  }

  public setPlayerColor(socketId: string, colorIndex: number): RoomState {
    const { record, member } = this.requireMember(socketId);
    if (record.status !== 'waiting') {
      throw new RoomError('INVALID_STATE', 'Cannot change color during a match.');
    }
    if (colorIndex < 0 || colorIndex >= WOBBLE_COLORS.length) {
      throw new RoomError('INVALID_COLOR', 'Selected color is invalid.');
    }
    const taken = record.members.some((m) => m.id !== member.id && m.colorIndex === colorIndex);
    if (taken) {
      throw new RoomError('COLOR_TAKEN', 'Another player in this room already picked that color!');
    }
    member.colorIndex = colorIndex;
    return this.serializeRoom(record);
  }

  public startMatch(socketId: string): RoomState {
    const { record, member } = this.requireMember(socketId);
    if (record.hostId !== member.id) {
      throw new RoomError('NOT_HOST', 'Only the room host can start the match.');
    }
    if (record.status !== 'waiting') {
      throw new RoomError('INVALID_STATE', 'Match is already active.');
    }
    if (record.members.length < GAME_CONFIG.MIN_PLAYERS) {
      throw new RoomError(
        'NOT_ENOUGH_PLAYERS',
        `At least ${GAME_CONFIG.MIN_PLAYERS} players are needed to start.`
      );
    }

    this.launchMatch(record);
    return this.serializeRoom(record);
  }

  public requestRematch(socketId: string): RoomState {
    const { record, member } = this.requireMember(socketId);
    if (record.hostId !== member.id) {
      throw new RoomError('NOT_HOST', 'Only the room host can start a rematch.');
    }
    if (record.status !== 'finished') {
      throw new RoomError('INVALID_STATE', 'Rematch is only available after a match finishes.');
    }
    if (record.members.length < GAME_CONFIG.MIN_PLAYERS) {
      throw new RoomError(
        'NOT_ENOUGH_PLAYERS',
        `At least ${GAME_CONFIG.MIN_PLAYERS} players are needed for a rematch.`
      );
    }

    if (record.match) {
      record.match.stop();
      record.match = null;
    }

    this.broadcaster.emitToRoom(record.code, 'rematch_started', {});
    this.launchMatch(record);
    return this.serializeRoom(record);
  }

  public returnToLobby(socketId: string): RoomState {
    const { record, member } = this.requireMember(socketId);
    if (record.hostId !== member.id) {
      throw new RoomError('NOT_HOST', 'Only the room host can return everyone to the lobby.');
    }

    if (record.match) {
      record.match.stop();
      record.match = null;
    }
    record.status = 'waiting';
    record.lastResult = null;
    for (const m of record.members) {
      m.ready = m.id === record.hostId;
    }

    const serialized = this.serializeRoom(record);
    this.broadcaster.emitToRoom(record.code, 'returned_to_lobby', { room: serialized });
    this.broadcaster.emitToRoom(record.code, 'room_updated', { room: serialized });
    return serialized;
  }

  public handlePlayerInput(socketId: string, seq: number, moveX: number, moveZ: number): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record?.match) return;
    record.match.setPlayerInput(binding.playerId, seq, moveX, moveZ);
  }

  public handleDashCharge(socketId: string): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record?.match) return;
    record.match.startDashCharge(binding.playerId);
  }

  public handleDashRelease(socketId: string): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record?.match) return;
    record.match.releaseDash(binding.playerId);
  }

  public getStateForSocket(socketId: string): {
    room: RoomState | null;
    snapshot: GameSnapshot | null;
    result: MatchResult | null;
  } {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return { room: null, snapshot: null, result: null };
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record) return { room: null, snapshot: null, result: null };

    return {
      room: this.serializeRoom(record),
      snapshot: record.match ? record.match.buildSnapshot() : null,
      result: record.lastResult,
    };
  }

  public getRoomByCode(code: string): RoomRecord | undefined {
    return this.roomsByCode.get(code.trim().toUpperCase());
  }

  public getBinding(socketId: string): { roomCode: string; playerId: string } | undefined {
    return this.socketToRoom.get(socketId);
  }

  public disposeAll(): void {
    for (const record of this.roomsByCode.values()) {
      for (const m of record.members) {
        if (m.disconnectTimer) clearTimeout(m.disconnectTimer);
      }
      if (record.match) {
        record.match.stop();
      }
    }
    this.roomsByCode.clear();
    this.socketToRoom.clear();
  }

  private launchMatch(record: RoomRecord): void {
    if (record.match) {
      record.match.stop();
      record.match = null;
    }

    record.status = 'countdown';
    record.lastResult = null;
    const playerInfos = this.serializePlayers(record);

    const match = new MatchManager(record.id, playerInfos, {
      onCountdownStarted: (matchId, durationMs, snapshot) => {
        record.status = 'countdown';
        this.broadcaster.emitToRoom(record.code, 'countdown_started', {
          matchId,
          durationMs,
          snapshot,
        });
        this.broadcaster.emitToRoom(record.code, 'room_updated', {
          room: this.serializeRoom(record),
        });
      },
      onMatchStarted: (matchId) => {
        record.status = 'playing';
        this.broadcaster.emitToRoom(record.code, 'match_started', { matchId });
        this.broadcaster.emitToRoom(record.code, 'room_updated', {
          room: this.serializeRoom(record),
        });
      },
      onSnapshot: (snapshot) => {
        this.broadcaster.emitToRoom(record.code, 'game_snapshot', snapshot);
      },
      onPlayerEliminated: (payload) => {
        this.broadcaster.emitToRoom(record.code, 'player_eliminated', payload);
      },
      onEventWarning: (event: ActiveEventState) => {
        this.broadcaster.emitToRoom(record.code, 'event_warning', { event });
      },
      onEventStarted: (event: ActiveEventState) => {
        this.broadcaster.emitToRoom(record.code, 'event_started', { event });
      },
      onEventEnded: (event: ActiveEventState) => {
        this.broadcaster.emitToRoom(record.code, 'event_ended', {
          eventId: event.id,
          type: event.type,
        });
      },
      onMatchFinished: (result: MatchResult) => {
        record.status = 'finished';
        record.lastResult = result;
        this.broadcaster.emitToRoom(record.code, 'match_finished', { result });
        this.broadcaster.emitToRoom(record.code, 'room_updated', {
          room: this.serializeRoom(record),
        });
      },
    });

    record.match = match;
    match.start();
  }

  private removeMemberFromRoom(record: RoomRecord, playerId: string): void {
    const idx = record.members.findIndex((m) => m.id === playerId);
    if (idx === -1) return;

    const [removed] = record.members.splice(idx, 1);
    if (removed.disconnectTimer) {
      clearTimeout(removed.disconnectTimer);
      removed.disconnectTimer = null;
    }

    if (record.match) {
      record.match.eliminateDisconnectedPlayer(playerId);
    }

    if (record.members.length === 0) {
      if (record.match) {
        record.match.stop();
        record.match = null;
      }
      this.roomsByCode.delete(record.code);
      return;
    }

    if (record.hostId === playerId) {
      const nextHost = record.members.find((m) => m.connected) ?? record.members[0];
      record.hostId = nextHost.id;
      nextHost.ready = true;
    }
  }

  private removeExistingSocketBinding(socketId: string): void {
    if (this.socketToRoom.has(socketId)) {
      const left = this.leaveRoom(socketId);
      if (left?.room) {
        this.broadcaster.emitToRoom(left.roomCode, 'player_left', {
          playerId: left.playerId,
          room: left.room,
        });
        this.broadcaster.emitToRoom(left.roomCode, 'room_updated', { room: left.room });
      }
    }
  }

  private requireMember(socketId: string): { record: RoomRecord; member: RoomMember } {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) {
      throw new RoomError('NOT_IN_ROOM', 'You are not currently in a room.');
    }
    const record = this.roomsByCode.get(binding.roomCode);
    if (!record) {
      throw new RoomError('ROOM_NOT_FOUND', 'Room no longer exists.');
    }
    const member = record.members.find((m) => m.id === binding.playerId);
    if (!member) {
      throw new RoomError('MEMBER_NOT_FOUND', 'Player not found in room.');
    }
    return { record, member };
  }

  private serializePlayers(record: RoomRecord): PlayerInfo[] {
    return record.members.map((m) => {
      const colorDef = WOBBLE_COLORS[m.colorIndex % WOBBLE_COLORS.length];
      return {
        id: m.id,
        name: m.name,
        colorIndex: m.colorIndex,
        color: colorDef.primary,
        ready: m.ready,
        connected: m.connected,
        isHost: m.id === record.hostId,
      };
    });
  }

  public serializeRoom(record: RoomRecord): RoomState {
    return {
      id: record.id,
      code: record.code,
      hostId: record.hostId,
      players: this.serializePlayers(record),
      status: record.status,
      createdAt: record.createdAt,
      currentMatchId: record.match?.id ?? null,
    };
  }
}
