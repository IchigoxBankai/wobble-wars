import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PALETTE, WOBBLE_COLORS } from '@wobble-wars/shared';
import { soundEngine } from '../game/audio/SoundEngine';
import { ShowcaseWobble } from '../game/characters/WobbleMesh';
import { WobbleThumbnail } from './WobbleThumbnail';

interface LobbyCharacterSelectorProps {
  selectedColorIndex: number;
  takenColorIndices: Set<number>;
  onSelectColor: (colorIndex: number) => void;
}

function InteractiveShowcaseStage({
  colorIndex,
  yawRef,
  isDraggingRef,
}: {
  colorIndex: number;
  yawRef: React.MutableRefObject<number>;
  isDraggingRef: React.MutableRefObject<boolean>;
}) {
  useFrame((_, dt) => {
    if (!isDraggingRef.current) {
      yawRef.current += Math.min(0.05, dt) * 0.42;
    }
  });

  const selected = WOBBLE_COLORS[colorIndex % WOBBLE_COLORS.length];

  return (
    <>
      <ambientLight intensity={0.95} color={PALETTE.warmCream} />
      <hemisphereLight args={['#FFFDF9', PALETTE.oceanTeal, 0.75]} />
      <directionalLight position={[3.5, 6, 4.5]} intensity={1.2} color="#FFF9EE" castShadow />
      <directionalLight position={[-3.5, 2.5, -2]} intensity={0.45} color={PALETTE.lavender} />

      <ShowcaseWobble
        colorIndex={colorIndex}
        position={[0, 0.04, 0]}
        scale={0.96}
        interactiveYawRef={yawRef}
        gentleFloat
        showShadow
      />

      {/* Circular Display Pedestal */}
      <group position={[0, -0.78, 0]}>
        <mesh receiveShadow>
          <cylinderGeometry args={[1.22, 1.32, 0.24, 42]} />
          <meshStandardMaterial color={PALETTE.warmCream} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.21, 0.045, 10, 42]} />
          <meshStandardMaterial color={selected.primary} roughness={0.35} />
        </mesh>
        <mesh position={[0, -0.17, 0]}>
          <cylinderGeometry args={[1.3, 1.05, 0.14, 36]} />
          <meshStandardMaterial color={PALETTE.oceanTeal} roughness={0.55} />
        </mesh>
      </group>
    </>
  );
}

export function LobbyCharacterSelector({
  selectedColorIndex,
  takenColorIndices,
  onSelectColor,
}: LobbyCharacterSelectorProps) {
  const yawRef = useRef(0.2);
  const isDraggingRef = useRef(false);
  const lastPointerXRef = useRef(0);
  const activePointerIdRef = useRef<number | null>(null);
  const selectedCardRef = useRef<HTMLButtonElement | null>(null);

  const selectedChar = WOBBLE_COLORS[selectedColorIndex % WOBBLE_COLORS.length];

  useEffect(() => {
    selectedCardRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'center',
    });
  }, [selectedColorIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== null) return;
    activePointerIdRef.current = e.pointerId;
    isDraggingRef.current = true;
    lastPointerXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    const dx = e.clientX - lastPointerXRef.current;
    lastPointerXRef.current = e.clientX;
    yawRef.current += dx * 0.014;
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    activePointerIdRef.current = null;
    isDraggingRef.current = false;
  };

  return (
    <div
      className="toy-card"
      style={{
        width: '100%',
        maxWidth: 860,
        padding: 'clamp(12px, 2vw, 18px)',
        background: 'linear-gradient(155deg, #FFF9EE 0%, #DEF6F2 100%)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        overflow: 'hidden',
      }}
    >
      {/* Top Row: Big Interactive 3D Showcase + Character Identity */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          alignItems: 'center',
          gap: 14,
        }}
      >
        {/* 3D Pedestal Showcase */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          title="Drag or swipe to rotate your Wobble"
          style={{
            position: 'relative',
            height: 'clamp(175px, 26vh, 225px)',
            borderRadius: 20,
            border: '2px solid rgba(37, 52, 73, 0.16)',
            background: 'radial-gradient(circle at 50% 42%, #FFFDF9 0%, #CFF1EC 100%)',
            cursor: 'grab',
            touchAction: 'none',
            overflow: 'hidden',
          }}
        >
          <Canvas shadows camera={{ fov: 33, position: [0, 0.85, 3.72] }} dpr={[1, 1.5]}>
            <InteractiveShowcaseStage
              colorIndex={selectedColorIndex}
              yawRef={yawRef}
              isDraggingRef={isDraggingRef}
            />
          </Canvas>
          <div
            style={{
              position: 'absolute',
              bottom: 8,
              right: 10,
              background: 'rgba(255, 253, 249, 0.88)',
              border: '1.5px solid rgba(37, 52, 73, 0.2)',
              borderRadius: 99,
              padding: '3px 9px',
              fontSize: 11,
              fontWeight: 800,
              color: PALETTE.deepNavy,
              pointerEvents: 'none',
            }}
          >
            ↻ Drag to Spin
          </div>
        </div>

        {/* Character Info */}
        <div
          key={selectedChar.id}
          className="animate-pop"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'center',
            gap: 8,
            padding: '4px 6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                background: PALETTE.oceanTeal,
                color: PALETTE.deepNavy,
                border: `2px solid ${PALETTE.deepNavy}`,
                borderRadius: 99,
                padding: '3px 11px',
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              ✓ Selected Wobble
            </span>
            <span
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: selectedChar.primary,
                border: `2px solid ${PALETTE.deepNavy}`,
              }}
            />
          </div>

          <h2
            className="font-display"
            style={{
              margin: 0,
              fontSize: 'clamp(24px, 3.8vw, 32px)',
              lineHeight: 1.05,
              letterSpacing: '0.02em',
              textTransform: 'uppercase',
              color: PALETTE.deepNavy,
            }}
          >
            {selectedChar.name}
          </h2>

          <p
            style={{
              margin: 0,
              fontSize: 'clamp(14px, 2vw, 16px)',
              fontWeight: 700,
              fontStyle: 'italic',
              color: 'rgba(37, 52, 73, 0.82)',
              lineHeight: 1.4,
            }}
          >
            &ldquo;{selectedChar.tagline}&rdquo;
          </p>
        </div>
      </div>

      {/* Horizontal Character Selection Carousel */}
      <div
        role="listbox"
        aria-label="Choose your Wobble character"
        style={{
          display: 'flex',
          gap: 8,
          overflowX: 'auto',
          overflowY: 'hidden',
          padding: '4px 2px 6px',
          touchAction: 'pan-x',
          scrollSnapType: 'x proximity',
          WebkitOverflowScrolling: 'touch',
          maxWidth: '100%',
        }}
      >
        {WOBBLE_COLORS.map((char, idx) => {
          const isSelected = idx === selectedColorIndex;
          const isTaken = takenColorIndices.has(idx) && !isSelected;

          return (
            <button
              key={char.id}
              ref={isSelected ? selectedCardRef : null}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={isTaken}
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playSelectPop();
                onSelectColor(idx);
              }}
              style={{
                position: 'relative',
                flex: '1 0 74px',
                minWidth: 74,
                maxWidth: 88,
                scrollSnapAlign: 'center',
                borderRadius: 16,
                padding: '7px 4px 6px',
                border: isSelected
                  ? `3px solid ${PALETTE.deepNavy}`
                  : '2px solid rgba(37, 52, 73, 0.22)',
                background: isSelected
                  ? '#FFFDF9'
                  : isTaken
                  ? 'rgba(235, 232, 224, 0.7)'
                  : 'rgba(255, 253, 249, 0.72)',
                boxShadow: isSelected
                  ? `0 4px 0 ${PALETTE.deepNavy}, 0 0 0 3px ${char.highlight}`
                  : '0 2px 0 rgba(37, 52, 73, 0.1)',
                transform: isSelected ? 'translateY(-3px) scale(1.03)' : 'none',
                transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 140ms ease',
                cursor: isTaken ? 'not-allowed' : 'pointer',
                opacity: isTaken ? 0.45 : 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                touchAction: 'manipulation',
              }}
            >
              {isSelected && (
                <span
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -5,
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: PALETTE.oceanTeal,
                    border: `2px solid ${PALETTE.deepNavy}`,
                    color: PALETTE.deepNavy,
                    fontSize: 11,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  ✓
                </span>
              )}

              <WobbleThumbnail colorIndex={idx} size={46} />

              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: PALETTE.deepNavy,
                  lineHeight: 1.15,
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {isTaken ? 'Taken' : char.name.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
