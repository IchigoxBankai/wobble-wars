import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '@wobble-wars/shared';
import { gameRuntime } from './gameRuntime';

function makeSnapshot(seq: number, x: number, y = 0.72): GameSnapshot {
  return {
    seq,
    serverTime: Date.now(),
    matchId: 'm1',
    status: 'playing',
    countdownRemainingMs: 0,
    elapsedMs: seq * 50,
    arenaRadius: 12,
    finalShowdown: false,
    players: [
      {
        id: 'local',
        x,
        y,
        z: 0,
        vx: 2,
        vy: 0,
        vz: 0,
        yaw: 1.57,
        alive: true,
        dashCharge: 0,
        dashCooldown: 0,
        eliminatedAt: null,
        lastInputSeq: seq,
        scale: 1,
        activePowerup: null,
        powerupRemainingMs: 0,
        bombFuseProgress: 0,
      },
      {
        id: 'remote',
        x: -x,
        y,
        z: 1,
        vx: -2,
        vy: 0,
        vz: 0,
        yaw: -1.57,
        alive: true,
        dashCharge: 0,
        dashCooldown: 0,
        eliminatedAt: null,
        lastInputSeq: seq,
        scale: 1,
        activePowerup: null,
        powerupRemainingMs: 0,
        bombFuseProgress: 0,
      },
    ],
    events: [],
    giantBall: null,
    powerups: [],
  };
}

describe('gameRuntime prediction & interpolation', () => {
  it('interpolates remote players and reconciles local prediction without NaNs', () => {
    gameRuntime.reset();
    gameRuntime.setLocalPlayerId('local');

    gameRuntime.ingestSnapshot(makeSnapshot(1, 0));
    gameRuntime.localInput.moveX = 1;
    gameRuntime.localInput.moveZ = 0;

    for (let i = 0; i < 4; i++) {
      gameRuntime.stepFrame(1 / 60);
    }

    gameRuntime.ingestSnapshot(makeSnapshot(2, 0.5));
    const players = gameRuntime.getInterpolatedPlayers();

    expect(players).toHaveLength(2);
    for (const p of players) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
      expect(Number.isFinite(p.z)).toBe(true);
    }
    const local = players.find((p) => p.id === 'local')!;
    expect(local.x).toBeGreaterThan(0);
  });
});
