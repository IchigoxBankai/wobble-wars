import { Canvas } from '@react-three/fiber';
import { PALETTE, WOBBLE_COLORS } from '@wobble-wars/shared';
import { soundEngine } from '../game/audio/SoundEngine';
import { ShowcaseWobble } from '../game/characters/WobbleMesh';
import { socketClient } from '../multiplayer/socketClient';
import { useGameStore } from '../store/useGameStore';

export function ResultScreen() {
  const room = useGameStore((s) => s.room);
  const playerId = useGameStore((s) => s.playerId);
  const matchResult = useGameStore((s) => s.matchResult);

  if (!matchResult || !room) return null;

  const isHost = room.hostId === playerId;
  const winnerRanking = matchResult.rankings.find((r) => r.playerId === matchResult.winnerId);

  return (
    <div
      className="scrollable-panel"
      style={{
        width: '100%',
        height: '100%',
        background: `radial-gradient(circle at 50% 20%, #FFF9EE 0%, ${PALETTE.warmCream} 55%, #DFD5FB 100%)`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '18px 16px 32px',
        gap: 14,
      }}
    >
      <div className="animate-pop" style={{ textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-block',
            background: PALETTE.butterYellow,
            border: `3px solid ${PALETTE.deepNavy}`,
            borderRadius: 99,
            padding: '4px 16px',
            fontWeight: 800,
            fontSize: 13,
            marginBottom: 8,
          }}
        >
          MATCH COMPLETE • {(matchResult.durationMs / 1000).toFixed(1)}s
        </div>
        <h1
          className="font-display"
          style={{
            margin: 0,
            fontSize: 'clamp(30px, 6vw, 48px)',
            color: PALETTE.coral,
            WebkitTextStroke: '5px #253449',
            paintOrder: 'stroke fill',
            textShadow: '0 4px 0 #253449',
          }}
        >
          {matchResult.isDraw
            ? "It's a Draw!"
            : `${matchResult.winnerName ?? 'Winner'} Wins!`}
        </h1>
      </div>

      {/* Winner 3D Podium Showcase */}
      <div
        className="toy-card"
        style={{
          width: '100%',
          maxWidth: 520,
          height: 170,
          overflow: 'hidden',
          background: 'linear-gradient(180deg, #CCF3EF 0%, #FFF3DF 100%)',
        }}
      >
        <Canvas camera={{ fov: 35, position: [0, 2.0, 5.2] }} dpr={[1, 1.5]}>
          <ambientLight intensity={0.95} color={PALETTE.warmCream} />
          <directionalLight position={[4, 7, 5]} intensity={1.15} />
          {winnerRanking ? (
            <ShowcaseWobble
              colorIndex={winnerRanking.colorIndex}
              position={[0, -0.1, 0]}
              scale={1.18}
              phase={0}
            />
          ) : (
            <>
              <ShowcaseWobble colorIndex={0} position={[-1.0, -0.15, 0]} scale={0.95} phase={0} />
              <ShowcaseWobble colorIndex={1} position={[1.0, -0.15, 0]} scale={0.95} phase={1.5} />
            </>
          )}
          <mesh position={[0, -1.05, 0]}>
            <cylinderGeometry args={[2.4, 2.0, 0.7, 36]} />
            <meshStandardMaterial color={PALETTE.butterYellow} roughness={0.45} />
          </mesh>
        </Canvas>
      </div>

      {/* Rankings */}
      <div
        className="toy-card"
        style={{
          width: '100%',
          maxWidth: 520,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div className="font-display" style={{ fontSize: 18, marginBottom: 4 }}>
          Final Rankings
        </div>
        {matchResult.rankings.map((r) => {
          const colorDef = WOBBLE_COLORS[r.colorIndex % WOBBLE_COLORS.length];
          const isMe = r.playerId === playerId;
          return (
            <div
              key={r.playerId}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 12px',
                borderRadius: 14,
                background: r.rank === 1 ? '#FFF4CC' : isMe ? '#EAFBF9' : PALETTE.softWhite,
                border: `2px solid ${isMe ? PALETTE.deepNavy : 'rgba(37, 52, 73, 0.16)'}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="font-display" style={{ fontSize: 18, width: 28 }}>
                  {r.rank === 1 ? '🏆' : `#${r.rank}`}
                </span>
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: '50%',
                    background: colorDef.primary,
                    border: `2px solid ${PALETTE.deepNavy}`,
                  }}
                />
                <span style={{ fontWeight: 800 }}>
                  {r.name} {isMe ? '(You)' : ''}
                </span>
              </div>
              <span style={{ fontSize: 13, fontWeight: 800, opacity: 0.7 }}>
                {(r.survivedMs / 1000).toFixed(1)}s
              </span>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: 10,
        }}
      >
        {isHost ? (
          <>
            <button
              type="button"
              className="toy-btn toy-btn-coral"
              style={{ flex: 1, minWidth: 160, fontSize: 19 }}
              onClick={() => {
                soundEngine.unlock();
                socketClient.requestRematch();
              }}
            >
              Rematch!
            </button>
            <button
              type="button"
              className="toy-btn toy-btn-teal"
              style={{ flex: 1, minWidth: 160 }}
              onClick={() => {
                soundEngine.unlock();
                socketClient.returnToLobby();
              }}
            >
              Return to Lobby
            </button>
          </>
        ) : (
          <div
            style={{
              padding: '10px 18px',
              borderRadius: 14,
              background: PALETTE.softWhite,
              border: `2px solid ${PALETTE.deepNavy}`,
              fontWeight: 800,
              fontSize: 15,
            }}
          >
            Waiting for host to start a rematch or return to lobby...
          </div>
        )}

        <button
          type="button"
          className="toy-btn toy-btn-cream"
          onClick={() => socketClient.leaveRoom()}
        >
          Leave Room
        </button>
      </div>
    </div>
  );
}
