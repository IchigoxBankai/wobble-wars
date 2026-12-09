import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as clientIo, type Socket } from 'socket.io-client';
import {
  SOCKET_EVENTS,
  type ConnectionErrorPayload,
  type CountdownStartedPayload,
  type GameSnapshot,
  type MatchFinishedPayload,
  type RoomCreatedPayload,
  type RoomJoinedPayload,
} from '@wobble-wars/shared';
import { createAppServer } from '../index.js';

let serverUrl = '';
let disposeServer: (() => void) | null = null;
let closeHttp: (() => Promise<void>) | null = null;

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = clientIo(serverUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (err) => reject(err));
  });
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 4000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout waiting for event "${event}"`));
    }, timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

beforeAll(async () => {
  const { server, io, dispose } = await createAppServer();
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        serverUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
  disposeServer = dispose;
  closeHttp = () =>
    new Promise((resolve) => {
      io.close(() => server.close(() => resolve()));
    });
});

afterAll(async () => {
  disposeServer?.();
  if (closeHttp) await closeHttp();
});

describe('Multiplayer Rooms & Authoritative Simulation', () => {
  it('supports 8 players in a room, rejects the 9th, and rejects invalid room codes', async () => {
    const clients: Socket[] = [];
    try {
      const host = await connectClient();
      clients.push(host);

      const createdPromise = waitForEvent<RoomCreatedPayload>(host, SOCKET_EVENTS.ROOM_CREATED);
      host.emit(SOCKET_EVENTS.CREATE_ROOM, { playerName: 'HostWobble' });
      const created = await createdPromise;
      expect(created.room.code).toHaveLength(6);
      expect(created.room.players).toHaveLength(1);

      // Join 7 more players (total 8)
      for (let i = 2; i <= 8; i++) {
        const c = await connectClient();
        clients.push(c);
        const joinedPromise = waitForEvent<RoomJoinedPayload>(c, SOCKET_EVENTS.ROOM_JOINED);
        c.emit(SOCKET_EVENTS.JOIN_ROOM, {
          roomCode: created.room.code,
          playerName: `Wobble${i}`,
        });
        const joined = await joinedPromise;
        expect(joined.room.players).toHaveLength(i);
      }

      // Verify all 8 have distinct colorIndex
      const latestRoom = await new Promise<RoomJoinedPayload>((resolve) => {
        host.once('room_updated', (d: { room: RoomJoinedPayload['room'] }) =>
          resolve({ room: d.room, playerId: '', reconnectToken: '' })
        );
        host.emit(SOCKET_EVENTS.REQUEST_STATE);
      });
      const colorSet = new Set(latestRoom.room.players.map((p) => p.colorIndex));
      expect(colorSet.size).toBe(8);

      // 9th player rejected
      const ninth = await connectClient();
      clients.push(ninth);
      const fullErrPromise = waitForEvent<ConnectionErrorPayload>(ninth, SOCKET_EVENTS.CONNECTION_ERROR);
      ninth.emit(SOCKET_EVENTS.JOIN_ROOM, {
        roomCode: created.room.code,
        playerName: 'NinthPlayer',
      });
      const fullErr = await fullErrPromise;
      expect(fullErr.code).toBe('ROOM_FULL');

      // Invalid room code rejected
      const badCodeErrPromise = waitForEvent<ConnectionErrorPayload>(
        ninth,
        SOCKET_EVENTS.CONNECTION_ERROR
      );
      ninth.emit(SOCKET_EVENTS.JOIN_ROOM, {
        roomCode: 'ZZZZZZ',
        playerName: 'LostPlayer',
      });
      const badCodeErr = await badCodeErrPromise;
      expect(badCodeErr.code).toBe('ROOM_NOT_FOUND');
    } finally {
      clients.forEach((c) => c.disconnect());
    }
  });

  it('enforces host-only start, synchronizes snapshots, supports reconnect, and isolates rooms', async () => {
    const clients: Socket[] = [];
    try {
      const host = await connectClient();
      const guest = await connectClient();
      const room2Host = await connectClient();
      clients.push(host, guest, room2Host);

      const c1P = waitForEvent<RoomCreatedPayload>(host, SOCKET_EVENTS.ROOM_CREATED);
      host.emit(SOCKET_EVENTS.CREATE_ROOM, { playerName: 'Alpha' });
      const room1 = await c1P;

      const c2P = waitForEvent<RoomCreatedPayload>(room2Host, SOCKET_EVENTS.ROOM_CREATED);
      room2Host.emit(SOCKET_EVENTS.CREATE_ROOM, { playerName: 'Beta' });
      const room2 = await c2P;
      expect(room2.room.code).not.toBe(room1.room.code);

      const gJoinP = waitForEvent<RoomJoinedPayload>(guest, SOCKET_EVENTS.ROOM_JOINED);
      guest.emit(SOCKET_EVENTS.JOIN_ROOM, {
        roomCode: room1.room.code,
        playerName: 'GuestOne',
      });
      const guestJoined = await gJoinP;

      // Non-host cannot start match
      const notHostErrP = waitForEvent<ConnectionErrorPayload>(guest, SOCKET_EVENTS.CONNECTION_ERROR);
      guest.emit(SOCKET_EVENTS.START_MATCH);
      const notHostErr = await notHostErrP;
      expect(notHostErr.code).toBe('NOT_HOST');

      // Host starts match -> both receive countdown + snapshots, room2Host does NOT
      let room2GotCountdown = false;
      room2Host.on(SOCKET_EVENTS.COUNTDOWN_STARTED, () => {
        room2GotCountdown = true;
      });

      const hostCdP = waitForEvent<CountdownStartedPayload>(host, SOCKET_EVENTS.COUNTDOWN_STARTED);
      const guestCdP = waitForEvent<CountdownStartedPayload>(guest, SOCKET_EVENTS.COUNTDOWN_STARTED);
      host.emit(SOCKET_EVENTS.START_MATCH);

      const [hostCd, guestCd] = await Promise.all([hostCdP, guestCdP]);
      expect(hostCd.matchId).toBe(guestCd.matchId);
      expect(room2GotCountdown).toBe(false);

      // Wait for match_started + snapshot
      await waitForEvent(host, SOCKET_EVENTS.MATCH_STARTED, 6000);
      const snap = await waitForEvent<GameSnapshot>(guest, SOCKET_EVENTS.GAME_SNAPSHOT, 2000);
      expect(snap.players).toHaveLength(2);
      expect(snap.status).toBe('playing');

      // Test disconnect & reconnect using reconnectToken
      guest.disconnect();
      const reconnectedGuest = await connectClient();
      clients.push(reconnectedGuest);
      const rejoinP = waitForEvent<RoomJoinedPayload>(reconnectedGuest, SOCKET_EVENTS.ROOM_JOINED);
      reconnectedGuest.emit(SOCKET_EVENTS.JOIN_ROOM, {
        roomCode: room1.room.code,
        playerName: 'GuestOne',
        reconnectToken: guestJoined.reconnectToken,
      });
      const rejoined = await rejoinP;
      expect(rejoined.playerId).toBe(guestJoined.playerId);
      expect(rejoined.snapshot).not.toBeNull();
    } finally {
      clients.forEach((c) => c.disconnect());
    }
  }, 15000);

  it('completes a match when a player leaves/falls and supports rematch', async () => {
    const clients: Socket[] = [];
    try {
      const host = await connectClient();
      const guest = await connectClient();
      clients.push(host, guest);

      const createdP = waitForEvent<RoomCreatedPayload>(host, SOCKET_EVENTS.ROOM_CREATED);
      host.emit(SOCKET_EVENTS.CREATE_ROOM, { playerName: 'WinnerHost' });
      const created = await createdP;

      const joinedP = waitForEvent<RoomJoinedPayload>(guest, SOCKET_EVENTS.ROOM_JOINED);
      guest.emit(SOCKET_EVENTS.JOIN_ROOM, {
        roomCode: created.room.code,
        playerName: 'RunnerUp',
      });
      await joinedP;

      // Drive guest off the arena after match starts
      host.emit(SOCKET_EVENTS.START_MATCH);
      await waitForEvent(host, SOCKET_EVENTS.MATCH_STARTED, 6000);

      const finishP = waitForEvent<MatchFinishedPayload>(host, SOCKET_EVENTS.MATCH_FINISHED, 8000);

      // Guest spawns at (-spawnR, 0); send continuous -X input so guest walks off the -X edge
      let seq = 1;
      const moveInterval = setInterval(() => {
        guest.emit(SOCKET_EVENTS.PLAYER_INPUT, { seq: seq++, moveX: -1, moveZ: 0 });
      }, 40);
      guest.emit(SOCKET_EVENTS.DASH_CHARGE);
      setTimeout(() => guest.emit(SOCKET_EVENTS.DASH_RELEASE), 500);

      const finished = await finishP;
      clearInterval(moveInterval);

      expect(finished.result.winnerId).toBe(created.playerId);
      expect(finished.result.rankings).toHaveLength(2);

      // Test Rematch
      const rematchCdP = waitForEvent<CountdownStartedPayload>(guest, SOCKET_EVENTS.COUNTDOWN_STARTED);
      host.emit(SOCKET_EVENTS.REQUEST_REMATCH);
      const rematchCd = await rematchCdP;
      expect(rematchCd.matchId).not.toBe(finished.result.matchId);
    } finally {
      clients.forEach((c) => c.disconnect());
    }
  }, 20000);

  it('allows players to pick from 10 colors in the lobby and prevents duplicate colors', async () => {
    const clients: Socket[] = [];
    try {
      const host = await connectClient();
      const guest = await connectClient();
      clients.push(host, guest);

      const createdP = waitForEvent<RoomCreatedPayload>(host, SOCKET_EVENTS.ROOM_CREATED);
      host.emit(SOCKET_EVENTS.CREATE_ROOM, { playerName: 'ColorHost', preferredColorIndex: 8 });
      const created = await createdP;
      expect(created.room.players[0].colorIndex).toBe(8);

      const hostSawJoinP = waitForEvent<{ room: RoomJoinedPayload['room'] }>(
        host,
        SOCKET_EVENTS.ROOM_UPDATED
      );
      const joinedP = waitForEvent<RoomJoinedPayload>(guest, SOCKET_EVENTS.ROOM_JOINED);
      guest.emit(SOCKET_EVENTS.JOIN_ROOM, {
        roomCode: created.room.code,
        playerName: 'ColorGuest',
        preferredColorIndex: 9,
      });
      const [joined] = await Promise.all([joinedP, hostSawJoinP]);
      expect(joined.room.players[1].colorIndex).toBe(9);

      // Guest switches through multiple character selections in the lobby
      for (const idx of [0, 1, 2, 3, 4, 5, 6, 7, 9]) {
        const updatedP = waitForEvent<{ room: RoomJoinedPayload['room'] }>(
          host,
          SOCKET_EVENTS.ROOM_UPDATED
        );
        guest.emit(SOCKET_EVENTS.SELECT_COLOR, { colorIndex: idx });
        const updated = await updatedP;
        const guestInfo = updated.room.players.find((p) => p.id === joined.playerId);
        expect(guestInfo?.colorIndex).toBe(idx);
      }

      // Guest trying to take Host's color (8) is rejected
      const errP = waitForEvent<ConnectionErrorPayload>(guest, SOCKET_EVENTS.CONNECTION_ERROR);
      guest.emit(SOCKET_EVENTS.SELECT_COLOR, { colorIndex: 8 });
      const err = await errP;
      expect(err.code).toBe('COLOR_TAKEN');
    } finally {
      clients.forEach((c) => c.disconnect());
    }
  });
});
