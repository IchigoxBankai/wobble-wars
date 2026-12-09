import {
  GAME_CONFIG,
  SOCKET_EVENTS,
  createRoomSchema,
  joinRoomSchema,
  playerInputSchema,
  playerReadySchema,
  selectColorSchema,
} from '@wobble-wars/shared';
import type { Server, Socket } from 'socket.io';
import { RoomError, RoomManager } from '../rooms/RoomManager.js';
import { SlidingWindowRateLimiter } from '../utils/rateLimiter.js';

export function attachSocketServer(io: Server): {
  roomManager: RoomManager;
  dispose: () => void;
} {
  const inputLimiter = new SlidingWindowRateLimiter(GAME_CONFIG.INPUT_RATE_LIMIT_PER_SEC, 1000);
  const roomOpLimiter = new SlidingWindowRateLimiter(60, 30_000);
  const failedJoinGuessLimiter = new SlidingWindowRateLimiter(12, 30_000);
  const blockedGuessers = new Map<string, number>();

  const roomManager = new RoomManager({
    emitToRoom: (roomCode, event, payload) => {
      io.to(roomCode).emit(event, payload);
    },
  });

  const emitError = (socket: Socket, code: string, message: string) => {
    socket.emit(SOCKET_EVENTS.CONNECTION_ERROR, { code, message });
  };

  io.on('connection', (socket) => {
    const clientIp = socket.handshake.address || socket.id;

    socket.on(SOCKET_EVENTS.CREATE_ROOM, (rawPayload) => {
      try {
        if (!roomOpLimiter.allow(`room_op:${clientIp}`)) {
          emitError(socket, 'RATE_LIMITED', 'Too many room requests. Please wait a moment.');
          return;
        }
        const parsed = createRoomSchema.safeParse(rawPayload);
        if (!parsed.success) {
          emitError(socket, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid nickname');
          return;
        }

        const result = roomManager.createRoom(
          socket.id,
          parsed.data.playerName,
          parsed.data.preferredColorIndex
        );
        socket.join(result.room.code);
        socket.emit(SOCKET_EVENTS.ROOM_CREATED, result);
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.JOIN_ROOM, (rawPayload) => {
      try {
        const blockedUntil = blockedGuessers.get(clientIp) ?? 0;
        if (Date.now() < blockedUntil || !roomOpLimiter.allow(`room_op:${clientIp}`)) {
          emitError(socket, 'RATE_LIMITED', 'Too many join attempts. Please wait a moment.');
          return;
        }
        const parsed = joinRoomSchema.safeParse(rawPayload);
        if (!parsed.success) {
          emitError(socket, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid join payload');
          return;
        }

        const { roomCode, playerName, reconnectToken, preferredColorIndex } = parsed.data;
        let result;
        try {
          result = roomManager.joinRoom(
            socket.id,
            roomCode,
            playerName,
            reconnectToken,
            preferredColorIndex
          );
        } catch (joinErr) {
          if (joinErr instanceof RoomError && joinErr.code === 'ROOM_NOT_FOUND') {
            if (!failedJoinGuessLimiter.allow(`guess:${clientIp}`)) {
              blockedGuessers.set(clientIp, Date.now() + 30_000);
            }
          }
          throw joinErr;
        }

        socket.join(result.room.code);
        socket.emit(SOCKET_EVENTS.ROOM_JOINED, {
          room: result.room,
          playerId: result.playerId,
          reconnectToken: result.reconnectToken,
          snapshot: result.snapshot,
        });

        if (!result.reconnected) {
          const joinedPlayer = result.room.players.find((p) => p.id === result.playerId);
          socket.to(result.room.code).emit(SOCKET_EVENTS.PLAYER_JOINED, {
            player: joinedPlayer,
            room: result.room,
          });
          io.to(result.room.code).emit(SOCKET_EVENTS.ROOM_UPDATED, { room: result.room });
        }
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.LEAVE_ROOM, () => {
      const left = roomManager.leaveRoom(socket.id);
      if (!left) return;
      socket.leave(left.roomCode);
      if (left.room) {
        io.to(left.roomCode).emit(SOCKET_EVENTS.PLAYER_LEFT, {
          playerId: left.playerId,
          room: left.room,
        });
        io.to(left.roomCode).emit(SOCKET_EVENTS.ROOM_UPDATED, { room: left.room });
      }
    });

    socket.on(SOCKET_EVENTS.PLAYER_READY, (rawPayload) => {
      try {
        const parsed = playerReadySchema.safeParse(rawPayload);
        if (!parsed.success) {
          emitError(socket, 'VALIDATION_ERROR', 'Invalid ready payload');
          return;
        }
        const room = roomManager.setReady(socket.id, parsed.data.ready);
        io.to(room.code).emit(SOCKET_EVENTS.ROOM_UPDATED, { room });
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.SELECT_COLOR, (rawPayload) => {
      try {
        const parsed = selectColorSchema.safeParse(rawPayload);
        if (!parsed.success) {
          emitError(socket, 'VALIDATION_ERROR', 'Invalid color selection');
          return;
        }
        const room = roomManager.setPlayerColor(socket.id, parsed.data.colorIndex);
        io.to(room.code).emit(SOCKET_EVENTS.ROOM_UPDATED, { room });
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.START_MATCH, () => {
      try {
        roomManager.startMatch(socket.id);
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.REQUEST_REMATCH, () => {
      try {
        roomManager.requestRematch(socket.id);
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.RETURN_TO_LOBBY, () => {
      try {
        roomManager.returnToLobby(socket.id);
      } catch (err) {
        handleSocketError(socket, err, emitError);
      }
    });

    socket.on(SOCKET_EVENTS.PLAYER_INPUT, (rawPayload) => {
      if (!inputLimiter.allow(socket.id)) return;
      const parsed = playerInputSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      roomManager.handlePlayerInput(
        socket.id,
        parsed.data.seq,
        parsed.data.moveX,
        parsed.data.moveZ
      );
    });

    socket.on(SOCKET_EVENTS.DASH_CHARGE, () => {
      if (!inputLimiter.allow(socket.id)) return;
      roomManager.handleDashCharge(socket.id);
    });

    socket.on(SOCKET_EVENTS.DASH_RELEASE, () => {
      if (!inputLimiter.allow(socket.id)) return;
      roomManager.handleDashRelease(socket.id);
    });

    socket.on(SOCKET_EVENTS.REQUEST_STATE, () => {
      const state = roomManager.getStateForSocket(socket.id);
      if (state.room) {
        socket.emit(SOCKET_EVENTS.ROOM_UPDATED, { room: state.room });
      }
      if (state.snapshot) {
        socket.emit(SOCKET_EVENTS.GAME_SNAPSHOT, state.snapshot);
      }
      if (state.result) {
        socket.emit(SOCKET_EVENTS.MATCH_FINISHED, { result: state.result });
      }
    });

    socket.on('disconnect', () => {
      inputLimiter.clear(socket.id);
      roomManager.handleDisconnect(socket.id);
    });
  });

  return {
    roomManager,
    dispose: () => {
      roomManager.disposeAll();
    },
  };
}

function handleSocketError(
  socket: Socket,
  err: unknown,
  emitError: (socket: Socket, code: string, message: string) => void
): void {
  if (err instanceof RoomError) {
    emitError(socket, err.code, err.message);
    return;
  }
  console.error('[SocketServer] Unexpected error:', err);
  emitError(socket, 'INTERNAL_ERROR', 'Something went wrong on the server.');
}
