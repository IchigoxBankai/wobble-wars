export function vibrateTap(ms = 18): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

export function vibrateDash(chargeRatio: number): void {
  const duration = Math.round(18 + chargeRatio * 28);
  vibrateTap(duration);
}

export function vibrateEliminated(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([45, 35, 85]);
    } catch {
      // Ignore
    }
  }
}
