import { PALETTE, WOBBLE_COLORS, type WobbleSilhouette } from '@wobble-wars/shared';

function renderSilhouetteSvg(silhouette: WobbleSilhouette, primary: string, rim: string, accent: string) {
  switch (silhouette) {
    case 'nubs':
      return (
        <>
          <ellipse cx="22" cy="18" rx="4.5" ry="6" transform="rotate(-15 22 18)" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" />
          <ellipse cx="42" cy="18" rx="4.5" ry="6" transform="rotate(15 42 18)" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" />
        </>
      );
    case 'fin':
      return (
        <path d="M29 18 Q32 5 39 17 Z" fill={rim} stroke={PALETTE.deepNavy} strokeWidth="1.8" strokeLinejoin="round" />
      );
    case 'crown':
      return (
        <>
          <path d="M23 19 L26 10 L32 14 L38 10 L41 19 Z" fill={PALETTE.butterYellow} stroke={PALETTE.deepNavy} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="32" cy="9.5" r="2.2" fill={PALETTE.coral} />
        </>
      );
    case 'bunny':
      return (
        <>
          <ellipse cx="24" cy="13" rx="4" ry="9.5" transform="rotate(-10 24 13)" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" />
          <ellipse cx="40" cy="13" rx="4" ry="9.5" transform="rotate(10 40 13)" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" />
        </>
      );
    case 'sprout':
      return (
        <>
          <path d="M32 18 L32 10" stroke="#48B865" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="37" cy="10" rx="5.5" ry="2.8" transform="rotate(-20 37 10)" fill="#7BE495" stroke={PALETTE.deepNavy} strokeWidth="1.5" />
          <ellipse cx="27" cy="11.5" rx="4.5" ry="2.4" transform="rotate(22 27 11.5)" fill="#5AD17A" stroke={PALETTE.deepNavy} strokeWidth="1.5" />
        </>
      );
    case 'cat':
      return (
        <>
          <path d="M18 22 L21 10 L29 17 Z" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M46 22 L43 10 L35 17 Z" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" strokeLinejoin="round" />
        </>
      );
    case 'cloud':
      return (
        <>
          <circle cx="26" cy="14" r="4.5" fill={PALETTE.softWhite} stroke={PALETTE.deepNavy} strokeWidth="1.4" />
          <circle cx="38" cy="14" r="4.5" fill={PALETTE.softWhite} stroke={PALETTE.deepNavy} strokeWidth="1.4" />
          <circle cx="32" cy="11.5" r="5.5" fill={PALETTE.softWhite} stroke={PALETTE.deepNavy} strokeWidth="1.4" />
          <circle cx="32" cy="14" r="5" fill={PALETTE.softWhite} />
        </>
      );
    case 'bow':
      return (
        <>
          <path d="M32 16 L22 11 L24 20 Z" fill={rim} stroke={PALETTE.deepNavy} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M32 16 L42 11 L40 20 Z" fill={rim} stroke={PALETTE.deepNavy} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="32" cy="15.5" r="2.6" fill={accent} stroke={PALETTE.deepNavy} strokeWidth="1.4" />
        </>
      );
    case 'tuft':
      return (
        <>
          <circle cx="31" cy="14.5" r="5.2" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.6" />
          <circle cx="37" cy="16" r="4" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.6" />
          <circle cx="32" cy="18" r="5.5" fill={primary} />
        </>
      );
    case 'horns':
      return (
        <>
          <ellipse cx="19" cy="18" rx="5.2" ry="8" transform="rotate(-24 19 18)" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" />
          <ellipse cx="19.5" cy="18.5" rx="2.6" ry="4.5" transform="rotate(-24 19.5 18.5)" fill={accent} />
          <ellipse cx="45" cy="18" rx="5.2" ry="8" transform="rotate(24 45 18)" fill={primary} stroke={PALETTE.deepNavy} strokeWidth="1.8" />
          <ellipse cx="44.5" cy="18.5" rx="2.6" ry="4.5" transform="rotate(24 44.5 18.5)" fill={accent} />
        </>
      );
  }
}

function renderEyesSvg(index: number, isBlack: boolean) {
  const eyeColor = isBlack ? PALETTE.softWhite : PALETTE.deepNavy;
  switch (index) {
    case 1:
      return (
        <>
          <path d="M22 36 Q25 32 28 36" fill="none" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M36 36 Q39 32 42 36" fill="none" stroke={eyeColor} strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case 2:
      return (
        <>
          <line x1="22" y1="35" x2="28" y2="35" stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="36" y1="35" x2="42" y2="35" stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round" />
        </>
      );
    case 3:
      return (
        <>
          <circle cx="25.5" cy="35" r="2.7" fill={eyeColor} />
          <path d="M36 36 Q39 32 42 36" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case 4:
      return (
        <>
          <ellipse cx="25.5" cy="34.5" rx="3" ry="3.6" fill={eyeColor} />
          <ellipse cx="38.5" cy="34.5" rx="3" ry="3.6" fill={eyeColor} />
          <circle cx="26.4" cy="33.3" r="1" fill="#FFFDF9" />
          <circle cx="39.4" cy="33.3" r="1" fill="#FFFDF9" />
        </>
      );
    case 5:
      return (
        <>
          <line x1="22" y1="30.5" x2="28" y2="32.5" stroke={eyeColor} strokeWidth="2.1" strokeLinecap="round" />
          <line x1="42" y1="30.5" x2="36" y2="32.5" stroke={eyeColor} strokeWidth="2.1" strokeLinecap="round" />
          <circle cx="25.5" cy="35.5" r="2.5" fill={eyeColor} />
          <circle cx="38.5" cy="35.5" r="2.5" fill={eyeColor} />
        </>
      );
    case 6:
      return (
        <>
          <ellipse cx="25.5" cy="35" rx="2.3" ry="3.2" transform="rotate(10 25.5 35)" fill={eyeColor} />
          <ellipse cx="38.5" cy="35" rx="2.3" ry="3.2" transform="rotate(-10 38.5 35)" fill={eyeColor} />
        </>
      );
    case 7:
      return (
        <>
          <path d="M23 32 L28 35 L23 38" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M41 32 L36 35 L41 38" fill="none" stroke={eyeColor} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 8:
      return (
        <>
          <circle cx="25" cy="34.5" r="3.1" fill={eyeColor} />
          <circle cx="39" cy="35.2" r="2.1" fill={eyeColor} />
        </>
      );
    case 9:
      return (
        <>
          <ellipse cx="25.5" cy="35" rx="3.4" ry="2.5" transform="rotate(14 25.5 35)" fill={PALETTE.softWhite} />
          <ellipse cx="38.5" cy="35" rx="3.4" ry="2.5" transform="rotate(-14 38.5 35)" fill={PALETTE.softWhite} />
        </>
      );
    default:
      return (
        <>
          <circle cx="25.5" cy="35" r="2.8" fill={eyeColor} />
          <circle cx="38.5" cy="35" r="2.8" fill={eyeColor} />
          <circle cx="26.3" cy="34" r="0.95" fill="#FFFDF9" />
          <circle cx="39.3" cy="34" r="0.95" fill="#FFFDF9" />
        </>
      );
  }
}

export function WobbleThumbnail({
  colorIndex,
  size = 54,
}: {
  colorIndex: number;
  size?: number;
}) {
  const color = WOBBLE_COLORS[colorIndex % WOBBLE_COLORS.length];
  const isBlack = color.id === 'black';
  const isWhite = color.id === 'white';
  const cheekColor = isWhite ? '#FFB5C8' : isBlack ? '#FF8EC7' : color.highlight;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {/* Ground shadow */}
      <ellipse cx="32" cy="55" rx="17" ry="4" fill={PALETTE.deepNavy} opacity="0.16" />

      {/* Distinctive top silhouette */}
      {renderSilhouetteSvg(color.silhouette, color.primary, color.rim, color.highlight)}

      {/* Plump Wobble body */}
      <path
        d="M12 38 C12 24 20 16 32 16 C44 16 52 24 52 38 C52 48 45 53 32 53 C19 53 12 48 12 38 Z"
        fill={color.primary}
        stroke={PALETTE.deepNavy}
        strokeWidth="2.3"
      />

      {/* Glossy jelly highlight */}
      <ellipse
        cx="23"
        cy="24"
        rx="5"
        ry="2.6"
        transform="rotate(-24 23 24)"
        fill={color.highlight}
        opacity={isBlack ? 0.35 : 0.72}
      />

      {/* Rosy cheeks */}
      {!isBlack && (
        <>
          <ellipse cx="20.5" cy="40" rx="3.2" ry="1.8" fill={cheekColor} opacity="0.75" />
          <ellipse cx="43.5" cy="40" rx="3.2" ry="1.8" fill={cheekColor} opacity="0.75" />
        </>
      )}

      {/* Unique eyes */}
      {renderEyesSvg(colorIndex % WOBBLE_COLORS.length, isBlack)}
    </svg>
  );
}
