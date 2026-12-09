import { PALETTE } from '@wobble-wars/shared';

export function Logo({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const isSmall = size === 'sm';
  return (
    <div style={{ textAlign: 'center', lineHeight: 1 }}>
      <div
        className="font-display"
        style={{
          fontSize: isSmall ? 'clamp(24px, 4vw, 34px)' : 'clamp(40px, 7.5vw, 68px)',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          color: PALETTE.coral,
          WebkitTextStroke: isSmall ? '4px #253449' : '6px #253449',
          paintOrder: 'stroke fill',
          textShadow: isSmall ? '0 3px 0 #253449' : '0 6px 0 #253449',
        }}
      >
        WOBBLE <span style={{ color: PALETTE.butterYellow }}>WARS</span>
      </div>
      {!isSmall && (
        <div
          style={{
            marginTop: 6,
            fontWeight: 800,
            fontSize: 'clamp(12px, 2.2vw, 15px)',
            color: PALETTE.deepNavy,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            opacity: 0.8,
          }}
        >
          Squish • Dash • Knock &apos;Em Off!
        </div>
      )}
    </div>
  );
}
