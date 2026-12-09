import {
  GAME_CONFIG,
  type ActiveEventState,
  type BombExplosionEvent,
  type CollisionImpactEvent,
  type GameSnapshot,
  type MatchResult,
  type PlayerInfo,
  type PlayerRanking,
} from '@wobble-wars/shared';
import { generateId } from '../../utils/id.js';
import { EventDirector } from '../events/EventDirector.js';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';

export interface MatchCallbacks {
  onCountdownStarted: (matchId: string, durationMs: number, snapshot: GameSnapshot) => void;
  onMatchStarted: (matchId: string) => void;
  onSnapshot: (snapshot: GameSnapshot) => void;
  onPlayerEliminated: (payload: {
    playerId: string;
    playerName: string;
    remainingCount: number;
    finalShowdown: boolean;
  }) => void;
  onEventWarning: (event: ActiveEventState) => void;
  onEventStarted: (event: ActiveEventState) => void;
  onEventEnded: (event: ActiveEventState) => void;
  onMatchFinished: (result: MatchResult) => void;
}

export class MatchManager {
  public readonly id: string;
  public readonly physics: PhysicsWorld;
  public readonly eventDirector: EventDirector;

  private status: 'countdown' | 'playing' | 'finished' = 'countdown';
  private readonly playerMap = new Map<string, PlayerInfo>();
  private readonly initialPlayerCount: number;
  private readonly eliminationRecords: Array<{
    playerId: string;
    eliminatedAt: number;
    fallY: number;
  }> = [];

  private countdownRemainingMs: number = GAME_CONFIG.COUNTDOWN_DURATION_MS;
  private elapsedMs = 0;
  private snapshotSeq = 0;
  private snapshotAccumulatorMs = 0;
  private physicsAccumulatorMs = 0;
  private finalShowdown = false;
  private pendingImpacts: CollisionImpactEvent[] = [];
  private pendingExplosions: BombExplosionEvent[] = [];

  private loopTimer: ReturnType<typeof setInterval> | null = null;
  private lastTickTimeMs = 0;
  private simTimeMs = 0;

  constructor(
    private readonly roomId: string,
    players: PlayerInfo[],
    private readonly callbacks: MatchCallbacks
  ) {
    this.id = generateId('match');
    this.initialPlayerCount = players.length;
    for (const p of players) {
      this.playerMap.set(p.id, { ...p });
    }

    this.physics = new PhysicsWorld();
    this.physics.spawnPlayers(players.map((p) => p.id));

    this.eventDirector = new EventDirector({
      onEventWarning: (event) => this.callbacks.onEventWarning(event),
      onEventStarted: (event) => this.callbacks.onEventStarted(event),
      onEventEnded: (event) => this.callbacks.onEventEnded(event),
    });
  }

  public start(): void {
    this.lastTickTimeMs = Date.now();
    this.callbacks.onCountdownStarted(
      this.id,
      GAME_CONFIG.COUNTDOWN_DURATION_MS,
      this.buildSnapshot()
    );

    // 60Hz loop timer
    this.loopTimer = setInterval(() => {
      const now = Date.now();
      const rawDt = Math.min(100, Math.max(0, now - this.lastTickTimeMs));
      this.lastTickTimeMs = now;
      this.advance(rawDt);
    }, 1000 / GAME_CONFIG.PHYSICS_FPS);
  }

  public stop(): void {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.eventDirector.cleanup(this.physics);
    this.physics.dispose();
  }

  public getStatus(): 'countdown' | 'playing' | 'finished' {
    return this.status;
  }

  public setPlayerInput(playerId: string, seq: number, moveX: number, moveZ: number): void {
    if (this.status !== 'playing') return;
    this.physics.setPlayerInput(playerId, seq, moveX, moveZ);
  }

  public startDashCharge(playerId: string): void {
    if (this.status !== 'playing') return;
    this.physics.startDashCharge(playerId, this.simTimeMs);
  }

  public releaseDash(playerId: string): boolean {
    if (this.status !== 'playing') return false;
    return this.physics.releaseDash(playerId, this.simTimeMs);
  }

  public eliminateDisconnectedPlayer(playerId: string): void {
    if (this.status === 'finished') return;
    const changed = this.physics.markDisconnectedEliminated(playerId, this.elapsedMs);
    if (!changed) return;

    this.eliminationRecords.push({
      playerId,
      eliminatedAt: this.elapsedMs,
      fallY: GAME_CONFIG.ELIMINATION_Y - 2,
    });
    this.evaluateMatchState([{ playerId, fallY: GAME_CONFIG.ELIMINATION_Y - 2 }]);
  }

  /**
   * Deterministic advance method (used both by real-time loop and tests).
   */
  public advance(dtMs: number): void {
    if (this.status === 'finished') return;

    this.simTimeMs += dtMs;

    if (this.status === 'countdown') {
      this.countdownRemainingMs = Math.max(0, this.countdownRemainingMs - dtMs);
      this.snapshotAccumulatorMs += dtMs;
      if (this.countdownRemainingMs <= 0) {
        this.status = 'playing';
        this.callbacks.onMatchStarted(this.id);
        this.callbacks.onSnapshot(this.buildSnapshot());
        this.snapshotAccumulatorMs = 0;
      } else if (this.snapshotAccumulatorMs >= GAME_CONFIG.SNAPSHOT_INTERVAL_MS) {
        this.snapshotAccumulatorMs = 0;
        this.callbacks.onSnapshot(this.buildSnapshot());
      }
      return;
    }

    this.physicsAccumulatorMs += dtMs;
    const stepMs = GAME_CONFIG.PHYSICS_DT * 1000;

    while (this.physicsAccumulatorMs >= stepMs && this.status === 'playing') {
      this.physicsAccumulatorMs -= stepMs;
      this.elapsedMs += stepMs;

      this.physics.step(GAME_CONFIG.PHYSICS_DT, this.simTimeMs);
      const impacts = this.physics.drainImpacts();
      if (impacts.length > 0) {
        this.pendingImpacts.push(...impacts);
      }
      const explosions = this.physics.drainExplosions();
      if (explosions.length > 0) {
        this.pendingExplosions.push(...explosions);
      }

      this.eventDirector.update(stepMs, this.elapsedMs, this.physics);

      // Final showdown logic
      const aliveCount = this.physics.getAliveCount();
      if (
        !this.finalShowdown &&
        aliveCount === 2 &&
        (this.initialPlayerCount >= 3 || this.elapsedMs >= 12000)
      ) {
        this.finalShowdown = true;
      }

      if (this.finalShowdown) {
        const currentR = this.physics.getArenaRadius();
        if (currentR > GAME_CONFIG.ARENA_MIN_RADIUS) {
          this.physics.setArenaRadius(
            Math.max(
              GAME_CONFIG.ARENA_MIN_RADIUS,
              currentR - GAME_CONFIG.FINAL_SHOWDOWN_SHRINK_RATE * GAME_CONFIG.PHYSICS_DT
            )
          );
        }
      }

      const newlyEliminated = this.physics.checkEliminations(this.elapsedMs);
      if (newlyEliminated.length > 0) {
        for (const elim of newlyEliminated) {
          this.eliminationRecords.push({
            playerId: elim.playerId,
            eliminatedAt: this.elapsedMs,
            fallY: elim.fallY,
          });
        }
        this.evaluateMatchState(newlyEliminated);
      }
    }

    if (this.status === 'playing') {
      this.snapshotAccumulatorMs += dtMs;
      if (this.snapshotAccumulatorMs >= GAME_CONFIG.SNAPSHOT_INTERVAL_MS) {
        this.snapshotAccumulatorMs = 0;
        this.callbacks.onSnapshot(this.buildSnapshot());
      }
    }
  }

  private evaluateMatchState(batch: Array<{ playerId: string; fallY: number }>): void {
    const aliveIds = this.physics.getAlivePlayerIds();
    const remainingCount = aliveIds.length;

    if (
      !this.finalShowdown &&
      remainingCount === 2 &&
      (this.initialPlayerCount >= 3 || this.elapsedMs >= 12000)
    ) {
      this.finalShowdown = true;
    }

    for (const item of batch) {
      const info = this.playerMap.get(item.playerId);
      this.callbacks.onPlayerEliminated({
        playerId: item.playerId,
        playerName: info?.name ?? 'Wobble',
        remainingCount,
        finalShowdown: this.finalShowdown,
      });
    }

    if (remainingCount <= 1) {
      this.finishMatch(aliveIds, batch);
    }
  }

  private finishMatch(
    aliveIds: string[],
    lastEliminatedBatch: Array<{ playerId: string; fallY: number }>
  ): void {
    this.status = 'finished';
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }

    let winnerId: string | null = null;
    let isDraw = false;

    if (aliveIds.length === 1) {
      winnerId = aliveIds[0];
    } else if (lastEliminatedBatch.length >= 2) {
      // Simultaneous elimination tie-breaker: highest Y wins if clearly separated, else draw
      const sorted = [...lastEliminatedBatch].sort((a, b) => b.fallY - a.fallY);
      if (sorted[0].fallY - sorted[1].fallY > 0.08) {
        winnerId = sorted[0].playerId;
      } else {
        isDraw = true;
      }
    } else if (lastEliminatedBatch.length === 1) {
      winnerId = lastEliminatedBatch[0].playerId;
    } else {
      isDraw = true;
    }

    const rankings = this.buildRankings(winnerId, isDraw);
    const winnerInfo = winnerId ? this.playerMap.get(winnerId) ?? null : null;

    // Emit one final snapshot so clients see final positions/states
    this.callbacks.onSnapshot(this.buildSnapshot());

    this.callbacks.onMatchFinished({
      matchId: this.id,
      roomId: this.roomId,
      winnerId,
      winnerName: winnerInfo?.name ?? null,
      isDraw,
      rankings,
      durationMs: Math.round(this.elapsedMs),
    });
  }

  private buildRankings(winnerId: string | null, isDraw: boolean): PlayerRanking[] {
    const elimByPlayer = new Map<string, { eliminatedAt: number; fallY: number }>();
    for (const rec of this.eliminationRecords) {
      elimByPlayer.set(rec.playerId, {
        eliminatedAt: rec.eliminatedAt,
        fallY: rec.fallY,
      });
    }

    const entries = Array.from(this.playerMap.values()).map((p) => {
      const elim = elimByPlayer.get(p.id);
      const isWinner = winnerId === p.id;
      return {
        player: p,
        isWinner,
        eliminatedAt: elim ? Math.round(elim.eliminatedAt) : null,
        fallY: elim ? elim.fallY : 999,
      };
    });

    entries.sort((a, b) => {
      if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
      const aTime = a.eliminatedAt ?? Number.MAX_SAFE_INTEGER;
      const bTime = b.eliminatedAt ?? Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return bTime - aTime;
      return b.fallY - a.fallY;
    });

    return entries.map((entry, idx) => ({
      playerId: entry.player.id,
      name: entry.player.name,
      colorIndex: entry.player.colorIndex,
      color: entry.player.color,
      rank: isDraw && idx <= 1 ? 1 : idx + 1,
      survivedMs: entry.eliminatedAt ?? Math.round(this.elapsedMs),
      eliminatedAt: entry.eliminatedAt,
    }));
  }

  public buildSnapshot(): GameSnapshot {
    const impacts = this.pendingImpacts.slice(-8);
    this.pendingImpacts = [];
    const explosions = this.pendingExplosions.slice(-4);
    this.pendingExplosions = [];
    return {
      seq: ++this.snapshotSeq,
      serverTime: Date.now(),
      matchId: this.id,
      status: this.status,
      countdownRemainingMs: Math.round(this.countdownRemainingMs),
      elapsedMs: Math.round(this.elapsedMs),
      arenaRadius: Math.round(this.physics.getArenaRadius() * 1000) / 1000,
      finalShowdown: this.finalShowdown,
      players: this.physics.getPlayerSnapshots(this.simTimeMs),
      events: this.eventDirector.getActiveEvents(),
      giantBall: this.physics.getGiantBallSnapshot(),
      powerups: this.physics.getPowerups(),
      recentImpacts: impacts.length > 0 ? impacts : undefined,
      recentExplosions: explosions.length > 0 ? explosions : undefined,
    };
  }
}
