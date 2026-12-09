import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@wobble-wars/shared';
import { gameRuntime } from '../physics/gameRuntime';

const WIND_STREAK_COUNT = 18;

export function ArenaEventsVisuals() {
  const giantBallRef = useRef<THREE.Group>(null);
  const slipperyRef = useRef<THREE.Mesh>(null);
  const bounceRef = useRef<THREE.Group>(null);
  const bounceRingRef = useRef<THREE.Mesh>(null);
  const shrinkTargetRef = useRef<THREE.Mesh>(null);
  const windGroupRef = useRef<THREE.Group>(null);
  const windStreaksRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const streakSeeds = useMemo(
    () =>
      Array.from({ length: WIND_STREAK_COUNT }, (_, i) => ({
        offset: (i / WIND_STREAK_COUNT) * 20,
        lateral: ((i % 7) - 3) * 2.8,
        height: 0.4 + (i % 4) * 0.55,
        speed: 14 + (i % 3) * 3,
      })),
    []
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const events = gameRuntime.getActiveEvents();
    const gb = gameRuntime.getInterpolatedGiantBall();
    const arenaR = gameRuntime.getArenaRadius();

    // Giant Ball
    if (giantBallRef.current) {
      if (gb) {
        giantBallRef.current.visible = true;
        giantBallRef.current.position.set(gb.x, gb.y, gb.z);
        giantBallRef.current.quaternion.set(gb.qx, gb.qy, gb.qz, gb.qw);
        giantBallRef.current.scale.setScalar(gb.radius);
      } else {
        giantBallRef.current.visible = false;
      }
    }

    // Slippery floor sheen
    const slipperyEvt = events.find((e) => e.type === 'SLIPPERY_FLOOR' && e.phase === 'active');
    if (slipperyRef.current) {
      slipperyRef.current.visible = Boolean(slipperyEvt);
      if (slipperyEvt) {
        slipperyRef.current.scale.set(arenaR, arenaR, 1);
      }
    }

    // Bounce zone
    const bounceEvt = events.find((e) => e.type === 'BOUNCE_ZONE' && e.bounceZone);
    if (bounceRef.current && bounceEvt?.bounceZone) {
      bounceRef.current.visible = true;
      bounceRef.current.position.set(bounceEvt.bounceZone.x, 0.025, bounceEvt.bounceZone.z);
      const r = bounceEvt.bounceZone.radius;
      bounceRef.current.scale.set(r, 1, r);

      if (bounceRingRef.current) {
        const pulse = (t * 2.2) % 1;
        bounceRingRef.current.position.y = 0.05 + pulse * 0.85;
        bounceRingRef.current.scale.setScalar(0.85 + pulse * 0.35);
        const mat = bounceRingRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = bounceEvt.phase === 'warning' ? 0.35 : (1 - pulse) * 0.85;
      }
    } else if (bounceRef.current) {
      bounceRef.current.visible = false;
    }

    // Platform Shrink target indicator
    const shrinkEvt = events.find((e) => e.type === 'PLATFORM_SHRINK' && e.targetRadius);
    if (shrinkTargetRef.current) {
      if (shrinkEvt?.targetRadius) {
        shrinkTargetRef.current.visible = true;
        shrinkTargetRef.current.scale.set(shrinkEvt.targetRadius, shrinkEvt.targetRadius, 1);
        const mat = shrinkTargetRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.45 + 0.35 * Math.sin(t * 7);
      } else {
        shrinkTargetRef.current.visible = false;
      }
    }

    // Wind Blast particles
    const windEvt = events.find((e) => e.type === 'WIND_BLAST' && e.windBlast);
    if (windGroupRef.current && windStreaksRef.current) {
      if (windEvt?.windBlast && windEvt.phase === 'active') {
        windGroupRef.current.visible = true;
        const yaw = Math.atan2(windEvt.windBlast.dirX, windEvt.windBlast.dirZ);
        windGroupRef.current.rotation.y = yaw;

        for (let i = 0; i < WIND_STREAK_COUNT; i++) {
          const s = streakSeeds[i];
          const progress = ((t * s.speed + s.offset) % 24) - 12;
          dummy.position.set(s.lateral, s.height, progress);
          dummy.scale.set(0.08, 0.08, 1.9);
          dummy.updateMatrix();
          windStreaksRef.current.setMatrixAt(i, dummy.matrix);
        }
        windStreaksRef.current.instanceMatrix.needsUpdate = true;
      } else {
        windGroupRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      {/* Giant Ball */}
      <group ref={giantBallRef} visible={false}>
        <mesh castShadow>
          <sphereGeometry args={[1, 28, 22]} />
          <meshPhysicalMaterial
            color={PALETTE.coral}
            roughness={0.22}
            clearcoat={0.7}
            clearcoatRoughness={0.15}
          />
        </mesh>
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[1.005, 0.075, 10, 32]} />
          <meshStandardMaterial color={PALETTE.butterYellow} roughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.005, 0.075, 10, 32]} />
          <meshStandardMaterial color={PALETTE.warmCream} roughness={0.3} />
        </mesh>
      </group>

      {/* Slippery Floor Ice Overlay */}
      <mesh ref={slipperyRef} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <circleGeometry args={[1, 48]} />
        <meshPhysicalMaterial
          color="#9FF0EC"
          transparent
          opacity={0.46}
          roughness={0.06}
          metalness={0.1}
          clearcoat={1}
        />
      </mesh>

      {/* Bounce Zone Pad */}
      <group ref={bounceRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1, 36]} />
          <meshStandardMaterial
            color={PALETTE.lavender}
            emissive={PALETTE.lavender}
            emissiveIntensity={0.45}
            transparent
            opacity={0.75}
          />
        </mesh>
        <mesh ref={bounceRingRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.78, 1.0, 36]} />
          <meshBasicMaterial color={PALETTE.butterYellow} transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Platform Shrink Target Ring */}
      <mesh ref={shrinkTargetRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.96, 1.0, 56]} />
        <meshBasicMaterial color={PALETTE.coral} transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      {/* Wind Streaks */}
      <group ref={windGroupRef} visible={false}>
        <instancedMesh ref={windStreaksRef} args={[undefined, undefined, WIND_STREAK_COUNT]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color={PALETTE.softWhite} transparent opacity={0.62} />
        </instancedMesh>
      </group>
    </group>
  );
}
