import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../store/useGameStore';
import { gameRuntime } from '../physics/gameRuntime';

export function IsometricCamera() {
  const { camera, size } = useThree();
  const targetLook = useRef(new THREE.Vector3(0, -0.4, 0));
  const localId = useGameStore((s) => s.playerId);
  const spectatingId = useGameStore((s) => s.spectatingId);

  useFrame((_, dt) => {
    gameRuntime.stepFrame(dt);

    const clampedDt = Math.min(0.05, dt);
    const players = gameRuntime.getInterpolatedPlayers();

    // Focus gently on local player if alive, otherwise spectated alive player, else center
    let focusPlayer = players.find((p) => p.id === localId && p.alive);
    if (!focusPlayer && spectatingId) {
      focusPlayer = players.find((p) => p.id === spectatingId && p.alive);
    }
    if (!focusPlayer) {
      focusPlayer = players.find((p) => p.alive);
    }

    const desiredLookX = focusPlayer ? focusPlayer.x * 0.24 : 0;
    const desiredLookZ = focusPlayer ? focusPlayer.z * 0.24 : 0;

    targetLook.current.x += (desiredLookX - targetLook.current.x) * Math.min(1, clampedDt * 5);
    targetLook.current.z += (desiredLookZ - targetLook.current.z) * Math.min(1, clampedDt * 5);

    // Responsive zoom so the whole arena stays visible on both mobile landscape and desktop
    const aspect = size.width / Math.max(1, size.height);
    const distScale = aspect < 1.3 ? 1.24 : aspect > 1.9 ? 0.96 : 1.05;

    const shake = gameRuntime.getCameraShake();
    const shakeX = shake > 0.01 ? (Math.random() - 0.5) * shake * 0.55 : 0;
    const shakeY = shake > 0.01 ? (Math.random() - 0.5) * shake * 0.45 : 0;

    camera.position.set(
      targetLook.current.x * 0.65 + shakeX,
      17.5 * distScale + shakeY,
      18.8 * distScale + targetLook.current.z * 0.45
    );
    camera.lookAt(targetLook.current.x, -0.5, targetLook.current.z);
  });

  return null;
}
