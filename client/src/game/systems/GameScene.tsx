import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PALETTE } from '@wobble-wars/shared';
import { useGameStore } from '../../store/useGameStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { Arena } from '../arena/Arena';
import { EnvironmentBackdrop } from '../arena/EnvironmentBackdrop';
import { IsometricCamera } from '../camera/IsometricCamera';
import { WobbleMesh } from '../characters/WobbleMesh';
import { ImpactParticles } from '../effects/ImpactParticles';
import { ArenaEventsVisuals } from '../events/ArenaEventsVisuals';
import { PowerupPickups } from '../events/PowerupPickups';

function AdaptiveQualityMonitor() {
  const preset = useSettingsStore((s) => s.quality);
  const resolved = useSettingsStore((s) => s.resolvedQuality);
  const setResolved = useSettingsStore((s) => s.setResolvedQuality);
  const framesRef = useRef(0);
  const accRef = useRef(0);

  useEffect(() => {
    if (preset !== 'auto') {
      setResolved(preset);
    }
  }, [preset, setResolved]);

  useFrame((_, dt) => {
    if (preset !== 'auto') return;
    framesRef.current += 1;
    accRef.current += dt;
    if (accRef.current >= 2.5) {
      const fps = framesRef.current / accRef.current;
      framesRef.current = 0;
      accRef.current = 0;
      if (fps < 36 && resolved !== 'low') {
        setResolved('low');
      } else if (fps < 50 && resolved === 'high') {
        setResolved('medium');
      } else if (fps >= 55 && resolved === 'low') {
        setResolved('medium');
      }
    }
  });

  return null;
}

export function GameScene() {
  const room = useGameStore((s) => s.room);
  const localId = useGameStore((s) => s.playerId);
  const quality = useSettingsStore((s) => s.resolvedQuality);

  const dpr: [number, number] =
    quality === 'low' ? [1, 1.1] : quality === 'medium' ? [1, 1.5] : [1, 2];
  const shadowSize = quality === 'high' ? 1024 : 512;

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={dpr}
      camera={{ fov: 40, near: 0.5, far: 160, position: [0, 18, 19] }}
      gl={{
        antialias: quality !== 'low',
        powerPreference: 'high-performance',
      }}
      style={{ width: '100%', height: '100%', touchAction: 'none' }}
    >
      <color attach="background" args={['#BEEAE6']} />
      <fog attach="fog" args={['#BEEAE6', 32, 85]} />

      <AdaptiveQualityMonitor />
      <IsometricCamera />

      {/* Warm playful toy-box lighting */}
      <hemisphereLight args={[PALETTE.warmCream, PALETTE.oceanTeal, 0.95]} />
      <directionalLight
        position={[12, 22, 14]}
        intensity={1.35}
        color="#FFF9EE"
        castShadow={quality !== 'low'}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={2}
        shadow-camera-far={60}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-10, 10, -12]} intensity={0.4} color={PALETTE.lavender} />

      <EnvironmentBackdrop />
      <Arena />
      <ArenaEventsVisuals />
      <PowerupPickups />
      <ImpactParticles />

      {room?.players.map((p) => (
        <WobbleMesh
          key={p.id}
          playerId={p.id}
          name={p.name}
          colorIndex={p.colorIndex}
          isLocal={p.id === localId}
        />
      ))}
    </Canvas>
  );
}
