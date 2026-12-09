import { GAME_CONFIG, PALETTE, WOBBLE_COLORS } from '@wobble-wars/shared';
import { LobbyCharacterSelector } from '../components/LobbyCharacterSelector';
import { soundEngine } from '../game/audio/SoundEngine';
import { socketClient } from '../multiplayer/socketClient';
import { useGameStore } from '../store/useGameStore';

export function LobbyScreen() {
  const room = useGameStore((s) => s.room);
  const playerId = useGameStore((s) => s.playerId);
  const setInfo = useGameStore((s) => s.setInfo);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);

  if (!room) return null;

  const me = room.players.find((p) => p.id === playerId);
  const isHost = room.hostId === playerId;
  const canStart = isHost && room.players.length >= GAME_CONFIG.MIN_PLAYERS;
  const takenColors = new Set(
    room.players.filter((p) => p.id !== playerId).map((p) => p.colorIndex)
  );

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setInfo(`Room code ${room.code} copied!`);
    } catch {
      setInfo(`Room code: ${room.code}`);
    }
  };

  const shareInvite = async () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Wobble Wars room!',
          text: `Come battle in Wobble Wars! Room code: ${room.code}`,
          url,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setInfo('Invite link copied to clipboard!');
    } catch {
      setInfo(`Share link: ${url}`);
    }
  };

  const slots = Array.from({ length: GAME_CONFIG.MAX_PLAYERS }, (_, i) => room.players[i] ?? null);

  return (
    <div
      className="scrollable-panel"
      style={{
        width: '100%',
        height: '100%',
        background: `linear-gradient(160deg, ${PALETTE.warmCream} 0%, #E7E0FB 100%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '16px 16px 28px',
        gap: 14,
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          width: '100%',
          maxWidth: 860,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className="toy-btn toy-btn-cream"
          style={{ padding: '8px 16px', fontSize: 15 }}
          onClick={() => socketClient.leaveRoom()}
        >
          ← Leave Room
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: PALETTE.softWhite,
            border: `3px solid ${PALETTE.deepNavy}`,
            borderRadius: 18,
            padding: '6px 14px',
          }}
        >
          <span style={{ fontWeight: 800, fontSize: 13, opacity: 0.7 }}>ROOM CODE</span>
          <span
            className="font-display"
            style={{ fontSize: 24, letterSpacing: '0.16em', color: PALETTE.coral }}
          >
            {room.code}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="toy-btn toy-btn-butter"
            style={{ padding: '8px 14px', fontSize: 14 }}
            onClick={copyCode}
          >
            Copy Code
          </button>
          <button
            type="button"
            className="toy-btn toy-btn-teal"
            style={{ padding: '8px 14px', fontSize: 14 }}
            onClick={shareInvite}
          >
            Share Link
          </button>
          <button
            type="button"
            className="toy-btn toy-btn-cream"
            style={{ padding: '8px 12px', fontSize: 14 }}
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
          >
            ⚙
          </button>
        </div>
      </div>

      {/* Character Selection Showcase & Carousel */}
      {me && (
        <LobbyCharacterSelector
          selectedColorIndex={me.colorIndex}
          takenColorIndices={takenColors}
          onSelectColor={(idx) => socketClient.selectColor(idx)}
        />
      )}

      {/* Player Slots Grid */}
      <div
        className="toy-card"
        style={{
          width: '100%',
          maxWidth: 860,
          padding: 18,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: 10,
        }}
      >
        {slots.map((p, idx) => {
          if (!p) {
            return (
              <div
                key={`empty_${idx}`}
                style={{
                  border: '2px dashed rgba(37, 52, 73, 0.22)',
                  borderRadius: 16,
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  fontWeight: 700,
                  opacity: 0.45,
                  minHeight: 58,
                }}
              >
                Open Slot {idx + 1}
              </div>
            );
          }

          const colorDef = WOBBLE_COLORS[p.colorIndex % WOBBLE_COLORS.length];
          const isMe = p.id === playerId;
          return (
            <div
              key={p.id}
              style={{
                border: `3px solid ${isMe ? PALETTE.deepNavy : 'rgba(37, 52, 73, 0.25)'}`,
                background: isMe ? '#FFF7E8' : PALETTE.softWhite,
                borderRadius: 16,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                opacity: p.connected ? 1 : 0.55,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: colorDef.primary,
                    border: `2px solid ${PALETTE.deepNavy}`,
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 15,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {p.name} {isMe ? '(You)' : ''}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.7 }}>
                    {p.isHost ? '👑 Host' : p.connected ? colorDef.name : 'Reconnecting...'}
                  </div>
                </div>
              </div>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  padding: '4px 8px',
                  borderRadius: 10,
                  background: p.ready || p.isHost ? '#B4F3C3' : '#EFE9DC',
                  border: `2px solid ${PALETTE.deepNavy}`,
                  flexShrink: 0,
                }}
              >
                {p.isHost ? 'READY' : p.ready ? 'READY' : 'WAIT'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Bottom Controls */}
      <div
        style={{
          width: '100%',
          maxWidth: 860,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        {!isHost && me && (
          <button
            type="button"
            className={`toy-btn ${me.ready ? 'toy-btn-butter' : 'toy-btn-teal'}`}
            style={{ minWidth: 200, fontSize: 19 }}
            onClick={() => {
              soundEngine.unlock();
              socketClient.setReady(!me.ready);
            }}
          >
            {me.ready ? 'Cancel Ready' : 'Ready Up!'}
          </button>
        )}

        {isHost && (
          <button
            type="button"
            className="toy-btn toy-btn-coral"
            disabled={!canStart}
            style={{ minWidth: 240, fontSize: 20, padding: '14px 28px' }}
            onClick={() => {
              soundEngine.unlock();
              socketClient.startMatch();
            }}
          >
            {room.players.length < GAME_CONFIG.MIN_PLAYERS
              ? `Need ${GAME_CONFIG.MIN_PLAYERS}+ Players (${room.players.length}/${GAME_CONFIG.MIN_PLAYERS})`
              : `Start Match (${room.players.length} Players)`}
          </button>
        )}
      </div>
    </div>
  );
}
