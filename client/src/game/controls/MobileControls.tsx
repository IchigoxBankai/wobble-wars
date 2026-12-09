import { useRef, useState } from 'react';
import { PALETTE } from '@wobble-wars/shared';
import { useGameStore } from '../../store/useGameStore';
import { inputController } from './InputController';

const JOYSTICK_RADIUS = 56;
const KNOB_MAX_OFFSET = 42;

export function MobileControls() {
  const localAlive = useGameStore((s) => s.localAlive);
  const matchStatus = useGameStore((s) => s.matchStatus);
  const dashCharge = useGameStore((s) => s.localDashCharge);
  const dashCooldown = useGameStore((s) => s.localDashCooldown);

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [dashPressed, setDashPressed] = useState(false);

  const joyCenterRef = useRef({ x: 0, y: 0 });
  const joyPointerId = useRef<number | null>(null);
  const dashPointerId = useRef<number | null>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);

  if (!localAlive || matchStatus !== 'playing') {
    return null;
  }

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenterRef.current.x;
    const dy = clientY - joyCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(KNOB_MAX_OFFSET, dist);
    const angle = Math.atan2(dy, dx);
    const ox = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const oy = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: ox, y: oy });

    const normX = ox / KNOB_MAX_OFFSET;
    const normZ = oy / KNOB_MAX_OFFSET;
    inputController.setTouchMove(normX, normZ);
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    joyPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = joyBaseRef.current?.getBoundingClientRect();
    if (rect) {
      joyCenterRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    } else {
      joyCenterRef.current = { x: e.clientX, y: e.clientY };
    }
    setJoyActive(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    e.preventDefault();
    joyPointerId.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    inputController.setTouchMove(0, 0);
  };

  const handleDashPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (dashPointerId.current !== null) return;
    dashPointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDashPressed(true);
    inputController.startDash();
  };

  const handleDashPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== dashPointerId.current) return;
    e.preventDefault();
    dashPointerId.current = null;
    setDashPressed(false);
    inputController.releaseDash();
  };

  const onCooldown = dashCooldown > 0.02;
  const chargeCircumference = 2 * Math.PI * 44;
  const chargeDashOffset = chargeCircumference * (1 - dashCharge);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 20,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        padding:
          '0 max(clamp(16px, 4vw, 40px), env(safe-area-inset-right)) max(clamp(14px, 3.5vh, 30px), env(safe-area-inset-bottom)) max(clamp(16px, 4vw, 40px), env(safe-area-inset-left))',
      }}
    >
      {/* Left Virtual Joystick */}
      <div
        ref={joyBaseRef}
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerEnd}
        onPointerCancel={handleJoyPointerEnd}
        style={{
          pointerEvents: 'auto',
          touchAction: 'none',
          width: JOYSTICK_RADIUS * 2,
          height: JOYSTICK_RADIUS * 2,
          borderRadius: '50%',
          background: joyActive ? 'rgba(255, 243, 223, 0.34)' : 'rgba(255, 243, 223, 0.22)',
          border: '3px solid rgba(37, 52, 73, 0.25)',
          backdropFilter: 'blur(4px)',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 24px rgba(37, 52, 73, 0.16)',
        }}
      >
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            background: joyActive ? PALETTE.oceanTeal : PALETTE.softWhite,
            border: `3px solid ${PALETTE.deepNavy}`,
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            transition: joyActive ? 'none' : 'transform 120ms ease-out',
            boxShadow: '0 4px 10px rgba(37, 52, 73, 0.25)',
          }}
        />
      </div>

      {/* Right Dash Charge Button */}
      <button
        type="button"
        aria-label="Charge and Release Dash"
        onPointerDown={handleDashPointerDown}
        onPointerUp={handleDashPointerEnd}
        onPointerCancel={handleDashPointerEnd}
        style={{
          pointerEvents: 'auto',
          touchAction: 'none',
          width: 104,
          height: 104,
          borderRadius: '50%',
          border: `4px solid ${PALETTE.deepNavy}`,
          background: onCooldown
            ? 'rgba(37, 52, 73, 0.45)'
            : dashPressed
            ? PALETTE.butterYellow
            : PALETTE.coral,
          color: PALETTE.deepNavy,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 16,
          letterSpacing: '0.03em',
          cursor: 'pointer',
          transform: dashPressed ? 'scale(0.93)' : 'scale(1)',
          transition: 'transform 80ms ease',
          boxShadow: '0 8px 24px rgba(37, 52, 73, 0.25)',
          padding: 0,
        }}
      >
        <svg
          width="104"
          height="104"
          viewBox="0 0 104 104"
          style={{ position: 'absolute', inset: -4, pointerEvents: 'none', transform: 'rotate(-90deg)' }}
        >
          <circle
            cx="52"
            cy="52"
            r="44"
            fill="none"
            stroke="rgba(255, 253, 249, 0.3)"
            strokeWidth="6"
          />
          {dashCharge > 0.01 && (
            <circle
              cx="52"
              cy="52"
              r="44"
              fill="none"
              stroke={PALETTE.butterYellow}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={chargeCircumference}
              strokeDashoffset={chargeDashOffset}
            />
          )}
          {onCooldown && (
            <circle
              cx="52"
              cy="52"
              r="44"
              fill="none"
              stroke={PALETTE.oceanTeal}
              strokeWidth="6"
              strokeDasharray={chargeCircumference}
              strokeDashoffset={chargeCircumference * (1 - dashCooldown)}
            />
          )}
        </svg>
        <span style={{ color: onCooldown ? PALETTE.warmCream : PALETTE.deepNavy, zIndex: 1 }}>
          {onCooldown ? 'WAIT' : dashPressed ? 'GO!' : 'DASH'}
        </span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: onCooldown ? PALETTE.warmCream : PALETTE.deepNavy,
            opacity: 0.8,
            zIndex: 1,
          }}
        >
          {onCooldown ? `${Math.ceil(dashCooldown * 1.6)}s` : 'HOLD'}
        </span>
      </button>
    </div>
  );
}
