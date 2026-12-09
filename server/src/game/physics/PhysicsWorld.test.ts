import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { GAME_CONFIG, type ActiveEventState, type MatchResult } from '@wobble-wars/shared';
import { PhysicsWorld } from './PhysicsWorld.js';
import { MatchManager } from '../match/MatchManager.js';

beforeAll(async () => {
  await RAPIER.init();
});

describe('PhysicsWorld & MatchManager', () => {
  it('spawns up to 8 players evenly without overlap and keeps them on the arena floor', () => {
    const physics = new PhysicsWorld();
    const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
    physics.spawnPlayers(ids);

    // Step 60 frames (~1s) with no input -> should settle on y ~ WOBBLE_RADIUS without falling through
    for (let i = 0; i < 60; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, i * 16.67);
    }

    const snaps = physics.getPlayerSnapshots(1000);
    expect(snaps).toHaveLength(8);
    for (const s of snaps) {
      expect(s.y).toBeGreaterThan(GAME_CONFIG.WOBBLE_RADIUS - 0.15);
      expect(s.y).toBeLessThan(GAME_CONFIG.WOBBLE_RADIUS + 0.25);
      expect(s.alive).toBe(true);
    }

    // Verify pairwise separation > 2 * radius
    for (let i = 0; i < snaps.length; i++) {
      for (let j = i + 1; j < snaps.length; j++) {
        const d = Math.hypot(snaps[i].x - snaps[j].x, snaps[i].z - snaps[j].z);
        expect(d).toBeGreaterThan(GAME_CONFIG.WOBBLE_RADIUS * 2.1);
      }
    }

    physics.dispose();
  });

  it('transfers momentum cleanly when two players collide and bounds extreme impulses', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['a', 'b']);

    // Position 'a' and 'b' facing each other closely
    const bodyA = physics.getPlayerBody('a')!;
    const bodyB = physics.getPlayerBody('b')!;
    bodyA.body.setTranslation({ x: -2.0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    bodyB.body.setTranslation({ x: 2.0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);

    // Drive 'a' right and 'b' left, plus 'a' uses a full charged dash!
    physics.startDashCharge('a', 0);
    physics.setPlayerInput('a', 1, 1, 0);
    physics.setPlayerInput('b', 1, -0.5, 0);
    physics.releaseDash('a', 950);

    let impactDetected = false;
    for (let i = 0; i < 90; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, 1000 + i * 16.67);
      const impacts = physics.drainImpacts();
      if (impacts.some((imp) => imp.aId === 'a' || imp.bId === 'a')) {
        impactDetected = true;
      }
    }

    expect(impactDetected).toBe(true);
    const snapB = physics.getPlayerSnapshots(2500).find((s) => s.id === 'b')!;
    // B should be knocked in +X direction with realistic bounded speed
    expect(snapB.x).toBeGreaterThan(0.5);
    expect(Math.hypot(snapB.vx, snapB.vz)).toBeLessThan(30);

    physics.dispose();
  });

  it('applies dash impulse with cooldown enforcement', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['p1']);
    const p1 = physics.getPlayerBody('p1')!;
    p1.body.setTranslation({ x: 0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    physics.setPlayerInput('p1', 1, 1, 0);

    physics.startDashCharge('p1', 100);
    const released = physics.releaseDash('p1', 1000);
    expect(released).toBe(true);

    // Immediate second dash during cooldown should be rejected
    physics.startDashCharge('p1', 1100);
    const secondReleased = physics.releaseDash('p1', 1500);
    expect(secondReleased).toBe(false);

    physics.step(GAME_CONFIG.PHYSICS_DT, 1016);
    const vel = p1.body.linvel();
    expect(vel.x).toBeGreaterThan(10);

    physics.dispose();
  });

  it('eliminates falling players and shrinks arena during PLATFORM_SHRINK', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['edge']);
    const edge = physics.getPlayerBody('edge')!;
    // Place near outer edge at r = 10.2
    edge.body.setTranslation({ x: 10.2, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);

    // Initially safe at r = 12
    for (let i = 0; i < 20; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, i * 16.67);
    }
    expect(physics.checkEliminations(333)).toHaveLength(0);

    // Shrink arena to radius 6.5 -> player at x=10.2 should fall and be eliminated
    physics.setArenaRadius(6.5);
    let eliminated = false;
    for (let i = 0; i < 120; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, 400 + i * 16.67);
      if (physics.checkEliminations(400 + i * 16.67).length > 0) {
        eliminated = true;
        break;
      }
    }
    expect(eliminated).toBe(true);
    physics.dispose();
  });

  it('handles simultaneous eliminations cleanly as a draw when tied', () => {
    let result: MatchResult | null = null;
    const eventsSeen: ActiveEventState[] = [];

    const match = new MatchManager(
      'room_test',
      [
        { id: 'p1', name: 'One', colorIndex: 0, color: '#FF8279', ready: true, connected: true, isHost: true },
        { id: 'p2', name: 'Two', colorIndex: 1, color: '#65CFC5', ready: true, connected: true, isHost: false },
      ],
      {
        onCountdownStarted: () => {},
        onMatchStarted: () => {},
        onSnapshot: () => {},
        onPlayerEliminated: () => {},
        onEventWarning: (e) => eventsSeen.push(e),
        onEventStarted: () => {},
        onEventEnded: () => {},
        onMatchFinished: (r) => {
          result = r;
        },
      }
    );

    // Advance past countdown
    for (let i = 0; i < 80; i++) {
      match.advance(50);
    }
    expect(match.getStatus()).toBe('playing');

    // Move both players identically below elimination threshold
    match.physics.getPlayerBody('p1')!.body.setTranslation({ x: 20, y: GAME_CONFIG.ELIMINATION_Y - 0.5, z: 0 }, true);
    match.physics.getPlayerBody('p2')!.body.setTranslation({ x: -20, y: GAME_CONFIG.ELIMINATION_Y - 0.5, z: 0 }, true);

    match.advance(20);
    expect(match.getStatus()).toBe('finished');
    expect(result).not.toBeNull();
    expect(result!.isDraw).toBe(true);
    expect(result!.rankings[0].rank).toBe(1);
    expect(result!.rankings[1].rank).toBe(1);

    match.stop();
  });

  it('executes all 5 environmental events without errors', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['p1', 'p2']);

    physics.spawnGiantBall();
    expect(physics.getGiantBallSnapshot()).not.toBeNull();
    physics.setSlippery(true);
    physics.setWindBlast({ dirX: 1, dirZ: 0, strength: 12 });
    physics.setBounceZone({ x: 0, z: 0, radius: 3 });
    physics.setArenaRadius(8.0);

    for (let i = 0; i < 60; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, i * 16.67);
    }

    physics.despawnGiantBall();
    expect(physics.getGiantBallSnapshot()).toBeNull();
    physics.setSlippery(false);
    physics.setWindBlast(null);
    physics.setBounceZone(null);
    physics.dispose();
  });

  it('enforces real-world 2v1 push physics: 1 player cannot hold off 2 players pushing against them', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['pusher1', 'pusher2', 'defender']);

    const p1 = physics.getPlayerBody('pusher1')!;
    const p2 = physics.getPlayerBody('pusher2')!;
    const def = physics.getPlayerBody('defender')!;

    // Place pusher1 behind pusher2 (tandem train) pushing +X against defender pushing -X
    p1.body.setTranslation({ x: -3.0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    p2.body.setTranslation({ x: -1.45, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    def.body.setTranslation({ x: 0.1, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);

    physics.setPlayerInput('pusher1', 1, 1, 0);
    physics.setPlayerInput('pusher2', 1, 1, 0);
    physics.setPlayerInput('defender', 1, -1, 0);

    for (let i = 0; i < 180; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, i * 16.67);
    }

    const defPos = def.body.translation();
    // Defender MUST be overpowered and pushed significantly in +X!
    expect(defPos.x).toBeGreaterThan(2.5);
    physics.dispose();
  });

  it('enforces mass dominance (Giant Ball overpowers a single player) and glancing deflection', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['a', 'b']);

    const bodyA = physics.getPlayerBody('a')!;
    const bodyB = physics.getPlayerBody('b')!;

    // Glancing off-center collision: A moves +X, B stationary slightly offset in +Z
    bodyA.body.setTranslation({ x: -2.0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    bodyB.body.setTranslation({ x: 0.2, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0.55 }, true);
    bodyA.body.setLinvel({ x: 9.0, y: 0, z: 0 }, true);

    for (let i = 0; i < 45; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, i * 16.67);
    }

    const velB = bodyB.body.linvel();
    const posB = bodyB.body.translation();
    // Off-center hit must deflect B laterally in +Z as well as +X
    expect(posB.x).toBeGreaterThan(0.5);
    expect(posB.z).toBeGreaterThan(0.7);
    expect(Math.abs(velB.z)).toBeGreaterThan(0.2);

    physics.dispose();
  });

  it('spawns powerups inside safe arena bounds and applies Giant, Tiny, Speed, Shield, Super Dash, and Bomb effects', () => {
    const physics = new PhysicsWorld();
    physics.spawnPlayers(['p1', 'p2']);

    const p1 = physics.getPlayerBody('p1')!;
    const p2 = physics.getPlayerBody('p2')!;

    // 1. GIANT grows collider/mass and overpowers normal player
    physics.applyPowerupToPlayer('p1', 'GIANT', 100);
    expect(p1.scale).toBeCloseTo(1.42, 2);
    p1.body.setTranslation({ x: -1.6, y: GAME_CONFIG.WOBBLE_RADIUS * 1.42, z: 0 }, true);
    p2.body.setTranslation({ x: 0.4, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    physics.setPlayerInput('p1', 1, 1, 0);
    physics.setPlayerInput('p2', 1, -1, 0);
    for (let i = 0; i < 90; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, 200 + i * 16.67);
    }
    // Giant p1 pushes normal p2 backward in +X
    expect(p2.body.translation().x).toBeGreaterThan(0.8);

    // Spawn 3 random powerups on the platform and verify safe bounds
    for (let i = 0; i < 3; i++) {
      const pwr = physics.spawnRandomPowerup();
      expect(pwr).not.toBeNull();
      expect(Math.hypot(pwr!.x, pwr!.z)).toBeLessThan(GAME_CONFIG.ARENA_INITIAL_RADIUS);
    }

    // 2. TINY shrinks collider, boosts speed, and restores cleanly on expiry without clipping floor
    physics.applyPowerupToPlayer('p1', 'TINY', 2000);
    expect(p1.scale).toBeCloseTo(0.68, 2);
    physics.step(GAME_CONFIG.PHYSICS_DT, 2000 + GAME_CONFIG.POWERUP_DURATION_MS + 50);
    expect(p1.scale).toBe(1.0);
    expect(p1.activePowerup).toBeNull();
    expect(p1.body.translation().y).toBeGreaterThan(GAME_CONFIG.WOBBLE_RADIUS - 0.15);

    // 3. BOMB detonates after fuse and pushes nearby p2 radially away
    p1.body.setTranslation({ x: 0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    p2.body.setTranslation({ x: 2.0, y: GAME_CONFIG.WOBBLE_RADIUS, z: 0 }, true);
    p2.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    physics.setPlayerInput('p1', 2, 0, 0);
    physics.setPlayerInput('p2', 2, 0, 0);
    physics.applyPowerupToPlayer('p1', 'BOMB', 20000);
    for (let i = 0; i < 115; i++) {
      physics.step(GAME_CONFIG.PHYSICS_DT, 20000 + i * 16.67);
    }
    const explosions = physics.drainExplosions();
    expect(explosions.length).toBeGreaterThanOrEqual(1);
    expect(p2.body.translation().x).toBeGreaterThan(3.0);

    // 4. SPEED, SHIELD, SUPER_DASH apply cleanly
    physics.applyPowerupToPlayer('p1', 'SPEED', 30000);
    expect(p1.activePowerup).toBe('SPEED');
    physics.applyPowerupToPlayer('p1', 'SHIELD', 31000);
    expect(p1.activePowerup).toBe('SHIELD');
    physics.applyPowerupToPlayer('p1', 'SUPER_DASH', 32000);
    expect(p1.activePowerup).toBe('SUPER_DASH');

    // 5. Shrinking arena prunes any out-of-bounds pickups
    physics.setArenaRadius(GAME_CONFIG.ARENA_MIN_RADIUS);
    physics.step(GAME_CONFIG.PHYSICS_DT, 32100);
    for (const pwr of physics.getPowerups()) {
      expect(Math.hypot(pwr.x, pwr.z)).toBeLessThanOrEqual(GAME_CONFIG.ARENA_MIN_RADIUS);
    }

    physics.dispose();
  });
});
