import { useEffect, useState } from 'react';
import { PALETTE, type PowerupType } from '@wobble-wars/shared';
import { GameScene } from '../game/systems/GameScene';
import { inputController } from '../game/controls/InputController';
import { MobileControls } from '../game/controls/MobileControls';
import { gameRuntime } from '../game/physics/gameRuntime';
import { useGameStore } from '../store/useGameStore';

const POWERUP_LABELS: Record<PowerupType, { icon: string; title: string; bg: string }> = {
  GIANT: { icon: '👑', title: 'MEGA GIANT', bg: PALETTE.coral },
  TINY: { icon: '💨', title: 'MINI SPEED', bg: '#6EC1FF' },
  SPEED: { icon: '⚡', title: 'TURBO SPEED', bg: PALETTE.butterYellow },
  BOMB: { icon: '💣', title: 'BOMB ARMED!', bg: PALETTE.coral },
  SHIELD: { icon: '🛡️', title: 'BUBBLE SHIELD', bg: PALETTE.oceanTeal },
  SUPER_DASH: { icon: '🚀', title: 'HYPER DASH', bg: PALETTE.lavender },
};

function formatTimer(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}

export function GameplayScreen() {
  const room = useGameStore((s) => s.room);
  const matchStatus = useGameStore((s) => s.matchStatus);
  const countdownRemainingMs = useGameStore((s) => s.countdownRemainingMs);
  const elapsedMs = useGameStore((s) => s.elapsedMs);
  const remainingPlayers = useGameStore((s) => s.remainingPlayers);
  const finalShowdown = useGameStore((s) => s.finalShowdown);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const eliminations = useGameStore((s) => s.eliminations);
  const localAlive = useGameStore((s) => s.localAlive);
  const localDashCharge = useGameStore((s) => s.localDashCharge);
  const localDashCooldown = useGameStore((s) => s.localDashCooldown);
  const localPowerup = useGameStore((s) => s.localPowerup);
  const localPowerupRemainingMs = useGameStore((s) => s.localPowerupRemainingMs);
  const spectatingId = useGameStore((s) => s.spectatingId);
  const setSpectatingId = useGameStore((s) => s.setSpectatingId);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);

  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    inputController.attach();
    const coarse =
      window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    setIsTouchDevice(Boolean(coarse));

    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => {
      inputController.detach();
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  const countdownNum =
    matchStatus === 'countdown' ? Math.max(1, Math.ceil(countdownRemainingMs / 1000)) : 0;

  const alivePlayers = gameRuntime.getInterpolatedPlayers().filter((p) => p.alive);
  const spectatingPlayer = room?.players.find((p) => p.id === (spectatingId ?? alivePlayers[0]?.id));

  const cycleSpectator = (dir: 1 | -1) => {
    if (alivePlayers.length === 0) return;
    const currentIdx = alivePlayers.findIndex((p) => p.id === spectatingId);
    const nextIdx =
      currentIdx === -1
        ? 0
        : (currentIdx + dir + alivePlayers.length) % alivePlayers.length;
    setSpectatingId(alivePlayers[nextIdx].id);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <GameScene />

      {/* Top Non-Obstructing HUD */}
      <div
        style={{
          position: 'absolute',
          top: 'max(10px, env(safe-area-inset-top))',
          left: 'max(12px, env(safe-area-inset-left))',
          right: 'max(12px, env(safe-area-inset-right))',
          zIndex: 15,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          pointerEvents: 'none',
          gap: 10,
        }}
      >
        {/* Left: Alive counter + Timer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
          <div
            style={{
              background: 'rgba(255, 253, 249, 0.92)',
              border: `3px solid ${PALETTE.deepNavy}`,
              borderRadius: 16,
              padding: '6px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              boxShadow: '0 4px 0 rgba(37, 52, 73, 0.2)',
            }}
          >
            <span className="font-display" style={{ fontSize: 18, color: PALETTE.coral }}>
              {remainingPlayers}
            </span>
            <span style={{ fontWeight: 800, fontSize: 13 }}>ALIVE</span>
            <span style={{ opacity: 0.3 }}>|</span>
            <span className="font-display" style={{ fontSize: 17 }}>
              {formatTimer(elapsedMs)}
            </span>
          </div>

          {finalShowdown && (
            <div
              className="animate-pop font-display"
              style={{
                background: PALETTE.coral,
                color: PALETTE.softWhite,
                border: `3px solid ${PALETTE.deepNavy}`,
                borderRadius: 16,
                padding: '6px 14px',
                fontSize: 15,
                letterSpacing: '0.04em',
              }}
            >
              🔥 FINAL DUEL!
            </div>
          )}

          {localAlive && localPowerup && (
            <div
              key={localPowerup}
              className="animate-pop font-display"
              style={{
                background: POWERUP_LABELS[localPowerup].bg,
                color: localPowerup === 'GIANT' || localPowerup === 'BOMB' ? PALETTE.softWhite : PALETTE.deepNavy,
                border: `3px solid ${PALETTE.deepNavy}`,
                borderRadius: 16,
                padding: '6px 14px',
                fontSize: 14,
              }}
            >
              {POWERUP_LABELS[localPowerup].icon} {POWERUP_LABELS[localPowerup].title}{' '}
              {localPowerupRemainingMs > 0 && `(${(localPowerupRemainingMs / 1000).toFixed(1)}s)`}
            </div>
          )}
        </div>

        {/* Center: Event Warning / Active Banner */}
        {activeEvent && (
          <div
            key={`${activeEvent.id}_${activeEvent.phase}`}
            className="animate-pop"
            style={{
              background:
                activeEvent.phase === 'warning' ? PALETTE.butterYellow : PALETTE.lavender,
              color: PALETTE.deepNavy,
              border: `3px solid ${PALETTE.deepNavy}`,
              borderRadius: 18,
              padding: '7px 16px',
              textAlign: 'center',
              boxShadow: '0 5px 0 rgba(37, 52, 73, 0.22)',
              maxWidth: '46vw',
            }}
          >
            <div className="font-display" style={{ fontSize: 'clamp(13px, 2.3vw, 17px)' }}>
              {activeEvent.phase === 'warning' ? '⚠️ INCOMING: ' : '⚡ '}
              {activeEvent.label}
              {activeEvent.windBlast && (
                <span
                  style={{
                    display: 'inline-block',
                    marginLeft: 8,
                    transform: `rotate(${Math.atan2(activeEvent.windBlast.dirX, -activeEvent.windBlast.dirZ)}rad)`,
                  }}
                >
                  ⬆
                </span>
              )}
            </div>
            <div style={{ fontSize: 11, fontWeight: 800, opacity: 0.85 }}>
              {activeEvent.description}
            </div>
          </div>
        )}

        {/* Right: Settings */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
          <button
            type="button"
            className="toy-btn toy-btn-cream"
            style={{ padding: '7px 12px', fontSize: 15 }}
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
          >
            ⚙
          </button>
        </div>
      </div>

      {/* Desktop Dash Charge Meter (bottom center, compact) */}
      {!isTouchDevice && localAlive && matchStatus === 'playing' && (
        <div
          style={{
            position: 'absolute',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 15,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <div
            style={{
              width: 190,
              height: 16,
              background: 'rgba(255, 253, 249, 0.9)',
              border: `3px solid ${PALETTE.deepNavy}`,
              borderRadius: 99,
              overflow: 'hidden',
              padding: 2,
            }}
          >
            <div
              style={{
                width: `${
                  localDashCooldown > 0.02
                    ? (1 - localDashCooldown) * 100
                    : localDashCharge > 0.02
                    ? localDashCharge * 100
                    : 100
                }%`,
                height: '100%',
                borderRadius: 99,
                background:
                  localDashCooldown > 0.02
                    ? PALETTE.oceanTeal
                    : localDashCharge > 0.02
                    ? PALETTE.coral
                    : PALETTE.butterYellow,
                transition: 'width 40ms linear',
              }}
            />
          </div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 800,
              background: 'rgba(255, 253, 249, 0.82)',
              padding: '2px 10px',
              borderRadius: 99,
            }}
          >
            WASD / Arrows to Move • Hold SPACE to Dash
          </div>
        </div>
      )}

      {/* Elimination Feed (top-left below alive badge) */}
      {eliminations.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 64,
            left: 12,
            zIndex: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            pointerEvents: 'none',
          }}
        >
          {eliminations.map((elim) => (
            <div
              key={elim.id}
              className="animate-pop"
              style={{
                background: 'rgba(37, 52, 73, 0.85)',
                color: PALETTE.warmCream,
                padding: '5px 12px',
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              💥 {elim.playerName} fell off! ({elim.remainingCount} left)
            </div>
          ))}
        </div>
      )}

      {/* Countdown Overlay */}
      {matchStatus === 'countdown' && countdownNum > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 25,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            key={countdownNum}
            className="animate-pop font-display"
            style={{
              fontSize: 'clamp(78px, 18vw, 138px)',
              fontWeight: 700,
              color: PALETTE.butterYellow,
              WebkitTextStroke: '8px #253449',
              paintOrder: 'stroke fill',
              textShadow: '0 8px 0 #253449',
              lineHeight: 1,
            }}
          >
            {countdownNum}
          </div>
          <div
            className="font-display"
            style={{
              marginTop: 8,
              background: PALETTE.softWhite,
              border: `3px solid ${PALETTE.deepNavy}`,
              borderRadius: 14,
              padding: '6px 16px',
              fontSize: 18,
            }}
          >
            Get Ready to Wobble!
          </div>
        </div>
      )}

      {/* Spectator Mode Bar */}
      {!localAlive && matchStatus === 'playing' && (
        <div
          className="animate-pop"
          style={{
            position: 'absolute',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 22,
            background: 'rgba(37, 52, 73, 0.92)',
            color: PALETTE.warmCream,
            border: `3px solid ${PALETTE.butterYellow}`,
            borderRadius: 20,
            padding: '10px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
          }}
        >
          <span style={{ fontWeight: 800, color: PALETTE.coral }}>ELIMINATED</span>
          <span style={{ opacity: 0.4 }}>|</span>
          <button
            type="button"
            className="toy-btn toy-btn-cream"
            style={{ padding: '4px 10px', fontSize: 14 }}
            onClick={() => cycleSpectator(-1)}
          >
            ◀
          </button>
          <span style={{ fontWeight: 800, fontSize: 14 }}>
            Spectating: {spectatingPlayer?.name ?? 'Arena'}
          </span>
          <button
            type="button"
            className="toy-btn toy-btn-cream"
            style={{ padding: '4px 10px', fontSize: 14 }}
            onClick={() => cycleSpectator(1)}
          >
            ▶
          </button>
        </div>
      )}

      {/* Mobile Touch Joystick & Dash */}
      {isTouchDevice && <MobileControls />}
    </div>
  );
}
