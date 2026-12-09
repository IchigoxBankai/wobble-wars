import {
  GAME_CONFIG,
  type ActiveEventState,
  type ArenaPowerup,
  type BombExplosionEvent,
  type CollisionImpactEvent,
  type GameSnapshot,
  type GiantBallSnapshot,
  type PlayerSnapshot,
  type PowerupType,
} from '@wobble-wars/shared';

interface TimestampedSnapshot {
  recvAtMs: number;
  snapshot: GameSnapshot;
}

export interface InterpolatedPlayer {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  alive: boolean;
  dashCharge: number;
  dashCooldown: number;
  impactBounce: number;
  scale: number;
  activePowerup: PowerupType | null;
  powerupRemainingMs: number;
  bombFuseProgress: number;
}

export interface LocalInputState {
  moveX: number;
  moveZ: number;
  seq: number;
  charging: boolean;
}

class GameRuntime {
  private snapshots: TimestampedSnapshot[] = [];
  private latestSnapshot: GameSnapshot | null = null;
  private localPlayerId: string | null = null;

  public localInput: LocalInputState = {
    moveX: 0,
    moveZ: 0,
    seq: 0,
    charging: false,
  };

  // Client-side prediction state for local player
  private predX = 0;
  private predY: number = GAME_CONFIG.WOBBLE_SPAWN_Y;
  private predZ = 0;
  private predVx = 0;
  private predVy = 0;
  private predVz = 0;
  private predYaw = 0;
  private predInitialized = false;

  private impactEffectsQueue: CollisionImpactEvent[] = [];
  private explosionEffectsQueue: BombExplosionEvent[] = [];
  private playerImpactUntil = new Map<string, { until: number; intensity: number }>();
  private cameraShake = 0;
  private smoothedArenaRadius: number = GAME_CONFIG.ARENA_INITIAL_RADIUS;

  public reset(): void {
    this.snapshots = [];
    this.latestSnapshot = null;
    this.predInitialized = false;
    this.impactEffectsQueue = [];
    this.explosionEffectsQueue = [];
    this.playerImpactUntil.clear();
    this.cameraShake = 0;
    this.smoothedArenaRadius = GAME_CONFIG.ARENA_INITIAL_RADIUS;
    this.localInput = { moveX: 0, moveZ: 0, seq: 0, charging: false };
  }

  public setLocalPlayerId(id: string | null): void {
    this.localPlayerId = id;
  }

  public ingestSnapshot(snapshot: GameSnapshot): void {
    const now = performance.now();
    this.latestSnapshot = snapshot;
    this.snapshots.push({ recvAtMs: now, snapshot });
    if (this.snapshots.length > 8) {
      this.snapshots.shift();
    }

    if (snapshot.recentImpacts && snapshot.recentImpacts.length > 0) {
      for (const imp of snapshot.recentImpacts) {
        this.impactEffectsQueue.push(imp);
        this.playerImpactUntil.set(imp.aId, { until: now + 260, intensity: imp.intensity });
        if (imp.bId !== 'giant_ball' && imp.bId !== 'bounce_zone') {
          this.playerImpactUntil.set(imp.bId, { until: now + 260, intensity: imp.intensity });
        }
        this.cameraShake = Math.min(0.65, this.cameraShake + imp.intensity * 0.25);
      }
    }

    if (snapshot.recentExplosions && snapshot.recentExplosions.length > 0) {
      for (const exp of snapshot.recentExplosions) {
        this.explosionEffectsQueue.push(exp);
        this.cameraShake = Math.min(0.85, this.cameraShake + 0.45);
      }
    }

    // Reconcile local prediction with authoritative server snapshot
    if (this.localPlayerId) {
      const serverMe = snapshot.players.find((p) => p.id === this.localPlayerId);
      if (serverMe) {
        if (!this.predInitialized || !serverMe.alive || snapshot.status !== 'playing') {
          this.predX = serverMe.x;
          this.predY = serverMe.y;
          this.predZ = serverMe.z;
          this.predVx = serverMe.vx;
          this.predVy = serverMe.vy;
          this.predVz = serverMe.vz;
          this.predYaw = serverMe.yaw;
          this.predInitialized = true;
        } else {
          const err = Math.hypot(
            serverMe.x - this.predX,
            serverMe.y - this.predY,
            serverMe.z - this.predZ
          );
          if (err > 1.8) {
            // Hard snap on large divergence (e.g., high-speed collision or dash)
            this.predX = serverMe.x;
            this.predY = serverMe.y;
            this.predZ = serverMe.z;
            this.predVx = serverMe.vx;
            this.predVy = serverMe.vy;
            this.predVz = serverMe.vz;
          } else {
            // Tight reconciliation when being pushed by others or colliding
            const blend = err > 0.16 ? 0.62 : 0.28;
            this.predX += (serverMe.x - this.predX) * blend;
            this.predY += (serverMe.y - this.predY) * 0.55;
            this.predZ += (serverMe.z - this.predZ) * blend;
            this.predVx += (serverMe.vx - this.predVx) * 0.6;
            this.predVy = serverMe.vy;
            this.predVz += (serverMe.vz - this.predVz) * 0.6;
          }
        }
      }
    }
  }

  public stepFrame(dt: number): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.cameraShake = Math.max(0, this.cameraShake - clampedDt * 1.9);

    const snap = this.latestSnapshot;
    if (!snap) return;

    this.smoothedArenaRadius += (snap.arenaRadius - this.smoothedArenaRadius) * Math.min(1, clampedDt * 8);

    // Local player lightweight input prediction (only while alive & playing)
    if (this.predInitialized && this.localPlayerId && snap.status === 'playing') {
      const serverMe = snap.players.find((p) => p.id === this.localPlayerId);
      if (serverMe && serverMe.alive) {
        const isSlippery = snap.events.some(
          (e) => e.type === 'SLIPPERY_FLOOR' && e.phase === 'active'
        );
        const accelMult =
          serverMe.activePowerup === 'GIANT'
            ? 1.75
            : serverMe.activePowerup === 'TINY'
            ? 1.48
            : serverMe.activePowerup === 'SPEED'
            ? 1.55
            : 1.0;
        const accel =
          (isSlippery ? GAME_CONFIG.WOBBLE_SLIPPERY_ACCEL : GAME_CONFIG.WOBBLE_MOVE_ACCEL) *
          accelMult;
        const damping = isSlippery
          ? GAME_CONFIG.WOBBLE_SLIPPERY_DAMPING
          : GAME_CONFIG.WOBBLE_LINEAR_DAMPING;

        const chargeSlow = this.localInput.charging ? 0.58 : 1.0;
        this.predVx += this.localInput.moveX * accel * chargeSlow * clampedDt;
        this.predVz += this.localInput.moveZ * accel * chargeSlow * clampedDt;

        const dampFactor = Math.exp(-damping * clampedDt);
        this.predVx *= dampFactor;
        this.predVz *= dampFactor;

        this.predX += this.predVx * clampedDt;
        this.predY += this.predVy * clampedDt;
        this.predZ += this.predVz * clampedDt;

        const mag = Math.hypot(this.localInput.moveX, this.localInput.moveZ);
        if (mag > 0.12) {
          const targetYaw = Math.atan2(this.localInput.moveX, this.localInput.moveZ);
          let diff = targetYaw - this.predYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.predYaw += diff * Math.min(1, clampedDt * 14);
        }
      }
    }
  }

  public getInterpolatedPlayers(): InterpolatedPlayer[] {
    if (this.snapshots.length === 0) return [];
    const now = performance.now();
    // 65ms render interpolation buffer smooths 20Hz snapshots cleanly
    const renderTime = now - 65;

    let older = this.snapshots[0];
    let newer = this.snapshots[this.snapshots.length - 1];

    for (let i = 0; i < this.snapshots.length - 1; i++) {
      if (this.snapshots[i].recvAtMs <= renderTime && this.snapshots[i + 1].recvAtMs >= renderTime) {
        older = this.snapshots[i];
        newer = this.snapshots[i + 1];
        break;
      }
    }

    const span = Math.max(1, newer.recvAtMs - older.recvAtMs);
    const alpha =
      older === newer ? 1 : Math.max(0, Math.min(1.25, (renderTime - older.recvAtMs) / span));

    const olderById = new Map<string, PlayerSnapshot>();
    for (const p of older.snapshot.players) {
      olderById.set(p.id, p);
    }

    return newer.snapshot.players.map((np) => {
      const imp = this.playerImpactUntil.get(np.id);
      const impactBounce =
        imp && imp.until > now ? imp.intensity * ((imp.until - now) / 260) : 0;

      // Local player uses responsive predicted + reconciled transform when alive
      if (
        np.id === this.localPlayerId &&
        this.predInitialized &&
        np.alive &&
        newer.snapshot.status === 'playing'
      ) {
        return {
          id: np.id,
          x: this.predX,
          y: this.predY,
          z: this.predZ,
          vx: this.predVx,
          vy: this.predVy,
          vz: this.predVz,
          yaw: this.predYaw,
          alive: np.alive,
          dashCharge: np.dashCharge,
          dashCooldown: np.dashCooldown,
          impactBounce,
          scale: np.scale ?? 1,
          activePowerup: np.activePowerup ?? null,
          powerupRemainingMs: np.powerupRemainingMs ?? 0,
          bombFuseProgress: np.bombFuseProgress ?? 0,
        };
      }

      const op = olderById.get(np.id) ?? np;
      const t = Math.min(1, alpha);
      let yawDiff = np.yaw - op.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      return {
        id: np.id,
        x: op.x + (np.x - op.x) * t,
        y: op.y + (np.y - op.y) * t,
        z: op.z + (np.z - op.z) * t,
        vx: op.vx + (np.vx - op.vx) * t,
        vy: op.vy + (np.vy - op.vy) * t,
        vz: op.vz + (np.vz - op.vz) * t,
        yaw: op.yaw + yawDiff * t,
        alive: np.alive,
        dashCharge: np.dashCharge,
        dashCooldown: np.dashCooldown,
        impactBounce,
        scale: np.scale ?? 1,
        activePowerup: np.activePowerup ?? null,
        powerupRemainingMs: np.powerupRemainingMs ?? 0,
        bombFuseProgress: np.bombFuseProgress ?? 0,
      };
    });
  }

  public getInterpolatedGiantBall(): GiantBallSnapshot | null {
    if (this.snapshots.length === 0) return null;
    const now = performance.now();
    const renderTime = now - 65;

    let older = this.snapshots[0];
    let newer = this.snapshots[this.snapshots.length - 1];
    for (let i = 0; i < this.snapshots.length - 1; i++) {
      if (this.snapshots[i].recvAtMs <= renderTime && this.snapshots[i + 1].recvAtMs >= renderTime) {
        older = this.snapshots[i];
        newer = this.snapshots[i + 1];
        break;
      }
    }

    const nb = newer.snapshot.giantBall;
    if (!nb) return null;
    const ob = older.snapshot.giantBall ?? nb;
    const span = Math.max(1, newer.recvAtMs - older.recvAtMs);
    const t = older === newer ? 1 : Math.max(0, Math.min(1, (renderTime - older.recvAtMs) / span));

    return {
      x: ob.x + (nb.x - ob.x) * t,
      y: ob.y + (nb.y - ob.y) * t,
      z: ob.z + (nb.z - ob.z) * t,
      vx: nb.vx,
      vy: nb.vy,
      vz: nb.vz,
      qx: nb.qx,
      qy: nb.qy,
      qz: nb.qz,
      qw: nb.qw,
      radius: nb.radius,
    };
  }

  public getArenaRadius(): number {
    return this.smoothedArenaRadius;
  }

  public getActiveEvents(): ActiveEventState[] {
    return this.latestSnapshot?.events ?? [];
  }

  public getLatestSnapshot(): GameSnapshot | null {
    return this.latestSnapshot;
  }

  public getCameraShake(): number {
    return this.cameraShake;
  }

  public getPowerups(): ArenaPowerup[] {
    return this.latestSnapshot?.powerups ?? [];
  }

  public drainImpactEffects(): CollisionImpactEvent[] {
    if (this.impactEffectsQueue.length === 0) return [];
    const copy = this.impactEffectsQueue;
    this.impactEffectsQueue = [];
    return copy;
  }

  public drainExplosionEffects(): BombExplosionEvent[] {
    if (this.explosionEffectsQueue.length === 0) return [];
    const copy = this.explosionEffectsQueue;
    this.explosionEffectsQueue = [];
    return copy;
  }
}

export const gameRuntime = new GameRuntime();
