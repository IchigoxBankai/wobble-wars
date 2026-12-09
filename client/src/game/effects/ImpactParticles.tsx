import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@wobble-wars/shared';
import { useSettingsStore } from '../../store/useSettingsStore';
import { gameRuntime } from '../physics/gameRuntime';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

const MAX_PARTICLES = 48;

export function ImpactParticles() {
  const quality = useSettingsStore((s) => s.resolvedQuality);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pool = useMemo<ParticleSlot[]>(
    () =>
      Array.from({ length: MAX_PARTICLES }, () => ({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        size: 0.14,
      })),
    []
  );
  const nextCursor = useRef(0);

  useFrame((_, dt) => {
    if (!meshRef.current) return;
    const clampedDt = Math.min(0.05, dt);

    const impacts = gameRuntime.drainImpactEffects();
    const perImpactCount = quality === 'low' ? 3 : 6;

    for (const imp of impacts) {
      for (let i = 0; i < perImpactCount; i++) {
        const slot = pool[nextCursor.current];
        nextCursor.current = (nextCursor.current + 1) % MAX_PARTICLES;

        const angle = (Math.PI * 2 * i) / perImpactCount + Math.random() * 0.5;
        const speed = 2.4 + Math.random() * 3.8 * (0.6 + imp.intensity);
        slot.active = true;
        slot.x = imp.x;
        slot.y = imp.y + 0.15;
        slot.z = imp.z;
        slot.vx = Math.cos(angle) * speed;
        slot.vy = 2.5 + Math.random() * 2.8;
        slot.vz = Math.sin(angle) * speed;
        slot.life = 0;
        slot.maxLife = 0.35 + Math.random() * 0.18;
        slot.size = 0.12 + imp.intensity * 0.1;
      }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pool[i];
      if (!p.active) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
        continue;
      }

      p.life += clampedDt;
      if (p.life >= p.maxLife) {
        p.active = false;
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
        continue;
      }

      p.vy -= 14 * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;

      const s = p.size * (1 - p.life / p.maxLife);
      dummy.position.set(p.x, p.y, p.z);
      dummy.scale.setScalar(Math.max(0.01, s));
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color={PALETTE.butterYellow} />
    </instancedMesh>
  );
}
