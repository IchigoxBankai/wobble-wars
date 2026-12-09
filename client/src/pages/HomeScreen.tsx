import { PALETTE } from '@wobble-wars/shared';
import { HomeShowcase } from '../components/HomeShowcase';
import { Logo } from '../components/Logo';
import { soundEngine } from '../game/audio/SoundEngine';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';

export function HomeScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const sfxEnabled = useSettingsStore((s) => s.sfxEnabled);
  const musicEnabled = useSettingsStore((s) => s.musicEnabled);
  const setSfxEnabled = useSettingsStore((s) => s.setSfxEnabled);
  const setMusicEnabled = useSettingsStore((s) => s.setMusicEnabled);

  const soundOn = sfxEnabled || musicEnabled;

  const toggleSound = () => {
    soundEngine.unlock();
    const next = !soundOn;
    setSfxEnabled(next);
    setMusicEnabled(next);
    soundEngine.syncVolumes();
  };

  return (
    <div
      className="scrollable-panel"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: `radial-gradient(circle at 50% 25%, #FFF9EE 0%, ${PALETTE.warmCream} 55%, #BEEAE6 100%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 'clamp(10px, 2.4vh, 32px) max(16px, env(safe-area-inset-left)) clamp(10px, 2vh, 24px) max(16px, env(safe-area-inset-right))',
      }}
    >
      {/* Top-right Sound & Settings */}
      <div style={{ width: '100%', maxWidth: 960, display: 'flex', justifyContent: 'flex-end', gap: 10, zIndex: 2 }}>
        <button
          type="button"
          className="toy-btn toy-btn-cream"
          style={{ padding: '9px 14px', fontSize: 15 }}
          onClick={toggleSound}
          aria-label="Toggle Sound"
        >
          {soundOn ? '🔊 Sound On' : '🔇 Muted'}
        </button>
        <button
          type="button"
          className="toy-btn toy-btn-butter"
          style={{ padding: '9px 14px', fontSize: 15 }}
          onClick={() => {
            soundEngine.unlock();
            setSettingsOpen(true);
          }}
        >
          ⚙ Settings
        </button>
      </div>

      {/* Center Stage: Logo + Live 3D Wobbles */}
      <div
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 760,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          minHeight: 0,
        }}
      >
        <Logo size="lg" />

        <HomeShowcase />

        {/* Action Buttons */}
        <div className="home-actions">
          <button
            type="button"
            className="toy-btn toy-btn-coral home-primary-btn"
            onClick={() => {
              soundEngine.unlock();
              setScreen('roomMenu');
            }}
          >
            Play with Friends
          </button>
          <button
            type="button"
            className="toy-btn toy-btn-teal home-secondary-btn"
            onClick={() => {
              soundEngine.unlock();
              setScreen('howToPlay');
            }}
          >
            How to Play
          </button>
        </div>
      </div>

      <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.65 }}>
        2–8 Players • Private Rooms • Cross-Platform Web Physics
      </div>
    </div>
  );
}
