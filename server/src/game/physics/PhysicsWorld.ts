import RAPIER from '@dimforge/rapier3d-compat';
import {
  GAME_CONFIG,
  type ArenaPowerup,
  type BombExplosionEvent,
  type BounceZoneData,
  type CollisionImpactEvent,
  type GiantBallSnapshot,
  type PlayerSnapshot,
  type PowerupType,
  type WindBlastData,
} from '@wobble-wars/shared';
import { generateId } from '../../utils/id.js';

export interface PlayerPhysicsBody {
  playerId: string;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  alive: boolean;
  yaw: number;
  lastMoveDirX: number;
  lastMoveDirZ: number;
  inputX: number;
  inputZ: number;
  lastInputSeq: number;
  dashCharging: boolean;
  dashChargeStartMs: number;
  dashCooldownUntilMs: number;
  dashBurstUntilMs: number;
  bounceCooldownUntilMs: number;
  eliminatedAt: number | null;
  scale: number;
  currentRadius: number;
  activePowerup: PowerupType | null;
  powerupExpiresAtMs: number;
  bombDetonateAtMs: number;
}

export class PhysicsWorld {
  public readonly world: RAPIER.World;
  private readonly eventQueue: RAPIER.EventQueue;
  private readonly arenaBody: RAPIER.RigidBody;
  private readonly arenaCollider: RAPIER.Collider;
  private readonly players = new Map<string, PlayerPhysicsBody>();
  private readonly colliderToPlayer = new Map<number, string>();

  private arenaRadius: number = GAME_CONFIG.ARENA_INITIAL_RADIUS;
  private slippery = false;
  private windBlast: WindBlastData | null = null;
  private bounceZone: BounceZoneData | null = null;

  private giantBallBody: RAPIER.RigidBody | null = null;
  private giantBallCollider: RAPIER.Collider | null = null;
  private giantBallRadius = 2.05;

  private powerups: ArenaPowerup[] = [];
  private nextPowerupSpawnAtMs = -1;
  private lastSpawnedPowerupType: PowerupType | null = null;

  private recentImpacts: CollisionImpactEvent[] = [];
  private recentExplosions: BombExplosionEvent[] = [];
  private disposed = false;

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -22.0, z: 0 });
    this.world.timestep = GAME_CONFIG.PHYSICS_DT;
    this.eventQueue = new RAPIER.EventQueue(true);

    // Circular floating arena platform (top surface at y = 0)
    const arenaBodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
      0,
      -GAME_CONFIG.ARENA_THICKNESS / 2,
      0
    );
    this.arenaBody = this.world.createRigidBody(arenaBodyDesc);

    const arenaColDesc = RAPIER.ColliderDesc.cylinder(
      GAME_CONFIG.ARENA_THICKNESS / 2,
      this.arenaRadius
    )
      .setFriction(0.35)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setRestitution(0.2);

    this.arenaCollider = this.world.createCollider(arenaColDesc, this.arenaBody);
  }

  public spawnPlayers(playerIds: string[]): void {
    const count = playerIds.length;
    const spawnR = Math.min(
      this.arenaRadius * GAME_CONFIG.ARENA_SPAWN_RADIUS_RATIO,
      this.arenaRadius - GAME_CONFIG.WOBBLE_RADIUS * 2.2
    );

    playerIds.forEach((playerId, index) => {
      const angle = (Math.PI * 2 * index) / Math.max(count, 1);
      const x = count === 1 ? 0 : Math.cos(angle) * spawnR;
      const z = count === 1 ? 0 : Math.sin(angle) * spawnR;
      // Face toward center initially
      const yaw = Math.atan2(-x, -z);

      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, GAME_CONFIG.WOBBLE_SPAWN_Y, z)
        .setLinearDamping(GAME_CONFIG.WOBBLE_LINEAR_DAMPING)
        .setAngularDamping(GAME_CONFIG.WOBBLE_ANGULAR_DAMPING)
        .setCcdEnabled(true)
        .enabledRotations(true, true, true);

      const body = this.world.createRigidBody(bodyDesc);
      const colDesc = RAPIER.ColliderDesc.ball(GAME_CONFIG.WOBBLE_RADIUS)
        .setMass(GAME_CONFIG.WOBBLE_MASS)
        .setRestitution(GAME_CONFIG.WOBBLE_RESTITUTION)
        .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Average)
        .setFriction(GAME_CONFIG.WOBBLE_FRICTION)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

      const collider = this.world.createCollider(colDesc, body);

      const dirLen = Math.hypot(-x, -z) || 1;
      this.players.set(playerId, {
        playerId,
        body,
        collider,
        alive: true,
        yaw,
        lastMoveDirX: -x / dirLen,
        lastMoveDirZ: -z / dirLen,
        inputX: 0,
        inputZ: 0,
        lastInputSeq: 0,
        dashCharging: false,
        dashChargeStartMs: 0,
        dashCooldownUntilMs: 0,
        dashBurstUntilMs: 0,
        bounceCooldownUntilMs: 0,
        eliminatedAt: null,
        scale: 1.0,
        currentRadius: GAME_CONFIG.WOBBLE_RADIUS,
        activePowerup: null,
        powerupExpiresAtMs: 0,
        bombDetonateAtMs: 0,
      });
      this.colliderToPlayer.set(collider.handle, playerId);
    });
  }

  public setPlayerInput(playerId: string, seq: number, moveX: number, moveZ: number): void {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    if (seq < p.lastInputSeq) return;

    p.lastInputSeq = seq;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      p.inputX = moveX / mag;
      p.inputZ = moveZ / mag;
    } else {
      p.inputX = moveX;
      p.inputZ = moveZ;
    }

    if (mag > 0.12) {
      p.lastMoveDirX = p.inputX / Math.min(mag, 1);
      p.lastMoveDirZ = p.inputZ / Math.min(mag, 1);
      const norm = Math.hypot(p.lastMoveDirX, p.lastMoveDirZ) || 1;
      p.lastMoveDirX /= norm;
      p.lastMoveDirZ /= norm;
      p.yaw = Math.atan2(p.lastMoveDirX, p.lastMoveDirZ);
    }
  }

  public startDashCharge(playerId: string, nowMs: number): void {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;
    if (p.dashCharging) return;
    if (nowMs < p.dashCooldownUntilMs) return;

    p.dashCharging = true;
    p.dashChargeStartMs = nowMs;
  }

  public releaseDash(playerId: string, nowMs: number): boolean {
    const p = this.players.get(playerId);
    if (!p || !p.alive || !p.dashCharging) return false;

    const heldMs = Math.max(0, nowMs - p.dashChargeStartMs);
    const chargeRatio = Math.max(
      GAME_CONFIG.DASH_MIN_CHARGE_RATIO,
      Math.min(1, heldMs / GAME_CONFIG.DASH_MAX_CHARGE_MS)
    );

    p.dashCharging = false;
    const cooldownMult =
      p.activePowerup === 'SUPER_DASH' ? 0.5 : p.activePowerup === 'SPEED' ? 0.65 : 1.0;
    p.dashCooldownUntilMs = nowMs + GAME_CONFIG.DASH_COOLDOWN_MS * cooldownMult;
    p.dashBurstUntilMs = nowMs + 340;

    const dirMag = Math.hypot(p.inputX, p.inputZ);
    let dirX = p.lastMoveDirX;
    let dirZ = p.lastMoveDirZ;
    if (dirMag > 0.12) {
      dirX = p.inputX / dirMag;
      dirZ = p.inputZ / dirMag;
      p.lastMoveDirX = dirX;
      p.lastMoveDirZ = dirZ;
      p.yaw = Math.atan2(dirX, dirZ);
    }

    const baseImpulse =
      GAME_CONFIG.DASH_MIN_IMPULSE +
      (GAME_CONFIG.DASH_MAX_IMPULSE - GAME_CONFIG.DASH_MIN_IMPULSE) * chargeRatio;
    const powerMult =
      p.activePowerup === 'SUPER_DASH'
        ? 1.38
        : p.activePowerup === 'GIANT'
        ? 1.9
        : p.activePowerup === 'TINY'
        ? 0.72
        : 1.0;
    const impulseMag = baseImpulse * powerMult;

    p.body.applyImpulse(
      {
        x: dirX * impulseMag,
        y: GAME_CONFIG.DASH_UPWARD_POP * (0.6 + 0.4 * chargeRatio) * (p.activePowerup === 'GIANT' ? 1.8 : 1.0),
        z: dirZ * impulseMag,
      },
      true
    );

    return true;
  }

  public setArenaRadius(radius: number): void {
    const clamped = Math.max(GAME_CONFIG.ARENA_MIN_RADIUS, Math.min(GAME_CONFIG.ARENA_INITIAL_RADIUS, radius));
    if (Math.abs(clamped - this.arenaRadius) > 0.015) {
      this.arenaRadius = clamped;
      this.arenaCollider.setRadius(clamped);
    } else {
      this.arenaRadius = clamped;
    }
  }

  public getArenaRadius(): number {
    return this.arenaRadius;
  }

  public setSlippery(active: boolean): void {
    this.slippery = active;
    this.arenaCollider.setFriction(active ? 0.02 : 0.35);
    for (const p of this.players.values()) {
      p.body.setLinearDamping(
        active ? GAME_CONFIG.WOBBLE_SLIPPERY_DAMPING : GAME_CONFIG.WOBBLE_LINEAR_DAMPING
      );
      p.collider.setFriction(active ? 0.02 : GAME_CONFIG.WOBBLE_FRICTION);
    }
  }

  public setWindBlast(wind: WindBlastData | null): void {
    this.windBlast = wind;
  }

  public setBounceZone(zone: BounceZoneData | null): void {
    this.bounceZone = zone;
  }

  public spawnGiantBall(): void {
    this.despawnGiantBall();
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.max(3, this.arenaRadius * 0.72);
    const x = Math.cos(angle) * spawnDist;
    const z = Math.sin(angle) * spawnDist;

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, 6.5, z)
      .setLinearDamping(0.32)
      .setAngularDamping(0.25)
      .setCcdEnabled(true);

    const body = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.ball(this.giantBallRadius)
      .setMass(10.0)
      .setRestitution(0.82)
      .setFriction(0.55)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    const collider = this.world.createCollider(colDesc, body);

    // Give it an initial sweep velocity across the arena
    const targetAngle = angle + Math.PI + (Math.random() - 0.5) * 0.8;
    body.setLinvel(
      {
        x: Math.cos(targetAngle) * 7.5,
        y: -2.0,
        z: Math.sin(targetAngle) * 7.5,
      },
      true
    );

    this.giantBallBody = body;
    this.giantBallCollider = collider;
  }

  public despawnGiantBall(): void {
    if (this.giantBallBody) {
      this.world.removeRigidBody(this.giantBallBody);
      this.giantBallBody = null;
      this.giantBallCollider = null;
    }
  }

  public spawnRandomPowerup(forcedType?: PowerupType): ArenaPowerup | null {
    if (this.powerups.length >= GAME_CONFIG.POWERUP_MAX_ON_ARENA) return null;
    const allTypes: PowerupType[] = ['GIANT', 'TINY', 'SPEED', 'BOMB', 'SHIELD', 'SUPER_DASH'];
    let candidates = allTypes;
    if (!forcedType && this.lastSpawnedPowerupType) {
      candidates = allTypes.filter((t) => t !== this.lastSpawnedPowerupType);
    }
    const type = forcedType ?? candidates[Math.floor(Math.random() * candidates.length)];
    this.lastSpawnedPowerupType = type;

    const maxR = Math.max(1.2, this.arenaRadius - 1.85);
    // Uniform area distribution across the circular platform
    const r = Math.sqrt(Math.random()) * maxR;
    const angle = Math.random() * Math.PI * 2;
    const powerup: ArenaPowerup = {
      id: generateId('pwr'),
      type,
      x: Math.round(Math.cos(angle) * r * 100) / 100,
      z: Math.round(Math.sin(angle) * r * 100) / 100,
    };
    this.powerups.push(powerup);
    return powerup;
  }

  public applyPowerupToPlayer(playerId: string, type: PowerupType, nowMs: number): void {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return;

    this.clearPlayerPowerup(p);
    p.activePowerup = type;

    switch (type) {
      case 'GIANT':
        this.setPlayerSize(p, 1.42, 2.4);
        p.powerupExpiresAtMs = nowMs + GAME_CONFIG.POWERUP_DURATION_MS;
        break;
      case 'TINY':
        this.setPlayerSize(p, 0.68, 0.55);
        p.powerupExpiresAtMs = nowMs + GAME_CONFIG.POWERUP_DURATION_MS;
        break;
      case 'SPEED':
        p.powerupExpiresAtMs = nowMs + GAME_CONFIG.POWERUP_DURATION_MS;
        break;
      case 'SHIELD':
        p.collider.setRestitution(0.92);
        p.powerupExpiresAtMs = nowMs + GAME_CONFIG.POWERUP_DURATION_MS;
        break;
      case 'SUPER_DASH':
        p.dashCooldownUntilMs = 0;
        p.powerupExpiresAtMs = nowMs + GAME_CONFIG.POWERUP_DURATION_MS;
        break;
      case 'BOMB':
        p.bombDetonateAtMs = nowMs + GAME_CONFIG.POWERUP_BOMB_FUSE_MS;
        p.powerupExpiresAtMs = p.bombDetonateAtMs;
        break;
    }
  }

  private clearPlayerPowerup(p: PlayerPhysicsBody): void {
    if (p.scale !== 1.0) {
      this.setPlayerSize(p, 1.0, 1.0);
    }
    p.collider.setRestitution(GAME_CONFIG.WOBBLE_RESTITUTION);
    p.activePowerup = null;
    p.powerupExpiresAtMs = 0;
    p.bombDetonateAtMs = 0;
  }

  private setPlayerSize(p: PlayerPhysicsBody, scale: number, massMult: number): void {
    const newRadius = GAME_CONFIG.WOBBLE_RADIUS * scale;
    const pos = p.body.translation();
    if (newRadius > p.currentRadius && pos.y < newRadius + 0.12) {
      p.body.setTranslation(
        { x: pos.x, y: pos.y + (newRadius - p.currentRadius) + 0.04, z: pos.z },
        true
      );
    }
    p.collider.setRadius(newRadius);
    p.collider.setMass(GAME_CONFIG.WOBBLE_MASS * massMult);
    p.scale = scale;
    p.currentRadius = newRadius;
  }

  private detonateBomb(carrier: PlayerPhysicsBody): void {
    const origin = carrier.body.translation();
    const blastRadius = GAME_CONFIG.POWERUP_BOMB_RADIUS;

    // Tiny celebratory hop for the carrier
    carrier.body.applyImpulse({ x: 0, y: 2.2 * carrier.scale, z: 0 }, true);

    for (const target of this.players.values()) {
      if (!target.alive || target.playerId === carrier.playerId) continue;
      const tPos = target.body.translation();
      const dx = tPos.x - origin.x;
      const dy = tPos.y - origin.y;
      const dz = tPos.z - origin.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > blastRadius) continue;

      const falloff = 1 - (dist / blastRadius) * 0.62;
      const horizLen = Math.hypot(dx, dz) || 1;
      const shieldMult = target.activePowerup === 'SHIELD' ? 0.45 : 1.0;
      const imp = GAME_CONFIG.POWERUP_BOMB_IMPULSE * falloff * shieldMult;

      target.body.applyImpulse(
        {
          x: (dx / horizLen) * imp,
          y: 3.4 * falloff * shieldMult,
          z: (dz / horizLen) * imp,
        },
        true
      );
    }

    if (this.giantBallBody) {
      const bPos = this.giantBallBody.translation();
      const dx = bPos.x - origin.x;
      const dz = bPos.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= blastRadius + this.giantBallRadius) {
        const len = dist || 1;
        this.giantBallBody.applyImpulse({ x: (dx / len) * 28, y: 8, z: (dz / len) * 28 }, true);
      }
    }

    this.recentExplosions.push({
      x: Math.round(origin.x * 100) / 100,
      y: Math.round(origin.y * 100) / 100,
      z: Math.round(origin.z * 100) / 100,
      radius: blastRadius,
    });
    this.recentImpacts.push({
      x: origin.x,
      y: origin.y,
      z: origin.z,
      intensity: 1.0,
      aId: carrier.playerId,
      bId: 'bomb_blast',
    });
  }

  public step(dt: number, nowMs: number): void {
    if (this.disposed) return;

    // Powerup spawning & shrinking-edge safety cleanup
    const safePowerupLimit = Math.max(1.2, this.arenaRadius - 0.75);
    this.powerups = this.powerups.filter((pwr) => Math.hypot(pwr.x, pwr.z) <= safePowerupLimit);
    if (this.nextPowerupSpawnAtMs < 0) {
      this.nextPowerupSpawnAtMs = nowMs + GAME_CONFIG.POWERUP_FIRST_SPAWN_MS;
    }
    if (nowMs >= this.nextPowerupSpawnAtMs) {
      this.spawnRandomPowerup();
      this.nextPowerupSpawnAtMs = nowMs + GAME_CONFIG.POWERUP_SPAWN_INTERVAL_MS;
    }

    const accelBase = this.slippery ? GAME_CONFIG.WOBBLE_SLIPPERY_ACCEL : GAME_CONFIG.WOBBLE_MOVE_ACCEL;

    for (const p of this.players.values()) {
      if (!p.alive) continue;

      // Handle active powerup expiration or bomb detonation
      if (p.activePowerup) {
        if (p.activePowerup === 'BOMB' && nowMs >= p.bombDetonateAtMs) {
          this.detonateBomb(p);
          this.clearPlayerPowerup(p);
        } else if (nowMs >= p.powerupExpiresAtMs) {
          this.clearPlayerPowerup(p);
        }
      }

      const pos = p.body.translation();
      const vel = p.body.linvel();

      // Check pickup collection
      if (pos.y > -0.4 && pos.y < 2.4 && this.powerups.length > 0) {
        const pickR = p.currentRadius + GAME_CONFIG.POWERUP_PICKUP_RADIUS;
        for (let i = this.powerups.length - 1; i >= 0; i--) {
          const item = this.powerups[i];
          const dx = pos.x - item.x;
          const dz = pos.z - item.z;
          if (dx * dx + dz * dz <= pickR * pickR) {
            this.powerups.splice(i, 1);
            this.applyPowerupToPlayer(p.playerId, item.type, nowMs);
            break;
          }
        }
      }

      const distFromCenter = Math.hypot(pos.x, pos.z);
      const overArena = distFromCenter <= this.arenaRadius + p.currentRadius * 0.45;
      const grounded = overArena && pos.y <= p.currentRadius + 0.16 && pos.y >= -0.15;

      // Powerup force & speed modifiers
      const accelMult =
        p.activePowerup === 'GIANT'
          ? 2.25
          : p.activePowerup === 'TINY'
          ? 1.48
          : p.activePowerup === 'SPEED'
          ? 1.55
          : 1.0;
      const maxSpeedMult =
        p.activePowerup === 'GIANT'
          ? 0.92
          : p.activePowerup === 'TINY'
          ? 1.45
          : p.activePowerup === 'SPEED'
          ? 1.5
          : 1.0;

      // Movement force: grounded players exert full leg traction; airborne/falling players have minimal air nudge
      const chargeSlowdown = p.dashCharging ? 0.52 : 1.0;
      const airFactor = grounded ? 1.0 : GAME_CONFIG.WOBBLE_AIR_CONTROL;
      const horizSpeed = Math.hypot(vel.x, vel.z);

      const inputMag = Math.hypot(p.inputX, p.inputZ);
      if (inputMag > 0.05) {
        // Allow full force when accelerating, turning, or pushing against resistance (dot <= 0 or below max speed)
        const dot = vel.x * p.inputX + vel.z * p.inputZ;
        const speedFactor = horizSpeed > GAME_CONFIG.WOBBLE_MAX_SPEED * maxSpeedMult && dot > 0 ? 0.12 : 1.0;
        const impulseScale = accelBase * accelMult * chargeSlowdown * airFactor * speedFactor * dt;
        p.body.applyImpulse(
          {
            x: p.inputX * impulseScale,
            y: 0,
            z: p.inputZ * impulseScale,
          },
          true
        );
      }

      // Wind blast environmental force (heavier Giant resists wind more; lighter Tiny feels it more)
      if (this.windBlast) {
        p.body.applyImpulse(
          {
            x: this.windBlast.dirX * this.windBlast.strength * dt,
            y: 0,
            z: this.windBlast.dirZ * this.windBlast.strength * dt,
          },
          true
        );
      }

      // Bounce zone check
      if (this.bounceZone && grounded && nowMs >= p.bounceCooldownUntilMs) {
        const dx = pos.x - this.bounceZone.x;
        const dz = pos.z - this.bounceZone.z;
        if (dx * dx + dz * dz <= this.bounceZone.radius * this.bounceZone.radius) {
          p.bounceCooldownUntilMs = nowMs + 420;
          const outLen = Math.hypot(dx, dz) || 1;
          const massComp = p.activePowerup === 'GIANT' ? 2.1 : p.activePowerup === 'TINY' ? 0.65 : 1.0;
          p.body.applyImpulse(
            {
              x: (dx / outLen) * 2.2 * massComp,
              y: 12.2 * massComp,
              z: (dz / outLen) * 2.2 * massComp,
            },
            true
          );
          this.recentImpacts.push({
            x: pos.x,
            y: pos.y,
            z: pos.z,
            intensity: 0.75,
            aId: p.playerId,
            bId: 'bounce_zone',
          });
        }
      }
    }

    // Keep Giant Ball rolling across the arena
    if (this.giantBallBody) {
      const bPos = this.giantBallBody.translation();
      const bVel = this.giantBallBody.linvel();
      const distFromCenter = Math.hypot(bPos.x, bPos.z);

      // Gently steer back toward arena center if near edge, or keep rolling
      if (distFromCenter > Math.max(2.5, this.arenaRadius * 0.76)) {
        const toCenterX = -bPos.x / (distFromCenter || 1);
        const toCenterZ = -bPos.z / (distFromCenter || 1);
        this.giantBallBody.applyImpulse(
          {
            x: toCenterX * 36 * dt,
            y: 0,
            z: toCenterZ * 36 * dt,
          },
          true
        );
      }

      if (this.windBlast) {
        this.giantBallBody.applyImpulse(
          {
            x: this.windBlast.dirX * this.windBlast.strength * 2.5 * dt,
            y: 0,
            z: this.windBlast.dirZ * this.windBlast.strength * 2.5 * dt,
          },
          true
        );
      }

      // Respawn above if Giant Ball somehow falls off
      if (bPos.y < -3.5) {
        this.giantBallBody.setTranslation({ x: 0, y: 7.5, z: 0 }, true);
        this.giantBallBody.setLinvel({ x: (Math.random() - 0.5) * 6, y: -1, z: (Math.random() - 0.5) * 6 }, true);
      } else if (Math.hypot(bVel.x, bVel.z) < 2.2 && bPos.y < 3.0) {
        const nudgeAngle = Math.random() * Math.PI * 2;
        this.giantBallBody.applyImpulse(
          { x: Math.cos(nudgeAngle) * 14 * dt, y: 0, z: Math.sin(nudgeAngle) * 14 * dt },
          true
        );
      }
    }

    this.world.step(this.eventQueue);

    // Drain collision events to emit audio/visual impacts & dash knockback boosts
    this.eventQueue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const p1Id = this.colliderToPlayer.get(h1);
      const p2Id = this.colliderToPlayer.get(h2);

      if (p1Id && p2Id) {
        const p1 = this.players.get(p1Id);
        const p2 = this.players.get(p2Id);
        if (!p1 || !p2 || !p1.alive || !p2.alive) return;

        const pos1 = p1.body.translation();
        const pos2 = p2.body.translation();
        const vel1 = p1.body.linvel();
        const vel2 = p2.body.linvel();

        const dx = pos2.x - pos1.x;
        const dy = pos2.y - pos1.y;
        const dz = pos2.z - pos1.z;
        const dist = Math.hypot(dx, dy, dz) || 1;
        const nx = dx / dist;
        const nz = dz / dist;

        const relSpeed = Math.hypot(vel1.x - vel2.x, vel1.z - vel2.z);
        const p1Dashing = nowMs <= p1.dashBurstUntilMs;
        const p2Dashing = nowMs <= p2.dashBurstUntilMs;

        // Rapier already resolves real mass/velocity collision impulses; apply symmetric Newton's 3rd law dash follow-through only on active dash bursts
        if (p1Dashing && !p2Dashing) {
          const shieldDamp = p2.activePowerup === 'SHIELD' ? 0.45 : 1.0;
          const giantBonus = p1.activePowerup === 'GIANT' ? 1.35 : 1.0;
          const boost = Math.min(GAME_CONFIG.COLLISION_MAX_IMPULSE * 0.55, (2.4 + relSpeed * 0.25) * giantBonus) * shieldDamp;
          p2.body.applyImpulse({ x: nx * boost, y: 0.7 * shieldDamp, z: nz * boost }, true);
          p1.body.applyImpulse({ x: -nx * boost * 0.35, y: 0.2, z: -nz * boost * 0.35 }, true);
        } else if (p2Dashing && !p1Dashing) {
          const shieldDamp = p1.activePowerup === 'SHIELD' ? 0.45 : 1.0;
          const giantBonus = p2.activePowerup === 'GIANT' ? 1.35 : 1.0;
          const boost = Math.min(GAME_CONFIG.COLLISION_MAX_IMPULSE * 0.55, (2.4 + relSpeed * 0.25) * giantBonus) * shieldDamp;
          p1.body.applyImpulse({ x: -nx * boost, y: 0.7 * shieldDamp, z: -nz * boost }, true);
          p2.body.applyImpulse({ x: nx * boost * 0.35, y: 0.2, z: nx * boost * 0.35 }, true);
        }

        const intensity = Math.min(1, Math.max(0.18, relSpeed / 13 + (p1Dashing || p2Dashing ? 0.35 : 0)));
        this.recentImpacts.push({
          x: (pos1.x + pos2.x) * 0.5,
          y: (pos1.y + pos2.y) * 0.5,
          z: (pos1.z + pos2.z) * 0.5,
          intensity,
          aId: p1Id,
          bId: p2Id,
        });
      } else if ((p1Id || p2Id) && this.giantBallCollider) {
        const gbHandle = this.giantBallCollider.handle;
        if (h1 === gbHandle || h2 === gbHandle) {
          const pid = p1Id ?? p2Id!;
          const p = this.players.get(pid);
          if (p && p.alive) {
            const pPos = p.body.translation();
            this.recentImpacts.push({
              x: pPos.x,
              y: pPos.y,
              z: pPos.z,
              intensity: 0.9,
              aId: pid,
              bId: 'giant_ball',
            });
          }
        }
      }
    });
  }

  public checkEliminations(elapsedMs: number): Array<{ playerId: string; fallY: number }> {
    const eliminatedNow: Array<{ playerId: string; fallY: number }> = [];

    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const pos = p.body.translation();
      if (pos.y < GAME_CONFIG.ELIMINATION_Y) {
        p.alive = false;
        p.dashCharging = false;
        p.inputX = 0;
        p.inputZ = 0;
        p.eliminatedAt = elapsedMs;
        this.clearPlayerPowerup(p);
        eliminatedNow.push({ playerId: p.playerId, fallY: pos.y });
      }
    }

    return eliminatedNow;
  }

  public markDisconnectedEliminated(playerId: string, elapsedMs: number): boolean {
    const p = this.players.get(playerId);
    if (!p || !p.alive) return false;
    p.alive = false;
    p.dashCharging = false;
    p.inputX = 0;
    p.inputZ = 0;
    p.eliminatedAt = elapsedMs;
    p.body.setTranslation({ x: 0, y: GAME_CONFIG.ELIMINATION_Y - 2, z: 0 }, true);
    p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    return true;
  }

  public getAliveCount(): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (p.alive) count++;
    }
    return count;
  }

  public getAlivePlayerIds(): string[] {
    const ids: string[] = [];
    for (const p of this.players.values()) {
      if (p.alive) ids.push(p.playerId);
    }
    return ids;
  }

  public getPlayerSnapshots(nowMs: number): PlayerSnapshot[] {
    const snapshots: PlayerSnapshot[] = [];
    for (const p of this.players.values()) {
      const pos = p.body.translation();
      const vel = p.body.linvel();
      const dashCharge = p.dashCharging
        ? Math.min(1, Math.max(0, (nowMs - p.dashChargeStartMs) / GAME_CONFIG.DASH_MAX_CHARGE_MS))
        : 0;
      const dashCooldown =
        p.dashCooldownUntilMs > nowMs
          ? Math.min(1, (p.dashCooldownUntilMs - nowMs) / GAME_CONFIG.DASH_COOLDOWN_MS)
          : 0;

      const bombFuseProgress =
        p.activePowerup === 'BOMB' && p.bombDetonateAtMs > nowMs
          ? Math.min(
              1,
              Math.max(
                0,
                1 - (p.bombDetonateAtMs - nowMs) / GAME_CONFIG.POWERUP_BOMB_FUSE_MS
              )
            )
          : 0;

      snapshots.push({
        id: p.playerId,
        x: Math.round(pos.x * 1000) / 1000,
        y: Math.round(pos.y * 1000) / 1000,
        z: Math.round(pos.z * 1000) / 1000,
        vx: Math.round(vel.x * 100) / 100,
        vy: Math.round(vel.y * 100) / 100,
        vz: Math.round(vel.z * 100) / 100,
        yaw: Math.round(p.yaw * 1000) / 1000,
        alive: p.alive,
        dashCharge: Math.round(dashCharge * 100) / 100,
        dashCooldown: Math.round(dashCooldown * 100) / 100,
        eliminatedAt: p.eliminatedAt,
        lastInputSeq: p.lastInputSeq,
        scale: p.scale,
        activePowerup: p.activePowerup,
        powerupRemainingMs:
          p.activePowerup && p.powerupExpiresAtMs > nowMs
            ? Math.round(p.powerupExpiresAtMs - nowMs)
            : 0,
        bombFuseProgress: Math.round(bombFuseProgress * 100) / 100,
      });
    }
    return snapshots;
  }

  public getGiantBallSnapshot(): GiantBallSnapshot | null {
    if (!this.giantBallBody) return null;
    const pos = this.giantBallBody.translation();
    const vel = this.giantBallBody.linvel();
    const rot = this.giantBallBody.rotation();
    return {
      x: Math.round(pos.x * 1000) / 1000,
      y: Math.round(pos.y * 1000) / 1000,
      z: Math.round(pos.z * 1000) / 1000,
      vx: Math.round(vel.x * 100) / 100,
      vy: Math.round(vel.y * 100) / 100,
      vz: Math.round(vel.z * 100) / 100,
      qx: Math.round(rot.x * 1000) / 1000,
      qy: Math.round(rot.y * 1000) / 1000,
      qz: Math.round(rot.z * 1000) / 1000,
      qw: Math.round(rot.w * 1000) / 1000,
      radius: this.giantBallRadius,
    };
  }

  public getPowerups(): ArenaPowerup[] {
    return this.powerups.map((p) => ({ ...p }));
  }

  public drainImpacts(): CollisionImpactEvent[] {
    if (this.recentImpacts.length === 0) return [];
    const copy = this.recentImpacts;
    this.recentImpacts = [];
    return copy;
  }

  public drainExplosions(): BombExplosionEvent[] {
    if (this.recentExplosions.length === 0) return [];
    const copy = this.recentExplosions;
    this.recentExplosions = [];
    return copy;
  }

  public getPlayerBody(playerId: string): PlayerPhysicsBody | undefined {
    return this.players.get(playerId);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.eventQueue.free();
    this.world.free();
  }
}
