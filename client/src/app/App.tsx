import { useEffect } from 'react';
import { OrientationOverlay } from '../components/OrientationOverlay';
import { SettingsModal } from '../components/SettingsModal';
import { ToastBanner } from '../components/ToastBanner';
import { GameplayScreen } from '../pages/GameplayScreen';
import { HomeScreen } from '../pages/HomeScreen';
import { HowToPlayScreen } from '../pages/HowToPlayScreen';
import { LobbyScreen } from '../pages/LobbyScreen';
import { ResultScreen } from '../pages/ResultScreen';
import { RoomMenuScreen } from '../pages/RoomMenuScreen';
import { useGameStore } from '../store/useGameStore';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const setScreen = useGameStore((s) => s.setScreen);

  // If opened with an invite ?room=XXXXXX link, jump straight to Room Menu
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) {
      setScreen('roomMenu');
    }
  }, [setScreen]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {screen === 'home' && <HomeScreen />}
      {screen === 'roomMenu' && <RoomMenuScreen />}
      {screen === 'lobby' && <LobbyScreen />}
      {screen === 'gameplay' && <GameplayScreen />}
      {screen === 'result' && <ResultScreen />}
      {screen === 'howToPlay' && <HowToPlayScreen />}

      <SettingsModal />
      <OrientationOverlay />
      <ToastBanner />
    </div>
  );
}
