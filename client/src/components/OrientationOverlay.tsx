import { useEffect, useState } from 'react';
import { PALETTE } from '@wobble-wars/shared';
import { useGameStore } from '../store/useGameStore';

export function OrientationOverlay() {
  const screen = useGameStore((s) => s.screen);
  const [isPortraitPhone, setIsPortraitPhone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitPhone(portrait);
      if (!portrait) setDismissed(false);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (screen !== 'gameplay' || !isPortraitPhone || dismissed) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        background: 'rgba(37, 52, 73, 0.92)',
        color: PALETTE.warmCream,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        textAlign: 'center',
        gap: 16,
      }}
    >
      <div
        style={{
          width: 78,
          height: 48,
          borderRadius: 12,
          border: `4px solid ${PALETTE.butterYellow}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 26,
        }}
      >
        📱↻
      </div>
      <h2 className="font-display" style={{ margin: 0, fontSize: 28 }}>
        Rotate to Landscape!
      </h2>
      <p style={{ margin: 0, maxWidth: 280, opacity: 0.85, fontSize: 15 }}>
        Wobble Wars plays best sideways with your left thumb moving and right thumb dashing.
      </p>
      <button
        type="button"
        className="toy-btn toy-btn-cream"
        style={{ fontSize: 14, padding: '8px 16px' }}
        onClick={() => setDismissed(true)}
      >
        Continue in Portrait
      </button>
    </div>
  );
}
