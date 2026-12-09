import { useEffect } from 'react';
import { PALETTE } from '@wobble-wars/shared';
import { useGameStore } from '../store/useGameStore';

export function ToastBanner() {
  const errorMessage = useGameStore((s) => s.errorMessage);
  const infoMessage = useGameStore((s) => s.infoMessage);
  const setError = useGameStore((s) => s.setError);
  const setInfo = useGameStore((s) => s.setInfo);

  useEffect(() => {
    if (!errorMessage) return;
    const t = setTimeout(() => setError(null), 4200);
    return () => clearTimeout(t);
  }, [errorMessage, setError]);

  useEffect(() => {
    if (!infoMessage) return;
    const t = setTimeout(() => setInfo(null), 3000);
    return () => clearTimeout(t);
  }, [infoMessage, setInfo]);

  const activeMsg = errorMessage ?? infoMessage;
  if (!activeMsg) return null;
  const isError = Boolean(errorMessage);

  return (
    <div
      style={{
        position: 'fixed',
        top: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 70,
        maxWidth: '90vw',
      }}
    >
      <div
        className="animate-pop"
        onClick={() => (isError ? setError(null) : setInfo(null))}
        style={{
          background: isError ? PALETTE.coral : PALETTE.oceanTeal,
          color: isError ? PALETTE.softWhite : PALETTE.deepNavy,
          border: `3px solid ${PALETTE.deepNavy}`,
          borderRadius: 16,
          padding: '10px 18px',
          fontWeight: 800,
          fontSize: 15,
          boxShadow: '0 6px 0 rgba(37, 52, 73, 0.25)',
          cursor: 'pointer',
        }}
      >
        {activeMsg}
      </div>
    </div>
  );
}
