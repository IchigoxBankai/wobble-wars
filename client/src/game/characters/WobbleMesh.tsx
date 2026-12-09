import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  GAME_CONFIG,
  PALETTE,
  WOBBLE_COLORS,
  type WobbleSilhouette,
} from '@wobble-wars/shared';
import { useSettingsStore } from '../../store/useSettingsStore';
import { gameRuntime } from '../physics/gameRuntime';

let sharedWobbleGeo: THREE.LatheGeometry | null = null;
let sharedShadowGeo: THREE.CircleGeometry | null = null;
let sharedRingGeo: THREE.RingGeometry | null = null;
let sharedEyeGeo: THREE.SphereGeometry | null = null;
let sharedGlintGeo: THREE.SphereGeometry | null = null;
let sharedCheekGeo: THREE.SphereGeometry | null = null;

export function getSharedGeometries() {
  if (!sharedWobbleGeo) {
    // Plump toy jelly-blob profile (height ~1.44, radius ~0.72)
    const points: THREE.Vector2[] = [];
    const r = GAME_CONFIG.WOBBLE_RADIUS;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 (bottom) to 1 (top)
      const angle = t * Math.PI;
      // Slightly wider lower belly, plump dome top
      const bellyBoost = 1 + 0.14 * Math.sin(t * Math.PI) * (1 - t * 0.45);
      const x = Math.sin(angle) * r * bellyBoost;
      // Flatten bottom slightly so it sits cutely on the arena
      const rawY = -Math.cos(angle) * r * 0.94;
      const y = t < 0.15 ? rawY * 0.78 : rawY;
      points.push(new THREE.Vector2(Math.max(0.001, x), y));
    }
    sharedWobbleGeo = new THREE.LatheGeometry(points, 28);
    sharedWobbleGeo.rotateY(Math.PI);
    sharedWobbleGeo.computeVertexNormals();
  }
  if (!sharedShadowGeo) {
    sharedShadowGeo = new THREE.CircleGeometry(GAME_CONFIG.WOBBLE_RADIUS * 0.95, 24);
  }
  if (!sharedRingGeo) {
    sharedRingGeo = new THREE.RingGeometry(
      GAME_CONFIG.WOBBLE_RADIUS * 0.95,
      GAME_CONFIG.WOBBLE_RADIUS * 1.24,
      32
    );
  }
  if (!sharedEyeGeo) {
    sharedEyeGeo = new THREE.SphereGeometry(0.068, 12, 10);
  }
  if (!sharedGlintGeo) {
    sharedGlintGeo = new THREE.SphereGeometry(0.022, 8, 8);
  }
  if (!sharedCheekGeo) {
    sharedCheekGeo = new THREE.SphereGeometry(0.072, 10, 8);
  }

  return {
    wobbleGeo: sharedWobbleGeo,
    shadowGeo: sharedShadowGeo,
    ringGeo: sharedRingGeo,
    eyeGeo: sharedEyeGeo,
    glintGeo: sharedGlintGeo,
    cheekGeo: sharedCheekGeo,
  };
}

function createNameTagTexture(name: string, colorHex: string, isLocal: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Pill background
    ctx.fillStyle = isLocal ? 'rgba(37, 52, 73, 0.92)' : 'rgba(255, 253, 249, 0.88)';
    ctx.beginPath();
    ctx.roundRect(16, 10, 224, 44, 22);
    ctx.fill();

    // Accent border
    ctx.lineWidth = 4;
    ctx.strokeStyle = colorHex;
    ctx.stroke();

    // Text
    ctx.font = '700 24px Nunito, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isLocal ? '#FFF3DF' : '#253449';
    const label = isLocal ? `★ ${name}` : name;
    ctx.fillText(label.slice(0, 16), 128, 33);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function WobbleFace({
  colorIndex,
  highlightColor,
  eyesRef,
}: {
  colorIndex: number;
  highlightColor: string;
  eyesRef?: React.RefObject<THREE.Group | null>;
}) {
  const geos = useMemo(() => getSharedGeometries(), []);
  const styleIdx = colorIndex % WOBBLE_COLORS.length;
  const isBlackBody = WOBBLE_COLORS[styleIdx]?.id === 'black';
  const eyeColor = isBlackBody ? '#FFFDF9' : '#253449';

  const renderEyePair = () => {
    switch (styleIdx) {
      case 1:
        // Cheerful happy ^ ^ arcs
        return (
          <>
            <mesh position={[-0.175, 0.01, 0.01]} rotation={[0, -0.15, 0]}>
              <torusGeometry args={[0.068, 0.022, 8, 14, Math.PI]} />
              <meshBasicMaterial color={eyeColor} />
            </mesh>
            <mesh position={[0.175, 0.01, 0.01]} rotation={[0, 0.15, 0]}>
              <torusGeometry args={[0.068, 0.022, 8, 14, Math.PI]} />
              <meshBasicMaterial color={eyeColor} />
            </mesh>
          </>
        );
      case 2:
        // Chill sleepy relaxed — — eyes
        return (
          <>
            <mesh position={[-0.175, 0.02, 0.01]} rotation={[0, -0.15, 0]}>
              <boxGeometry args={[0.13, 0.036, 0.04]} />
              <meshBasicMaterial color={eyeColor} />
            </mesh>
            <mesh position={[0.175, 0.02, 0.01]} rotation={[0, 0.15, 0]}>
              <boxGeometry args={[0.13, 0.036, 0.04]} />
              <meshBasicMaterial color={eyeColor} />
            </mesh>
          </>
        );
      case 3:
        // Cheeky wink o  ^
        return (
          <>
            <group position={[-0.175, 0.02, 0]} rotation={[0, -0.15, 0]}>
              <mesh geometry={geos.eyeGeo} scale={[0.92, 1.15, 0.6]}>
                <meshBasicMaterial color={eyeColor} />
              </mesh>
              {!isBlackBody && (
                <mesh geometry={geos.glintGeo} position={[0.02, 0.032, 0.038]}>
                  <meshBasicMaterial color="#FFFDF9" />
                </mesh>
              )}
            </group>
            <mesh position={[0.175, 0.01, 0.01]} rotation={[0, 0.15, 0]}>
              <torusGeometry args={[0.068, 0.022, 8, 14, Math.PI]} />
              <meshBasicMaterial color={eyeColor} />
            </mesh>
          </>
        );
      case 4:
        // Wide excited sparkly O O eyes
        return (
          <>
            {[-0.175, 0.175].map((x, idx) => (
              <group key={idx} position={[x, 0.025, 0]} rotation={[0, x < 0 ? -0.15 : 0.15, 0]}>
                <mesh geometry={geos.eyeGeo} scale={[1.1, 1.32, 0.62]}>
                  <meshBasicMaterial color={eyeColor} />
                </mesh>
                {!isBlackBody && (
                  <>
                    <mesh geometry={geos.glintGeo} position={[0.024, 0.038, 0.04]}>
                      <meshBasicMaterial color="#FFFDF9" />
                    </mesh>
                    <mesh geometry={geos.glintGeo} position={[-0.02, -0.022, 0.038]} scale={0.65}>
                      <meshBasicMaterial color="#FFFDF9" />
                    </mesh>
                  </>
                )}
              </group>
            ))}
          </>
        );
      case 5:
        // Mischievous determined brows + eyes
        return (
          <>
            {[-0.175, 0.175].map((x, idx) => (
              <group key={idx} position={[x, 0.02, 0]} rotation={[0, x < 0 ? -0.15 : 0.15, 0]}>
                <mesh geometry={geos.eyeGeo} scale={[0.9, 1.05, 0.6]}>
                  <meshBasicMaterial color={eyeColor} />
                </mesh>
                {!isBlackBody && (
                  <mesh geometry={geos.glintGeo} position={[0.02, 0.028, 0.036]}>
                    <meshBasicMaterial color="#FFFDF9" />
                  </mesh>
                )}
                <mesh position={[0, 0.105, 0.01]} rotation={[0, 0, x < 0 ? -0.28 : 0.28]}>
                  <boxGeometry args={[0.13, 0.03, 0.03]} />
                  <meshBasicMaterial color={eyeColor} />
                </mesh>
              </group>
            ))}
          </>
        );
      case 6:
        // Innocent puppy-dog tilted oval eyes
        return (
          <>
            {[-0.18, 0.18].map((x, idx) => (
              <group
                key={idx}
                position={[x, 0.02, 0]}
                rotation={[0, x < 0 ? -0.15 : 0.15, x < 0 ? 0.22 : -0.22]}
              >
                <mesh geometry={geos.eyeGeo} scale={[0.88, 1.25, 0.58]}>
                  <meshBasicMaterial color={eyeColor} />
                </mesh>
                {!isBlackBody && (
                  <mesh geometry={geos.glintGeo} position={[0.018, 0.034, 0.038]}>
                    <meshBasicMaterial color="#FFFDF9" />
                  </mesh>
                )}
              </group>
            ))}
          </>
        );
      case 7:
        // Energetic > < eyes
        return (
          <>
            <group position={[-0.175, 0.02, 0.01]} rotation={[0, -0.15, 0]}>
              <mesh position={[0, 0.026, 0]} rotation={[0, 0, -0.35]}>
                <boxGeometry args={[0.115, 0.03, 0.035]} />
                <meshBasicMaterial color={eyeColor} />
              </mesh>
              <mesh position={[0, -0.026, 0]} rotation={[0, 0, 0.35]}>
                <boxGeometry args={[0.115, 0.03, 0.035]} />
                <meshBasicMaterial color={eyeColor} />
              </mesh>
            </group>
            <group position={[0.175, 0.02, 0.01]} rotation={[0, 0.15, 0]}>
              <mesh position={[0, 0.026, 0]} rotation={[0, 0, 0.35]}>
                <boxGeometry args={[0.115, 0.03, 0.035]} />
                <meshBasicMaterial color={eyeColor} />
              </mesh>
              <mesh position={[0, -0.026, 0]} rotation={[0, 0, -0.35]}>
                <boxGeometry args={[0.115, 0.03, 0.035]} />
                <meshBasicMaterial color={eyeColor} />
              </mesh>
            </group>
          </>
        );
      case 8:
        // Marshmallow White: Quirky curious O o eyes
        return (
          <>
            <group position={[-0.18, 0.03, 0]} rotation={[0, -0.15, 0]}>
              <mesh geometry={geos.eyeGeo} scale={[1.15, 1.25, 0.62]}>
                <meshBasicMaterial color={eyeColor} />
              </mesh>
              <mesh geometry={geos.glintGeo} position={[0.024, 0.036, 0.04]}>
                <meshBasicMaterial color="#FFFDF9" />
              </mesh>
            </group>
            <group position={[0.18, 0.015, 0]} rotation={[0, 0.15, 0]}>
              <mesh geometry={geos.eyeGeo} scale={[0.76, 0.88, 0.58]}>
                <meshBasicMaterial color={eyeColor} />
              </mesh>
              <mesh geometry={geos.glintGeo} position={[0.016, 0.024, 0.036]} scale={0.75}>
                <meshBasicMaterial color="#FFFDF9" />
              </mesh>
            </group>
          </>
        );
      case 9:
        // Onyx: Cool sleek shadow-cat glowing white eyes
        return (
          <>
            {[-0.18, 0.18].map((x, idx) => (
              <group
                key={idx}
                position={[x, 0.025, 0.01]}
                rotation={[0, x < 0 ? -0.16 : 0.16, x < 0 ? -0.18 : 0.18]}
              >
                <mesh geometry={geos.eyeGeo} scale={[1.22, 0.92, 0.55]}>
                  <meshBasicMaterial color="#FFFFFF" />
                </mesh>
              </group>
            ))}
          </>
        );
      case 0:
      default:
        // Classic cute round button pupils
        return (
          <>
            {[-0.175, 0.175].map((x, idx) => (
              <group key={idx} position={[x, 0.02, 0]} rotation={[0, x < 0 ? -0.15 : 0.15, 0]}>
                <mesh geometry={geos.eyeGeo} scale={[0.92, 1.12, 0.6]}>
                  <meshBasicMaterial color={eyeColor} />
                </mesh>
                {!isBlackBody && (
                  <mesh geometry={geos.glintGeo} position={[0.02, 0.03, 0.038]}>
                    <meshBasicMaterial color="#FFFDF9" />
                  </mesh>
                )}
              </group>
            ))}
          </>
        );
    }
  };

  const isWhiteBody = WOBBLE_COLORS[styleIdx]?.id === 'white';
  const cheekColor = isWhiteBody ? '#FFB5C8' : highlightColor;

  return (
    <group position={[0, 0.13, 0.778]}>
      <group ref={eyesRef}>{renderEyePair()}</group>

      {/* Subtle soft rosy cheeks (kept clean without cheeks on dark Onyx) */}
      {!isBlackBody && (
        <>
          <mesh geometry={geos.cheekGeo} position={[-0.29, -0.075, -0.055]} scale={[1.05, 0.62, 0.4]}>
            <meshBasicMaterial color={cheekColor} transparent opacity={0.62} />
          </mesh>
          <mesh geometry={geos.cheekGeo} position={[0.29, -0.075, -0.055]} scale={[1.05, 0.62, 0.4]}>
            <meshBasicMaterial color={cheekColor} transparent opacity={0.62} />
          </mesh>
        </>
      )}
    </group>
  );
}

export function WobbleSilhouetteTop({
  silhouette,
  primary,
  accent,
  rim,
}: {
  silhouette: WobbleSilhouette;
  primary: string;
  accent: string;
  rim: string;
}) {
  switch (silhouette) {
    case 'nubs':
      return (
        <group position={[0, 0.66, -0.02]}>
          <mesh position={[-0.2, 0.04, 0]} rotation={[0, 0, 0.25]} scale={[0.9, 1.3, 0.9]}>
            <sphereGeometry args={[0.11, 12, 10]} />
            <meshStandardMaterial color={primary} roughness={0.28} />
          </mesh>
          <mesh position={[0.2, 0.04, 0]} rotation={[0, 0, -0.25]} scale={[0.9, 1.3, 0.9]}>
            <sphereGeometry args={[0.11, 12, 10]} />
            <meshStandardMaterial color={primary} roughness={0.28} />
          </mesh>
        </group>
      );
    case 'fin':
      return (
        <mesh position={[0, 0.71, -0.04]} rotation={[-0.22, 0, 0]} scale={[0.35, 1.15, 0.95]}>
          <coneGeometry args={[0.24, 0.34, 14]} />
          <meshStandardMaterial color={rim} roughness={0.28} />
        </mesh>
      );
    case 'crown':
      return (
        <group position={[0, 0.71, 0]}>
          <mesh>
            <cylinderGeometry args={[0.22, 0.18, 0.14, 6]} />
            <meshStandardMaterial color={PALETTE.butterYellow} roughness={0.25} emissive={rim} emissiveIntensity={0.15} />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshStandardMaterial color={PALETTE.coral} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'bunny':
      return (
        <group position={[0, 0.69, -0.04]}>
          <mesh position={[-0.17, 0.14, 0]} rotation={[0.12, 0, 0.2]} scale={[0.75, 1.85, 0.65]}>
            <sphereGeometry args={[0.12, 12, 10]} />
            <meshStandardMaterial color={primary} roughness={0.28} />
          </mesh>
          <mesh position={[0.17, 0.14, 0]} rotation={[0.12, 0, -0.2]} scale={[0.75, 1.85, 0.65]}>
            <sphereGeometry args={[0.12, 12, 10]} />
            <meshStandardMaterial color={primary} roughness={0.28} />
          </mesh>
        </group>
      );
    case 'sprout':
      return (
        <group position={[0, 0.68, 0]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.028, 0.036, 0.18, 8]} />
            <meshStandardMaterial color="#48B865" roughness={0.4} />
          </mesh>
          <mesh position={[0.1, 0.18, 0]} rotation={[0, 0, -0.45]} scale={[1.35, 0.55, 0.85]}>
            <sphereGeometry args={[0.1, 10, 8]} />
            <meshStandardMaterial color="#7BE495" roughness={0.32} />
          </mesh>
          <mesh position={[-0.08, 0.16, 0]} rotation={[0, 0, 0.5]} scale={[1.1, 0.5, 0.8]}>
            <sphereGeometry args={[0.085, 10, 8]} />
            <meshStandardMaterial color="#5AD17A" roughness={0.32} />
          </mesh>
        </group>
      );
    case 'cat':
      return (
        <group position={[0, 0.67, -0.02]}>
          <mesh position={[-0.26, 0.06, 0]} rotation={[0, 0, 0.34]}>
            <coneGeometry args={[0.14, 0.24, 12]} />
            <meshStandardMaterial color={primary} roughness={0.28} />
          </mesh>
          <mesh position={[0.26, 0.06, 0]} rotation={[0, 0, -0.34]}>
            <coneGeometry args={[0.14, 0.24, 12]} />
            <meshStandardMaterial color={primary} roughness={0.28} />
          </mesh>
        </group>
      );
    case 'cloud':
      return (
        <group position={[0, 0.72, 0]}>
          <mesh position={[0, 0.04, 0]}>
            <sphereGeometry args={[0.16, 12, 10]} />
            <meshStandardMaterial color={PALETTE.softWhite} roughness={0.5} />
          </mesh>
          <mesh position={[-0.14, -0.01, 0.02]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color={PALETTE.softWhite} roughness={0.5} />
          </mesh>
          <mesh position={[0.14, -0.01, 0.02]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color={PALETTE.softWhite} roughness={0.5} />
          </mesh>
        </group>
      );
    case 'bow':
      return (
        <group position={[0, 0.7, 0.04]}>
          <mesh position={[-0.12, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.9, 1.1, 0.65]}>
            <coneGeometry args={[0.1, 0.18, 10]} />
            <meshStandardMaterial color={rim} roughness={0.3} />
          </mesh>
          <mesh position={[0.12, 0.02, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[0.9, 1.1, 0.65]}>
            <coneGeometry args={[0.1, 0.18, 10]} />
            <meshStandardMaterial color={rim} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.02, 0.02]}>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color={accent} roughness={0.25} />
          </mesh>
        </group>
      );
    case 'tuft':
      return (
        <group position={[0, 0.71, 0.02]}>
          <mesh position={[0, 0.03, 0]} scale={[1.15, 0.9, 1.05]}>
            <sphereGeometry args={[0.15, 12, 10]} />
            <meshStandardMaterial color={primary} roughness={0.4} />
          </mesh>
          <mesh position={[0.12, 0, -0.04]} scale={[0.85, 0.85, 0.85]}>
            <sphereGeometry args={[0.12, 10, 8]} />
            <meshStandardMaterial color={primary} roughness={0.4} />
          </mesh>
        </group>
      );
    case 'horns':
      // Onyx: Sleek rounded shadow-cat ears with glowing teal inner-ear accents
      return (
        <group position={[0, 0.56, -0.02]}>
          {[-0.35, 0.35].map((x, idx) => (
            <group key={idx} position={[x, 0.06, 0]} rotation={[0.08, 0, x < 0 ? 0.46 : -0.46]}>
              <mesh scale={[0.92, 1.35, 0.7]}>
                <sphereGeometry args={[0.145, 14, 12]} />
                <meshPhysicalMaterial color={primary} roughness={0.28} clearcoat={0.5} />
              </mesh>
              <mesh position={[0, -0.01, 0.048]} scale={[0.52, 0.85, 0.4]}>
                <sphereGeometry args={[0.12, 10, 8]} />
                <meshBasicMaterial color={accent} />
              </mesh>
            </group>
          ))}
        </group>
      );
  }
}

interface WobbleMeshProps {
  playerId: string;
  name: string;
  colorIndex: number;
  isLocal: boolean;
}

export function WobbleMesh({ playerId, name, colorIndex, isLocal }: WobbleMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyScaleRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const chargeRingRef = useRef<THREE.Mesh>(null);
  const nameSpriteRef = useRef<THREE.Sprite>(null);
  const shieldBubbleRef = useRef<THREE.Mesh>(null);
  const bombRingRef = useRef<THREE.Mesh>(null);
  const speedAuraRef = useRef<THREE.Mesh>(null);
  const currentScaleRef = useRef(1);

  const quality = useSettingsStore((s) => s.resolvedQuality);
  const colorDef = WOBBLE_COLORS[colorIndex % WOBBLE_COLORS.length];
  const geos = useMemo(() => getSharedGeometries(), []);

  const nameTexture = useMemo(
    () => createNameTagTexture(name, colorDef.primary, isLocal),
    [name, colorDef.primary, isLocal]
  );

  useEffect(() => {
    return () => {
      nameTexture.dispose();
    };
  }, [nameTexture]);

  const phaseOffset = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < playerId.length; i++) {
      hash = (hash * 31 + playerId.charCodeAt(i)) % 1000;
    }
    return hash * 0.01;
  }, [playerId]);

  const prevVyRef = useRef(0);
  const landSquashRef = useRef(0);

  useFrame((state, dt) => {
    const players = gameRuntime.getInterpolatedPlayers();
    const p = players.find((item) => item.id === playerId);
    if (!p || !rootRef.current || !bodyScaleRef.current) return;

    const t = state.clock.elapsedTime + phaseOffset;
    const clampedDt = Math.min(0.05, dt);

    // Position root
    rootRef.current.position.set(p.x, p.y, p.z);

    // Detect landing impulse visually
    if (prevVyRef.current < -3.0 && p.vy > -1.0 && p.y < 1.2) {
      landSquashRef.current = Math.min(0.42, Math.abs(prevVyRef.current) * 0.045);
    }
    prevVyRef.current = p.vy;
    landSquashRef.current = Math.max(0, landSquashRef.current - clampedDt * 2.4);

    const speed = Math.hypot(p.vx, p.vz);
    const speedRatio = Math.min(1, speed / GAME_CONFIG.WOBBLE_MAX_SPEED);

    // Smooth size transition for Giant / Tiny powerups
    currentScaleRef.current += (p.scale - currentScaleRef.current) * Math.min(1, clampedDt * 10);
    const pScale = currentScaleRef.current;

    // Procedural squash & stretch
    const idleBreath = Math.sin(t * 3.6) * 0.04;
    const chargeSquash = p.dashCharge * 0.3;
    const impactSquash = p.impactBounce * 0.28 + landSquashRef.current;

    const scaleY = 1 + idleBreath - chargeSquash - impactSquash + Math.min(0.18, Math.abs(p.vy) * 0.015);
    const scaleXZ = 1 / Math.sqrt(Math.max(0.55, scaleY));

    // Stretch forward slightly when moving fast
    const moveStretch = speedRatio * 0.14;
    const scaleZ = scaleXZ * (1 + moveStretch);
    const scaleX = scaleXZ * (1 - moveStretch * 0.35);

    bodyScaleRef.current.scale.set(scaleX * pScale, scaleY * pScale, scaleZ * pScale);
    bodyScaleRef.current.rotation.y = p.yaw;

    // Subtle lean into velocity or tumble if falling off edge
    if (!p.alive || p.y < -0.25) {
      bodyScaleRef.current.rotation.x += clampedDt * 4.5;
      bodyScaleRef.current.rotation.z += clampedDt * 3.2;
    } else {
      const targetTilt = speedRatio * 0.22 - p.dashCharge * 0.15;
      bodyScaleRef.current.rotation.x += (targetTilt - bodyScaleRef.current.rotation.x) * Math.min(1, clampedDt * 12);
      bodyScaleRef.current.rotation.z += (0 - bodyScaleRef.current.rotation.z) * Math.min(1, clampedDt * 12);
    }

    // Periodic cute blink
    if (eyesRef.current) {
      const blinkCycle = (t * 0.7) % 3.8;
      const blinking = blinkCycle > 3.66;
      eyesRef.current.scale.y = blinking ? 0.15 : 1;
    }

    // Contact shadow on arena floor
    if (shadowRef.current) {
      const arenaR = gameRuntime.getArenaRadius();
      const onPlatform = Math.hypot(p.x, p.z) <= arenaR + 0.35 && p.y >= -0.2;
      shadowRef.current.visible = onPlatform;
      if (onPlatform) {
        const height = Math.max(0, p.y - GAME_CONFIG.WOBBLE_RADIUS * pScale);
        const s = Math.max(0.35, 1 - height * 0.12) * pScale;
        shadowRef.current.position.set(0, -p.y + 0.03, 0);
        shadowRef.current.scale.set(s, s, 1);
      }
    }

    // Charge ring around feet
    if (chargeRingRef.current) {
      const showRing = p.alive && p.dashCharge > 0.03;
      chargeRingRef.current.visible = showRing;
      if (showRing) {
        chargeRingRef.current.position.set(0, -p.y + 0.04, 0);
        const ringScale = (0.85 + p.dashCharge * 0.55) * pScale;
        chargeRingRef.current.scale.set(ringScale, ringScale, 1);
      }
    }

    // Powerup visual effects on Wobble
    if (shieldBubbleRef.current) {
      const showShield = p.alive && p.activePowerup === 'SHIELD';
      shieldBubbleRef.current.visible = showShield;
      if (showShield) {
        const pulse = 1.24 + Math.sin(t * 6) * 0.04;
        shieldBubbleRef.current.scale.setScalar(pulse * pScale);
      }
    }

    if (bombRingRef.current) {
      const showBomb = p.alive && p.activePowerup === 'BOMB';
      bombRingRef.current.visible = showBomb;
      if (showBomb) {
        bombRingRef.current.position.set(0, -p.y + 0.05, 0);
        const pulse = 1.2 + Math.sin(t * (10 + p.bombFuseProgress * 18)) * 0.25;
        const r = Math.max(1.1, GAME_CONFIG.POWERUP_BOMB_RADIUS * (0.35 + p.bombFuseProgress * 0.65));
        bombRingRef.current.scale.set(r * (0.95 + pulse * 0.05), r * (0.95 + pulse * 0.05), 1);
      }
    }

    if (speedAuraRef.current) {
      const showSpeed =
        p.alive && (p.activePowerup === 'SPEED' || p.activePowerup === 'SUPER_DASH');
      speedAuraRef.current.visible = showSpeed;
      if (showSpeed) {
        speedAuraRef.current.position.set(0, -p.y + 0.04, 0);
        const s = (1.1 + Math.sin(t * 10) * 0.12) * pScale;
        speedAuraRef.current.scale.set(s, s, 1);
      }
    }

    // Hide name tag when deep into fall
    if (nameSpriteRef.current) {
      nameSpriteRef.current.visible = p.y > -2.5;
      nameSpriteRef.current.position.y = 1.35 * pScale;
    }
  });

  const usePhysical = quality !== 'low';

  return (
    <group ref={rootRef}>
      <group ref={bodyScaleRef}>
        <mesh geometry={geos.wobbleGeo} castShadow={quality !== 'low'} receiveShadow={quality === 'high'}>
          {usePhysical ? (
            <meshPhysicalMaterial
              color={colorDef.primary}
              roughness={0.22}
              metalness={0.02}
              clearcoat={0.75}
              clearcoatRoughness={0.18}
              emissive={colorDef.rim}
              emissiveIntensity={0.08}
            />
          ) : (
            <meshStandardMaterial color={colorDef.primary} roughness={0.28} />
          )}
        </mesh>

        {/* Expressive cartoon eyes on +Z front (no mouth, unique per color) */}
        <WobbleFace colorIndex={colorIndex} highlightColor={colorDef.highlight} eyesRef={eyesRef} />
        <WobbleSilhouetteTop
          silhouette={colorDef.silhouette}
          primary={colorDef.primary}
          accent={colorDef.highlight}
          rim={colorDef.rim}
        />
      </group>

      {/* Contact shadow */}
      <mesh ref={shadowRef} geometry={geos.shadowGeo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color="#253449" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Dash charge indicator ring */}
      <mesh ref={chargeRingRef} geometry={geos.ringGeo} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <meshBasicMaterial color="#FFD36E" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Bubble Shield */}
      <mesh ref={shieldBubbleRef} visible={false}>
        <sphereGeometry args={[GAME_CONFIG.WOBBLE_RADIUS, 20, 16]} />
        <meshPhysicalMaterial
          color={PALETTE.oceanTeal}
          transparent
          opacity={0.38}
          roughness={0.08}
          clearcoat={1}
        />
      </mesh>

      {/* Bomb Armed Blast Radius Ring */}
      <mesh ref={bombRingRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.88, 1.0, 36]} />
        <meshBasicMaterial color={PALETTE.coral} transparent opacity={0.78} side={THREE.DoubleSide} />
      </mesh>

      {/* Speed / Super Dash Aura Ring */}
      <mesh ref={speedAuraRef} geometry={geos.ringGeo} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <meshBasicMaterial color={PALETTE.butterYellow} transparent opacity={0.72} side={THREE.DoubleSide} />
      </mesh>

      {/* Floating name badge */}
      <sprite ref={nameSpriteRef} position={[0, 1.35, 0]} scale={[1.95, 0.49, 1]}>
        <spriteMaterial map={nameTexture} transparent depthTest={false} />
      </sprite>
    </group>
  );
}

interface ShowcaseWobbleProps {
  colorIndex: number;
  position?: [number, number, number];
  scale?: number;
  phase?: number;
  interactiveYawRef?: React.MutableRefObject<number>;
  gentleFloat?: boolean;
  showShadow?: boolean;
}

export function ShowcaseWobble({
  colorIndex,
  position = [0, 0, 0],
  scale = 1,
  phase = 0,
  interactiveYawRef,
  gentleFloat = false,
  showShadow = false,
}: ShowcaseWobbleProps) {
  const groupRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const selectPopRef = useRef(0);
  const lastColorRef = useRef(colorIndex);
  const geos = useMemo(() => getSharedGeometries(), []);
  const colorDef = WOBBLE_COLORS[colorIndex % WOBBLE_COLORS.length];

  useEffect(() => {
    if (lastColorRef.current !== colorIndex) {
      lastColorRef.current = colorIndex;
      selectPopRef.current = 1;
    }
  }, [colorIndex]);

  useFrame((state, dt) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime + phase;
    const clampedDt = Math.min(0.05, dt);

    selectPopRef.current = Math.max(0, selectPopRef.current - clampedDt * 3.8);
    const popBounce = Math.sin(selectPopRef.current * Math.PI) * 0.22;

    const hop = gentleFloat
      ? Math.sin(t * 2.2) * 0.08 + popBounce
      : Math.abs(Math.sin(t * 2.2)) * 0.28 + popBounce;
    const breath = gentleFloat ? Math.sin(t * 3.1) * 0.035 : Math.sin(t * 4.4) * 0.06;
    const squash = breath - Math.sin(selectPopRef.current * Math.PI * 2) * 0.12;

    groupRef.current.position.set(position[0], position[1] + hop, position[2]);
    groupRef.current.scale.set(
      scale * (1 - squash),
      scale * (1 + squash),
      scale * (1 - squash)
    );

    if (interactiveYawRef) {
      groupRef.current.rotation.y = interactiveYawRef.current;
      groupRef.current.rotation.z = Math.sin(t * 2.1) * 0.04;
    } else {
      groupRef.current.rotation.y = Math.sin(t * 0.9) * 0.35;
    }

    if (eyesRef.current) {
      const blinkCycle = (t * 0.65) % 4.1;
      eyesRef.current.scale.y = blinkCycle > 3.95 ? 0.14 : 1;
    }

    if (shadowRef.current) {
      const shadowScale = scale * (1 - hop * 0.22);
      shadowRef.current.scale.set(shadowScale, shadowScale, 1);
    }
  });

  return (
    <group>
      <group ref={groupRef} position={position}>
        <mesh geometry={geos.wobbleGeo} castShadow={showShadow}>
          <meshPhysicalMaterial
            color={colorDef.primary}
            roughness={0.2}
            clearcoat={0.75}
            clearcoatRoughness={0.18}
          />
        </mesh>
        <WobbleFace colorIndex={colorIndex} highlightColor={colorDef.highlight} eyesRef={eyesRef} />
        <WobbleSilhouetteTop
          silhouette={colorDef.silhouette}
          primary={colorDef.primary}
          accent={colorDef.highlight}
          rim={colorDef.rim}
        />
      </group>
      {showShadow && (
        <mesh
          ref={shadowRef}
          geometry={geos.shadowGeo}
          position={[position[0], position[1] - 0.69 * scale, position[2]]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <meshBasicMaterial color="#253449" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}
