import { PALETTE, WOBBLE_COLORS } from '@wobble-wars/shared';

interface ColorPickerProps {
  selectedIndex: number;
  takenIndices?: Set<number>;
  onSelect: (index: number) => void;
  label?: string;
}

export function ColorPicker({
  selectedIndex,
  takenIndices,
  onSelect,
  label = 'Choose Wobble Color',
}: ColorPickerProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="font-display" style={{ fontSize: 16 }}>
          {label}
        </span>
        <span style={{ fontSize: 13, fontWeight: 800, opacity: 0.75 }}>
          {WOBBLE_COLORS[selectedIndex]?.name ?? 'Custom'}
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
          gap: 8,
        }}
      >
        {WOBBLE_COLORS.map((color, idx) => {
          const isSelected = idx === selectedIndex;
          const isTaken = Boolean(takenIndices?.has(idx) && !isSelected);
          return (
            <button
              key={color.id}
              type="button"
              disabled={isTaken}
              title={isTaken ? `${color.name} (Taken)` : color.name}
              aria-label={`Select ${color.name}`}
              onClick={() => onSelect(idx)}
              style={{
                height: 38,
                borderRadius: 12,
                border: isSelected
                  ? `3px solid ${PALETTE.deepNavy}`
                  : '2px solid rgba(37, 52, 73, 0.35)',
                background: color.primary,
                cursor: isTaken ? 'not-allowed' : 'pointer',
                opacity: isTaken ? 0.35 : 1,
                boxShadow: isSelected ? `0 3px 0 ${PALETTE.deepNavy}` : 'none',
                transform: isSelected ? 'translateY(-2px) scale(1.04)' : 'none',
                transition: 'transform 90ms ease, box-shadow 90ms ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: color.id === 'black' ? PALETTE.softWhite : PALETTE.deepNavy,
                fontWeight: 900,
                fontSize: 15,
              }}
            >
              {isSelected ? '✓' : isTaken ? '×' : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
}
