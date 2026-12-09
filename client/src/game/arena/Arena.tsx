import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GAME_CONFIG, PALETTE } from '@wobble-wars/shared';
import { useSettingsStore } from '../../store/useSettingsStore';
import { gameRuntime } from '../physics/gameRuntime';

export function Arena() {
  const arenaGroupRef = useRef<THREE.Group>(null);
  const dangerRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const quality = useSettingsStore((s) => s.resolvedQuality);

  const initialR = GAME_CONFIG.ARENA_INITIAL_RADIUS;

  useFrame((state) => {
    if (!arenaGroupRef.current) return;
    const currentR = gameRuntime.getArenaRadius();
    const scale = currentR / initialR;
    arenaGroupRef.current.scale.set(scale, 1, scale);

    if (dangerRingMatRef.current) {
      const snap = gameRuntime.getLatestSnapshot();
      const pulseSpeed = snap?.finalShowdown ? 7.0 : 2.5;
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * pulseSpeed);
      dangerRingMatRef.current.emissiveIntensity = snap?.finalShowdown
        ? 0.25 + pulse * 0.35
        : 0.08 + pulse * 0.12;
    }
  });

  const receiveShadow = quality !== 'low';

  return (
    <group ref={arenaGroupRef}>
      {/* Main circular playable top deck (top surface at y = 0) */}
      <mesh position={[0, -0.35, 0]} receiveShadow={receiveShadow}>
        <cylinderGeometry args={[initialR, initialR * 0.96, 0.7, 64]} />
        <meshStandardMaterial color={PALETTE.warmCream} roughness={0.55} metalness={0.02} />
      </mesh>

      {/* Playable center emblem */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={receiveShadow}>
        <ringGeometry args={[2.2, 2.55, 48]} />
        <meshStandardMaterial color={PALETTE.oceanTeal} roughness={0.6} />
      </mesh>

      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={receiveShadow}>
        <ringGeometry args={[5.8, 6.1, 56]} />
        <meshStandardMaterial color={PALETTE.butterYellow} roughness={0.6} />
      </mesh>

      {/* Danger outer zone warning band */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={receiveShadow}>
        <ringGeometry args={[initialR - GAME_CONFIG.ARENA_DANGER_RING_WIDTH, initialR - 0.12, 64]} />
        <meshStandardMaterial
          ref={dangerRingMatRef}
          color={PALETTE.coral}
          emissive={PALETTE.coral}
          emissiveIntensity={0.12}
          roughness={0.5}
        />
      </mesh>

      {/* Smooth rounded outer bumper rim */}
      <mesh position={[0, -0.06, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow={receiveShadow}>
        <torusGeometry args={[initialR - 0.08, 0.16, 14, 64]} />
        <meshStandardMaterial color={PALETTE.coral} roughness={0.35} />
      </mesh>

      {/* Floating island under-shell */}
      <mesh position={[0, -1.25, 0]}>
        <cylinderGeometry args={[initialR * 0.95, initialR * 0.62, 1.15, 48]} />
        <meshStandardMaterial color={PALETTE.oceanTeal} roughness={0.6} />
      </mesh>

      {/* Deep navy base cap */}
      <mesh position={[0, -2.15, 0]}>
        <cylinderGeometry args={[initialR * 0.62, initialR * 0.25, 0.75, 36]} />
        <meshStandardMaterial color={PALETTE.deepNavy} roughness={0.7} />
      </mesh>
    </group>
  );
}
