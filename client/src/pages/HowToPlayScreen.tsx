import { PALETTE } from '@wobble-wars/shared';
import { useGameStore } from '../store/useGameStore';

export function HowToPlayScreen() {
  const setScreen = useGameStore((s) => s.setScreen);

  const tips = [
    {
      badge: '1. MOVE & MOMENTUM',
      color: PALETTE.oceanTeal,
      body: 'Desktop: WASD or Arrow keys. Mobile: Left-thumb virtual joystick. Wobbles carry momentum — build speed before bumping rivals!',
    },
    {
      badge: '2. CHARGED DASH',
      color: PALETTE.coral,
      body: 'Hold SPACE (or the big DASH button on mobile) to squish down and charge power, then release to launch forward and send opponents flying!',
    },
    {
      badge: '3. LAST WOBBLE STANDING',
      color: PALETTE.butterYellow,
      body: 'Watch out for the Coral danger rim! Knock rivals off the floating arena while staying safely on the platform.',
    },
    {
      badge: '4. POWERUPS ON THE ARENA',
      color: '#6EC1FF',
      body: 'Grab glowing pickups: Mega Giant (bigger + heavy push), Mini Speed (tiny + fast), Turbo Speed, Bubble Shield, Hyper Dash, and Bomb (arms a blast that launches nearby rivals!).',
    },
    {
      badge: '5. WILD ARENA EVENTS',
      color: PALETTE.lavender,
      body: 'Expect Giant Bouncy Balls, Slippery Jelly Floors, Mega Wind Blasts, Super Bounce Zones, and Shrinking Edges!',
    },
  ];

  return (
    <div
      className="scrollable-panel"
      style={{
        width: '100%',
        height: '100%',
        background: `linear-gradient(160deg, ${PALETTE.warmCream} 0%, #D9F5F2 100%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '20px 16px 32px',
        gap: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 720,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <button
          type="button"
          className="toy-btn toy-btn-cream"
          style={{ padding: '8px 16px', fontSize: 15 }}
          onClick={() => setScreen('home')}
        >
          ← Back
        </button>
        <h1 className="font-display" style={{ margin: 0, fontSize: 28 }}>
          How to Play
        </h1>
        <div style={{ width: 84 }} />
      </div>

      <div
        style={{
          width: '100%',
          maxWidth: 720,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 14,
        }}
      >
        {tips.map((tip) => (
          <div key={tip.badge} className="toy-card animate-pop" style={{ padding: 20 }}>
            <div
              className="font-display"
              style={{
                display: 'inline-block',
                background: tip.color,
                border: `2px solid ${PALETTE.deepNavy}`,
                borderRadius: 12,
                padding: '4px 12px',
                fontSize: 15,
                marginBottom: 10,
              }}
            >
              {tip.badge}
            </div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 15, lineHeight: 1.5 }}>{tip.body}</p>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="toy-btn toy-btn-coral"
        style={{ minWidth: 220, fontSize: 19 }}
        onClick={() => setScreen('roomMenu')}
      >
        Play Now!
      </button>
    </div>
  );
}
