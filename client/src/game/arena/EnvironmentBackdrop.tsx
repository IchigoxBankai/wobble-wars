import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@wobble-wars/shared';
import { useSettingsStore } from '../../store/useSettingsStore';

interface FloatSeed {
  x: number;
  y: number;
  z: number;
  scale: number;
  speed: number;
  phase: number;
  colorIndex: number;
}

const CLOUD_COUNT = 22;
const BUOY_COUNT = 10;

export function EnvironmentBackdrop() {
  const quality = useSettingsStore((s) => s.resolvedQuality);
  const cloudsRef = useRef<THREE.InstancedMesh>(null);
  const buoysRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const cloudSeeds = useMemo<FloatSeed[]>(() => {
    const items: FloatSeed[] = [];
    for (let i = 0; i < CLOUD_COUNT; i++) {
      const angle = (i / CLOUD_COUNT) * Math.PI * 2 + (i % 3) * 0.2;
      const dist = 16 + (i % 4) * 5.5;
      items.push({
        x: Math.cos(angle) * dist,
        y: -4.5 - (i % 3) * 2.1,
        z: Math.sin(angle) * dist,
        scale: 1.4 + (i % 4) * 0.55,
        speed: 0.35 + (i % 5) * 0.08,
        phase: i * 0.9,
        colorIndex: 0,
      });
    }
    return items;
  }, []);

  const buoySeeds = useMemo<FloatSeed[]>(() => {
    const items: FloatSeed[] = [];
    for (let i = 0; i < BUOY_COUNT; i++) {
      const angle = (i / BUOY_COUNT) * Math.PI * 2 + 0.35;
      const dist = 15.8 + (i % 2) * 3.8;
      items.push({
        x: Math.cos(angle) * dist,
        y: -1.5 + (i % 3) * 1.1,
        z: Math.sin(angle) * dist,
        scale: 0.55 + (i % 3) * 0.18,
        speed: 0.7 + (i % 3) * 0.2,
        phase: i * 1.4,
        colorIndex: i % 4,
      });
    }
    return items;
  }, []);

  useEffect(() => {
    if (!buoysRef.current) return;
    const buoyColors = [
      new THREE.Color(PALETTE.butterYellow),
      new THREE.Color(PALETTE.lavender),
      new THREE.Color(PALETTE.coral),
      new THREE.Color(PALETTE.oceanTeal),
    ];
    for (let i = 0; i < BUOY_COUNT; i++) {
      buoysRef.current.setColorAt(i, buoyColors[buoySeeds[i].colorIndex]);
    }
    if (buoysRef.current.instanceColor) {
      buoysRef.current.instanceColor.needsUpdate = true;
    }
  }, [buoySeeds]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const activeClouds = quality === 'low' ? 10 : CLOUD_COUNT;

    if (cloudsRef.current) {
      for (let i = 0; i < activeClouds; i++) {
        const c = cloudSeeds[i];
        dummy.position.set(
          c.x + Math.sin(t * 0.15 + c.phase) * 0.9,
          c.y + Math.sin(t * c.speed + c.phase) * 0.45,
          c.z
        );
        dummy.scale.set(c.scale * 1.6, c.scale * 0.7, c.scale * 1.2);
        dummy.rotation.set(0, c.phase, 0);
        dummy.updateMatrix();
        cloudsRef.current.setMatrixAt(i, dummy.matrix);
      }
      cloudsRef.current.count = activeClouds;
      cloudsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (buoysRef.current) {
      const activeBuoys = quality === 'low' ? 4 : BUOY_COUNT;
      for (let i = 0; i < activeBuoys; i++) {
        const b = buoySeeds[i];
        dummy.position.set(b.x, b.y + Math.sin(t * b.speed + b.phase) * 0.55, b.z);
        dummy.scale.setScalar(b.scale);
        dummy.rotation.set(t * 0.25 + b.phase, t * 0.35 + b.phase, 0);
        dummy.updateMatrix();
        buoysRef.current.setMatrixAt(i, dummy.matrix);
      }
      buoysRef.current.count = activeBuoys;
      buoysRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Pastel sky/ocean plane far below */}
      <mesh position={[0, -10.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[95, 32]} />
        <meshBasicMaterial color="#9AE1DB" />
      </mesh>

      {/* Soft instanced clouds */}
      <instancedMesh ref={cloudsRef} args={[undefined, undefined, CLOUD_COUNT]}>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color={PALETTE.softWhite} roughness={0.9} />
      </instancedMesh>

      {/* Decorative pastel floating toys in the sky */}
      <instancedMesh ref={buoysRef} args={[undefined, undefined, BUOY_COUNT]}>
        <torusGeometry args={[0.75, 0.28, 10, 20]} />
        <meshStandardMaterial roughness={0.4} metalness={0.05} />
      </instancedMesh>
    </group>
  );
}
