import { PALETTE } from '@wobble-wars/shared';
import { soundEngine } from '../game/audio/SoundEngine';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore, type QualityPreset } from '../store/useSettingsStore';

export function SettingsModal() {
  const open = useGameStore((s) => s.settingsOpen);
  const setOpen = useGameStore((s) => s.setSettingsOpen);

  const musicEnabled = useSettingsStore((s) => s.musicEnabled);
  const sfxEnabled = useSettingsStore((s) => s.sfxEnabled);
  const volume = useSettingsStore((s) => s.volume);
  const quality = useSettingsStore((s) => s.quality);
  const resolvedQuality = useSettingsStore((s) => s.resolvedQuality);

  const setMusicEnabled = useSettingsStore((s) => s.setMusicEnabled);
  const setSfxEnabled = useSettingsStore((s) => s.setSfxEnabled);
  const setVolume = useSettingsStore((s) => s.setVolume);
  const setQuality = useSettingsStore((s) => s.setQuality);

  if (!open) return null;

  const qualityOptions: QualityPreset[] = ['auto', 'low', 'medium', 'high'];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(37, 52, 73, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={() => setOpen(false)}
    >
      <div
        className="toy-card animate-pop scrollable-panel"
        style={{ width: '100%', maxWidth: 420, maxHeight: '90vh', padding: 24 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 18,
          }}
        >
          <h2 className="font-display" style={{ margin: 0, fontSize: 26 }}>
            Settings
          </h2>
          <button
            type="button"
            className="toy-btn toy-btn-cream"
            style={{ padding: '6px 14px', fontSize: 15 }}
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Audio Toggles */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
            }}
          >
            <button
              type="button"
              className={`toy-btn ${musicEnabled ? 'toy-btn-teal' : 'toy-btn-cream'}`}
              onClick={() => {
                soundEngine.unlock();
                setMusicEnabled(!musicEnabled);
                soundEngine.syncVolumes();
              }}
            >
              Music: {musicEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className={`toy-btn ${sfxEnabled ? 'toy-btn-butter' : 'toy-btn-cream'}`}
              onClick={() => {
                soundEngine.unlock();
                setSfxEnabled(!sfxEnabled);
                soundEngine.syncVolumes();
              }}
            >
              SFX: {sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Volume Slider */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, marginBottom: 6 }}>
              <span>Master Volume</span>
              <span>{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => {
                soundEngine.unlock();
                setVolume(Number(e.target.value));
                soundEngine.syncVolumes();
              }}
              style={{ width: '100%', accentColor: PALETTE.coral, height: 24, cursor: 'pointer' }}
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, marginBottom: 8 }}>
              <span>Graphics Quality</span>
              <span style={{ opacity: 0.7, fontSize: 13 }}>
                Active: {resolvedQuality.toUpperCase()}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {qualityOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`toy-btn ${quality === opt ? 'toy-btn-lavender' : 'toy-btn-cream'}`}
                  style={{ padding: '8px 6px', fontSize: 14, textTransform: 'capitalize' }}
                  onClick={() => setQuality(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
