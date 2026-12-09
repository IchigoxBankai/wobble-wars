export type RoomStatus = 'waiting' | 'countdown' | 'playing' | 'finished';

export type ArenaEventType =
  | 'GIANT_BALL'
  | 'SLIPPERY_FLOOR'
  | 'WIND_BLAST'
  | 'BOUNCE_ZONE'
  | 'PLATFORM_SHRINK';

export type PowerupType =
  | 'GIANT'
  | 'TINY'
  | 'SPEED'
  | 'BOMB'
  | 'SHIELD'
  | 'SUPER_DASH';

export interface ArenaPowerup {
  id: string;
  type: PowerupType;
  x: number;
  z: number;
}

export interface BombExplosionEvent {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface PlayerInfo {
  id: string;
  name: string;
  colorIndex: number;
  color: string;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
}

export interface PlayerSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  alive: boolean;
  dashCharge: number; // 0 to 1
  dashCooldown: number; // 0 to 1 (1 = just dashed, 0 = ready)
  eliminatedAt: number | null;
  lastInputSeq: number;
  scale: number;
  activePowerup: PowerupType | null;
  powerupRemainingMs: number;
  bombFuseProgress: number; // 0 to 1 while bomb is armed
}

export interface RoomState {
  id: string;
  code: string;
  hostId: string;
  players: PlayerInfo[];
  status: RoomStatus;
  createdAt: number;
  currentMatchId: string | null;
}

export interface GiantBallSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  radius: number;
}

export interface BounceZoneData {
  x: number;
  z: number;
  radius: number;
}

export interface WindBlastData {
  dirX: number;
  dirZ: number;
  strength: number;
}

export interface ActiveEventState {
  id: string;
  type: ArenaEventType;
  phase: 'warning' | 'active';
  remainingMs: number;
  totalMs: number;
  label: string;
  description: string;
  bounceZone?: BounceZoneData;
  windBlast?: WindBlastData;
  targetRadius?: number;
}

export interface CollisionImpactEvent {
  x: number;
  y: number;
  z: number;
  intensity: number; // 0 to 1
  aId: string;
  bId: string;
}

export interface GameSnapshot {
  seq: number;
  serverTime: number;
  matchId: string;
  status: 'countdown' | 'playing' | 'finished';
  countdownRemainingMs: number;
  elapsedMs: number;
  arenaRadius: number;
  finalShowdown: boolean;
  players: PlayerSnapshot[];
  events: ActiveEventState[];
  giantBall: GiantBallSnapshot | null;
  powerups: ArenaPowerup[];
  recentImpacts?: CollisionImpactEvent[];
  recentExplosions?: BombExplosionEvent[];
}

export interface PlayerRanking {
  playerId: string;
  name: string;
  colorIndex: number;
  color: string;
  rank: number;
  survivedMs: number;
  eliminatedAt: number | null;
}

export interface MatchResult {
  matchId: string;
  roomId: string;
  winnerId: string | null;
  winnerName: string | null;
  isDraw: boolean;
  rankings: PlayerRanking[];
  durationMs: number;
}
