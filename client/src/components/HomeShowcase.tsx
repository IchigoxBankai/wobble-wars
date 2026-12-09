import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GAME_CONFIG, PALETTE, WOBBLE_COLORS } from '@wobble-wars/shared';
import {
  WobbleFace,
  WobbleSilhouetteTop,
  getSharedGeometries,
} from '../game/characters/WobbleMesh';

interface PointerState {
  x: number;
  y: number;
  active: boolean;
}

const BUBBLE_SEEDS = [
  { x: -2.6, z: -0.9, yOffset: 0.4, speed: 0.45, size: 0.13 },
  { x: -1.9, z: 1.4, yOffset: 1.3, speed: 0.38, size: 0.095 },
  { x: 0.1, z: -1.8, yOffset: 0.9, speed: 0.52, size: 0.11 },
  { x: 1.8, z: 1.5, yOffset: 0.2, speed: 0.42, size: 0.14 },
  { x: 2.5, z: -0.7, yOffset: 1.6, speed: 0.36, size: 0.085 },
  { x: -0.5, z: 2.1, yOffset: 0.7, speed: 0.48, size: 0.105 },
];

const MOTE_SEEDS = [
  { x: -2.1, y: 1.2, z: 0.4, phase: 0.2 },
  { x: -1.1, y: 1.6, z: -1.2, phase: 1.4 },
  { x: 0.2, y: 1.8, z: 0.2, phase: 2.3 },
  { x: 1.3, y: 1.5, z: -1.1, phase: 3.1 },
  { x: 2.2, y: 1.1, z: 0.5, phase: 4.2 },
  { x: -0.3, y: 1.1, z: 1.7, phase: 5.0 },
  { x: 0.9, y: 1.3, z: 1.5, phase: 5.8 },
];

interface CastMemberConfig {
  id: 'jumper' | 'bouncer' | 'surprised' | 'leaner';
  colorIndex: number;
  baseX: number;
  baseZ: number;
  scale: number;
  baseYaw: number;
  phase: number;
}

const CAST: readonly CastMemberConfig[] = [
  // Puff (Coral): Left-back, doing playful jumps
  { id: 'jumper', colorIndex: 0, baseX: -1.48, baseZ: -0.62, scale: 0.84, baseYaw: 0.36, phase: 0.0 },
  // Bloop (Ocean Teal): Front-left-center, gently bouncing & playfully bumping Butter
  { id: 'bouncer', colorIndex: 1, baseX: -0.52, baseZ: 0.64, scale: 0.96, baseYaw: 0.24, phase: 1.3 },
  // Butter (Yellow): Front-right, reacting with a surprised wobble to Bloop's bump
  { id: 'surprised', colorIndex: 2, baseX: 0.72, baseZ: 0.56, scale: 0.92, baseYaw: -0.3, phase: 2.2 },
  // Mochi (Lavender): Right-back, leaning playfully toward the group
  { id: 'leaner', colorIndex: 3, baseX: 1.48, baseZ: -0.56, scale: 0.88, baseYaw: -0.44, phase: 3.1 },
];

function ToyFlower({
  position,
  petalColor,
  rotationY = 0,
}: {
  position: [number, number, number];
  petalColor: string;
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.085, 0.03, Math.sin(a) * 0.085]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color={petalColor} roughness={0.45} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.045, 0]}>
        <sphereGeometry args={[0.048, 8, 8]} />
        <meshStandardMaterial color={PALETTE.butterYellow} roughness={0.35} />
      </mesh>
    </group>
  );
}

function ToyStar({
  position,
  color,
  scale = 1,
}: {
  position: [number, number, number];
  color: string;
  scale?: number;
}) {
  return (
    <mesh position={position} rotation={[Math.PI / 2, 0, 0.4]} scale={scale}>
      <octahedronGeometry args={[0.1, 0]} />
      <meshStandardMaterial color={color} roughness={0.3} emissive={color} emissiveIntensity={0.12} />
    </mesh>
  );
}

function MiniatureIsland() {
  const islandR = 3.15;
  return (
    <group>
      {/* Muted mint-green playable surface */}
      <mesh position={[0, -0.22, 0]} receiveShadow>
        <cylinderGeometry args={[islandR, islandR * 0.96, 0.44, 56]} />
        <meshStandardMaterial color="#9CE4CD" roughness={0.62} metalness={0.02} />
      </mesh>

      {/* Soft concentric playground markings */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.15, 1.32, 48]} />
        <meshStandardMaterial color="#BCEFE0" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.45, 32]} />
        <meshStandardMaterial color="#BCEFE0" roughness={0.65} />
      </mesh>

      {/* Rounded warm-cream & coral rim */}
      <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
        <torusGeometry args={[islandR - 0.04, 0.14, 14, 56]} />
        <meshStandardMaterial color={PALETTE.warmCream} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.14, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[islandR - 0.06, 0.09, 12, 56]} />
        <meshStandardMaterial color={PALETTE.coral} roughness={0.42} />
      </mesh>

      {/* Raised toy island body thickness */}
      <mesh position={[0, -0.62, 0]}>
        <cylinderGeometry args={[islandR * 0.94, islandR * 0.72, 0.56, 48]} />
        <meshStandardMaterial color={PALETTE.oceanTeal} roughness={0.55} />
      </mesh>
      <mesh position={[0, -0.96, 0]}>
        <cylinderGeometry args={[islandR * 0.72, islandR * 0.36, 0.24, 36]} />
        <meshStandardMaterial color={PALETTE.deepNavy} roughness={0.68} />
      </mesh>

      {/* Subtle decorative flowers & stars around edge */}
      <ToyFlower position={[-2.35, 0.01, 0.62]} petalColor={PALETTE.coral} rotationY={0.3} />
      <ToyFlower position={[2.25, 0.01, 0.85]} petalColor={PALETTE.softWhite} rotationY={1.1} />
      <ToyFlower position={[1.95, 0.01, -1.65]} petalColor={PALETTE.lavender} rotationY={0.7} />
      <ToyStar position={[-1.95, 0.04, -1.65]} color={PALETTE.butterYellow} scale={1.1} />
      <ToyStar position={[0.15, 0.04, 2.55]} color={PALETTE.coral} scale={0.9} />
    </group>
  );
}

function AtmosphericParticles() {
  const bubblesRef = useRef<Array<THREE.Mesh | null>>([]);
  const motesRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    for (let i = 0; i < BUBBLE_SEEDS.length; i++) {
      const mesh = bubblesRef.current[i];
      if (!mesh) continue;
      const b = BUBBLE_SEEDS[i];
      const y = ((t * b.speed + b.yOffset) % 2.4) - 0.15;
      const sway = Math.sin(t * 1.4 + i) * 0.12;
      mesh.position.set(b.x + sway, y, b.z + Math.cos(t * 1.1 + i) * 0.08);
      const fadeScale = y > 1.85 ? Math.max(0.05, 1 - (y - 1.85) / 0.4) : 1;
      mesh.scale.setScalar(b.size * fadeScale);
    }

    if (motesRef.current) {
      for (let i = 0; i < MOTE_SEEDS.length; i++) {
        const m = MOTE_SEEDS[i];
        dummy.position.set(
          m.x + Math.sin(t * 0.8 + m.phase) * 0.15,
          m.y + Math.sin(t * 1.5 + m.phase) * 0.18,
          m.z + Math.cos(t * 0.9 + m.phase) * 0.15
        );
        const s = 0.036 + Math.sin(t * 3 + m.phase) * 0.012;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        motesRef.current.setMatrixAt(i, dummy.matrix);
      }
      motesRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {BUBBLE_SEEDS.map((_, i) => (
        <mesh
          key={`bubble_${i}`}
          ref={(el) => {
            bubblesRef.current[i] = el;
          }}
        >
          <sphereGeometry args={[1, 12, 10]} />
          <meshPhysicalMaterial
            color="#FFFDF9"
            transparent
            opacity={0.42}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>
      ))}

      <instancedMesh ref={motesRef} args={[undefined, undefined, MOTE_SEEDS.length]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color={PALETTE.butterYellow} transparent opacity={0.75} />
      </instancedMesh>
    </group>
  );
}

function PlaygroundWobble({
  cfg,
  pointerRef,
}: {
  cfg: CastMemberConfig;
  pointerRef: React.MutableRefObject<PointerState>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const geos = useMemo(() => getSharedGeometries(), []);
  const colorDef = WOBBLE_COLORS[cfg.colorIndex];

  useFrame((state) => {
    const root = rootRef.current;
    const body = bodyRef.current;
    const eyes = eyesRef.current;
    const shadow = shadowRef.current;
    if (!root || !body) return;

    const t = state.clock.elapsedTime;
    const lt = t + cfg.phase;
    const baseFootY = GAME_CONFIG.WOBBLE_RADIUS * cfg.scale * 0.74;

    // Synchronized 5.2s bump cycle between bouncer (Bloop) and surprised (Butter)
    const bumpCycle = t % 5.2;
    let offsetX = 0;
    let hopY = 0;
    let squash = Math.sin(lt * 3.2) * 0.042;
    let leanZ = 0;
    let leanX = 0;

    if (cfg.id === 'jumper') {
      const j = lt % 3.1;
      if (j < 0.75) {
        const p = j / 0.75;
        hopY = Math.sin(p * Math.PI) * 0.62;
        squash = p < 0.2 || p > 0.82 ? -0.14 : 0.12;
      }
      leanZ = -0.07 + Math.sin(lt * 2.1) * 0.05;
    } else if (cfg.id === 'bouncer') {
      hopY = Math.abs(Math.sin(lt * 2.6)) * 0.14;
      if (bumpCycle < 0.35) {
        offsetX = -Math.sin((bumpCycle / 0.35) * Math.PI) * 0.08;
      } else if (bumpCycle < 0.62) {
        const p = (bumpCycle - 0.35) / 0.27;
        offsetX = Math.sin(p * (Math.PI / 2)) * 0.24;
      } else if (bumpCycle < 1.25) {
        const p = (bumpCycle - 0.62) / 0.63;
        offsetX = (1 - p) * 0.24 * Math.cos(p * Math.PI * 1.5);
        squash += Math.sin(p * Math.PI) * 0.16;
      }
      leanZ = -offsetX * 0.7;
    } else if (cfg.id === 'surprised') {
      hopY = Math.abs(Math.sin(lt * 1.9)) * 0.06;
      if (bumpCycle >= 0.62 && bumpCycle < 1.25) {
        const p = (bumpCycle - 0.62) / 0.63;
        offsetX = Math.sin(p * Math.PI) * 0.19;
        const reactHop = Math.sin(p * Math.PI) * 0.34;
        hopY += reactHop;
        squash += Math.sin(p * Math.PI * 2) * 0.14;
        leanX = reactHop * 0.3;
      }
      leanZ = -offsetX * 0.9;
    } else {
      hopY = Math.abs(Math.sin(lt * 2.1)) * 0.11;
      leanZ = 0.14 + Math.sin(lt * 1.8) * 0.06;
    }

    root.position.set(cfg.baseX + offsetX, baseFootY + hopY, cfg.baseZ);

    const sy = 1 + squash;
    const sxz = 1 / Math.sqrt(Math.max(0.65, sy));
    body.scale.set(cfg.scale * sxz, cfg.scale * sy, cfg.scale * sxz);

    const px = pointerRef.current.active ? pointerRef.current.x : 0;
    const py = pointerRef.current.active ? pointerRef.current.y : 0;
    const targetYaw = cfg.baseYaw + Math.sin(lt * 1.1) * 0.16 + px * 0.34;
    body.rotation.y += (targetYaw - body.rotation.y) * 0.12;
    body.rotation.z = leanZ;
    body.rotation.x = leanX - py * 0.12;

    if (eyes) {
      const blink = (lt * 0.62) % 4.1;
      eyes.scale.y = blink > 3.95 ? 0.14 : 1;
    }

    if (shadow) {
      shadow.position.set(cfg.baseX + offsetX, 0.016, cfg.baseZ);
      const ss = cfg.scale * Math.max(0.55, 1 - hopY * 0.45);
      shadow.scale.set(ss, ss, 1);
    }
  });

  return (
    <group>
      <group ref={rootRef}>
        <group ref={bodyRef}>
          <mesh geometry={geos.wobbleGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={colorDef.primary}
              roughness={0.22}
              metalness={0.02}
              clearcoat={0.75}
              clearcoatRoughness={0.18}
              emissive={colorDef.rim}
              emissiveIntensity={0.06}
            />
          </mesh>
          <WobbleFace
            colorIndex={cfg.colorIndex}
            highlightColor={colorDef.highlight}
            eyesRef={eyesRef}
          />
          <WobbleSilhouetteTop
            silhouette={colorDef.silhouette}
            primary={colorDef.primary}
            accent={colorDef.highlight}
            rim={colorDef.rim}
          />
        </group>
      </group>

      <mesh ref={shadowRef} geometry={geos.shadowGeo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color="#253449" transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </group>
  );
}

function PlaygroundScene({ pointerRef }: { pointerRef: React.MutableRefObject<PointerState> }) {
  const { camera, size } = useThree();
  const islandGroupRef = useRef<THREE.Group>(null);
  const bumpPopRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const aspect = size.width / Math.max(1, size.height);
    const zoomScale = aspect < 1.35 ? 1.16 : aspect > 2.4 ? 0.96 : 1.02;

    const px = pointerRef.current.active ? pointerRef.current.x : 0;
    const py = pointerRef.current.active ? pointerRef.current.y : 0;
    const targetCamX = px * 0.36 + Math.sin(t * 0.45) * 0.14;
    const targetCamY = (3.35 + py * 0.18) * zoomScale;
    const targetCamZ = 8.15 * zoomScale;

    camera.position.x += (targetCamX - camera.position.x) * 0.08;
    camera.position.y += (targetCamY - camera.position.y) * 0.08;
    camera.position.z += (targetCamZ - camera.position.z) * 0.08;
    camera.lookAt(0, -0.05, 0);

    const islandFloat = Math.sin(t * 1.15) * 0.045;
    if (islandGroupRef.current) {
      islandGroupRef.current.position.y = islandFloat;
    }

    const bumpCycle = t % 5.2;
    if (bumpPopRef.current) {
      if (bumpCycle >= 0.62 && bumpCycle < 0.98) {
        const rp = (bumpCycle - 0.62) / 0.36;
        bumpPopRef.current.visible = true;
        bumpPopRef.current.position.set(0.12, 0.58 + islandFloat, 0.62);
        bumpPopRef.current.scale.setScalar(0.2 + rp * 0.75);
        (bumpPopRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.85;
      } else {
        bumpPopRef.current.visible = false;
      }
    }
  });

  return (
    <>
      <ambientLight intensity={0.95} color={PALETTE.warmCream} />
      <hemisphereLight args={['#FFFDF9', PALETTE.oceanTeal, 0.75]} />
      <directionalLight
        position={[4.5, 8.5, 5.5]}
        intensity={1.25}
        color="#FFF9EE"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-4.5}
      />
      <directionalLight position={[-4, 3, -4]} intensity={0.42} color={PALETTE.lavender} />

      <group ref={islandGroupRef}>
        <MiniatureIsland />
        <AtmosphericParticles />

        <mesh ref={bumpPopRef} visible={false}>
          <ringGeometry args={[0.35, 0.55, 24]} />
          <meshBasicMaterial color={PALETTE.butterYellow} transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>

        {CAST.map((cfg) => (
          <PlaygroundWobble key={cfg.id} cfg={cfg} pointerRef={pointerRef} />
        ))}
      </group>

      {/* Soft ambient shadow beneath floating island */}
      <mesh position={[0, -1.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.55, 36]} />
        <meshBasicMaterial color="#253449" transparent opacity={0.11} depthWrite={false} />
      </mesh>
    </>
  );
}

export function HomeShowcase() {
  const pointerRef = useRef<PointerState>({ x: 0, y: 0, active: false });

  const updatePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    pointerRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
      active: true,
    };
  };

  return (
    <div
      className="home-showcase-box"
      onPointerMove={updatePointer}
      onPointerDown={updatePointer}
      onPointerLeave={() => {
        pointerRef.current.active = false;
      }}
    >
      <Canvas shadows camera={{ fov: 32, position: [0, 3.35, 8.15] }} dpr={[1, 1.5]}>
        <PlaygroundScene pointerRef={pointerRef} />
      </Canvas>
    </div>
  );
}
