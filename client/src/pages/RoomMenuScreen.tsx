import { useEffect, useState } from 'react';
import { GAME_CONFIG, PALETTE } from '@wobble-wars/shared';
import { ColorPicker } from '../components/ColorPicker';
import { Logo } from '../components/Logo';
import { soundEngine } from '../game/audio/SoundEngine';
import { socketClient } from '../multiplayer/socketClient';
import { useGameStore } from '../store/useGameStore';
import { useSettingsStore } from '../store/useSettingsStore';

export function RoomMenuScreen() {
  const setScreen = useGameStore((s) => s.setScreen);
  const setError = useGameStore((s) => s.setError);
  const connectionStatus = useGameStore((s) => s.connectionStatus);

  const savedName = useSettingsStore((s) => s.playerName);
  const setSavedName = useSettingsStore((s) => s.setPlayerName);
  const preferredColorIndex = useSettingsStore((s) => s.preferredColorIndex);
  const setPreferredColorIndex = useSettingsStore((s) => s.setPreferredColorIndex);

  const [nameInput, setNameInput] = useState(savedName || '');
  const [roomCodeInput, setRoomCodeInput] = useState('');

  useEffect(() => {
    socketClient.connect();
    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get('room');
    if (inviteCode) {
      setRoomCodeInput(inviteCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, GAME_CONFIG.ROOM_CODE_LENGTH));
    }
  }, []);

  const ensureValidName = (): string | null => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setError('Enter a cute nickname first!');
      return null;
    }
    setSavedName(trimmed);
    return trimmed;
  };

  const handleCreate = () => {
    soundEngine.unlock();
    const name = ensureValidName();
    if (!name) return;
    socketClient.createRoom(name);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    const name = ensureValidName();
    if (!name) return;
    const code = roomCodeInput.trim().toUpperCase();
    if (code.length !== GAME_CONFIG.ROOM_CODE_LENGTH) {
      setError(`Enter a ${GAME_CONFIG.ROOM_CODE_LENGTH}-character room code.`);
      return;
    }
    socketClient.joinRoom(code, name);
  };

  return (
    <div
      className="scrollable-panel"
      style={{
        width: '100%',
        height: '100%',
        background: `linear-gradient(160deg, ${PALETTE.warmCream} 0%, #DDF5F2 100%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '20px 16px 32px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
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
        <Logo size="sm" />
        <div
          style={{
            fontSize: 12,
            fontWeight: 800,
            padding: '5px 10px',
            borderRadius: 99,
            border: `2px solid ${PALETTE.deepNavy}`,
            background:
              connectionStatus === 'connected'
                ? '#B4F3C3'
                : connectionStatus === 'connecting'
                ? PALETTE.butterYellow
                : '#FFC2C2',
          }}
        >
          {connectionStatus === 'connected'
            ? '● Online'
            : connectionStatus === 'connecting'
            ? '● Connecting'
            : '● Offline'}
        </div>
      </div>

      <div className="toy-card animate-pop" style={{ width: '100%', maxWidth: 460, padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div>
          <label
            htmlFor="nickname-input"
            className="font-display"
            style={{ display: 'block', fontSize: 18, marginBottom: 6 }}
          >
            Your Nickname
          </label>
          <input
            id="nickname-input"
            className="toy-input"
            maxLength={GAME_CONFIG.MAX_PLAYER_NAME_LENGTH}
            placeholder="e.g. JellyBean"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
          />
        </div>

        <ColorPicker
          selectedIndex={preferredColorIndex}
          onSelect={(idx) => {
            soundEngine.unlock();
            setPreferredColorIndex(idx);
          }}
        />

        <div style={{ height: 2, background: 'rgba(37, 52, 73, 0.1)' }} />

        <button
          type="button"
          className="toy-btn toy-btn-coral"
          style={{ width: '100%', padding: '14px 20px', fontSize: 19 }}
          onClick={handleCreate}
        >
          Create Private Room
        </button>

        <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label
            htmlFor="room-code-input"
            className="font-display"
            style={{ fontSize: 17 }}
          >
            Or Join with Room Code
          </label>
          <div style={{ display: 'flex', gap: 10 }}>
            <input
              id="room-code-input"
              className="toy-input"
              maxLength={GAME_CONFIG.ROOM_CODE_LENGTH}
              placeholder="ABC123"
              value={roomCodeInput}
              onChange={(e) =>
                setRoomCodeInput(
                  e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, GAME_CONFIG.ROOM_CODE_LENGTH)
                )
              }
              style={{
                textAlign: 'center',
                letterSpacing: '0.2em',
                fontFamily: 'var(--font-display)',
                fontSize: 20,
              }}
            />
            <button
              type="submit"
              className="toy-btn toy-btn-teal"
              style={{ minWidth: 112 }}
            >
              Join
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
