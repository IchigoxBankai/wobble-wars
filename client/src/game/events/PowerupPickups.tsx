import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GAME_CONFIG, PALETTE, type PowerupType } from '@wobble-wars/shared';
import { gameRuntime } from '../physics/gameRuntime';

const POWERUP_COLORS: Record<PowerupType, string> = {
  GIANT: PALETTE.coral,
  TINY: '#6EC1FF',
  SPEED: PALETTE.butterYellow,
  BOMB: '#253449',
  SHIELD: PALETTE.oceanTeal,
  SUPER_DASH: PALETTE.lavender,
};

interface ActiveExplosion {
  active: boolean;
  x: number;
  y: number;
  z: number;
  maxRadius: number;
  age: number;
}

const MAX_PICKUP_SLOTS: number = GAME_CONFIG.POWERUP_MAX_ON_ARENA;
const MAX_EXPLOSION_RINGS = 4;

export function PowerupPickups() {
  const slotRefs = useRef<Array<THREE.Group | null>>([]);
  const coreRefs = useRef<Array<THREE.Mesh | null>>([]);
  const ringRefs = useRef<Array<THREE.Mesh | null>>([]);
  const explosionRefs = useRef<Array<THREE.Mesh | null>>([]);

  const explosionPool = useMemo<ActiveExplosion[]>(
    () =>
      Array.from({ length: MAX_EXPLOSION_RINGS }, () => ({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        maxRadius: 4.5,
        age: 0,
      })),
    []
  );
  const expCursor = useRef(0);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const clampedDt = Math.min(0.05, dt);
    const powerups = gameRuntime.getPowerups();

    for (let i = 0; i < MAX_PICKUP_SLOTS; i++) {
      const group = slotRefs.current[i];
      const core = coreRefs.current[i];
      const ring = ringRefs.current[i];
      if (!group || !core || !ring) continue;

      const item = powerups[i];
      if (!item) {
        group.visible = false;
        continue;
      }

      group.visible = true;
      group.position.set(item.x, 0, item.z);

      const bobY = 0.72 + Math.sin(t * 3.4 + i * 1.3) * 0.14;
      core.position.y = bobY;
      core.rotation.y = t * 2.1 + i;
      core.rotation.x = Math.sin(t * 1.5 + i) * 0.22;

      const scaleBase =
        item.type === 'GIANT' ? 0.56 : item.type === 'TINY' ? 0.34 : 0.44;
      core.scale.setScalar(scaleBase);

      const colorHex = POWERUP_COLORS[item.type];
      const coreMat = core.material as THREE.MeshStandardMaterial;
      coreMat.color.set(colorHex);
      coreMat.emissive.set(item.type === 'BOMB' ? PALETTE.coral : colorHex);
      coreMat.emissiveIntensity = item.type === 'BOMB' ? 0.45 : 0.25;

      const ringMat = ring.material as THREE.MeshBasicMaterial;
      ringMat.color.set(item.type === 'BOMB' ? PALETTE.coral : colorHex);
      const pulse = 0.9 + 0.14 * Math.sin(t * 5 + i);
      ring.scale.set(pulse, pulse, 1);
    }

    // Drain bomb explosions for shockwave ring VFX
    const newExplosions = gameRuntime.drainExplosionEffects();
    for (const exp of newExplosions) {
      const slot = explosionPool[expCursor.current];
      expCursor.current = (expCursor.current + 1) % MAX_EXPLOSION_RINGS;
      slot.active = true;
      slot.x = exp.x;
      slot.y = Math.max(0.08, exp.y);
      slot.z = exp.z;
      slot.maxRadius = exp.radius;
      slot.age = 0;
    }

    for (let i = 0; i < MAX_EXPLOSION_RINGS; i++) {
      const mesh = explosionRefs.current[i];
      const slot = explosionPool[i];
      if (!mesh) continue;

      if (!slot.active) {
        mesh.visible = false;
        continue;
      }

      slot.age += clampedDt;
      const duration = 0.42;
      if (slot.age >= duration) {
        slot.active = false;
        mesh.visible = false;
        continue;
      }

      const progress = slot.age / duration;
      const r = 0.6 + progress * slot.maxRadius;
      mesh.visible = true;
      mesh.position.set(slot.x, 0.08, slot.z);
      mesh.scale.set(r, r, 1);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - progress) * 0.85;
    }
  });

  return (
    <group>
      {Array.from({ length: MAX_PICKUP_SLOTS }, (_, i) => (
        <group
          key={`pwr_slot_${i}`}
          ref={(el) => {
            slotRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh
            ref={(el) => {
              coreRefs.current[i] = el;
            }}
            castShadow
          >
            <octahedronGeometry args={[1, 1]} />
            <meshStandardMaterial roughness={0.22} metalness={0.12} />
          </mesh>
          <mesh
            ref={(el) => {
              ringRefs.current[i] = el;
            }}
            position={[0, 0.03, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.55, 0.72, 28]} />
            <meshBasicMaterial transparent opacity={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {Array.from({ length: MAX_EXPLOSION_RINGS }, (_, i) => (
        <mesh
          key={`exp_ring_${i}`}
          ref={(el) => {
            explosionRefs.current[i] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.72, 1.0, 36]} />
          <meshBasicMaterial color={PALETTE.coral} transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
