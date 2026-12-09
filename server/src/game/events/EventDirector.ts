import {
  GAME_CONFIG,
  type ActiveEventState,
  type ArenaEventType,
} from '@wobble-wars/shared';
import { generateId } from '../../utils/id.js';
import type { PhysicsWorld } from '../physics/PhysicsWorld.js';

export interface ArenaEventDefinition {
  type: ArenaEventType;
  label: string;
  description: string;
  warningMs: number;
  activeMs: number;
  canRun?: (physics: PhysicsWorld) => boolean;
  createData: (physics: PhysicsWorld) => Partial<ActiveEventState>;
  onStart: (physics: PhysicsWorld, state: ActiveEventState) => void;
  onTick?: (dt: number, physics: PhysicsWorld, state: ActiveEventState) => void;
  onEnd: (physics: PhysicsWorld, state: ActiveEventState) => void;
}

export interface EventDirectorCallbacks {
  onEventWarning: (event: ActiveEventState) => void;
  onEventStarted: (event: ActiveEventState) => void;
  onEventEnded: (event: ActiveEventState) => void;
}

const EVENT_DEFINITIONS: Record<ArenaEventType, ArenaEventDefinition> = {
  GIANT_BALL: {
    type: 'GIANT_BALL',
    label: 'GIANT BOUNCY BALL!',
    description: 'Watch out for the rolling giant ball!',
    warningMs: GAME_CONFIG.EVENT_WARNING_MS,
    activeMs: 11000,
    createData: () => ({}),
    onStart: (physics) => {
      physics.spawnGiantBall();
    },
    onEnd: (physics) => {
      physics.despawnGiantBall();
    },
  },
  SLIPPERY_FLOOR: {
    type: 'SLIPPERY_FLOOR',
    label: 'SLIPPERY JELLY FLOOR!',
    description: 'Low traction — mind your momentum!',
    warningMs: GAME_CONFIG.EVENT_WARNING_MS,
    activeMs: 9500,
    createData: () => ({}),
    onStart: (physics) => {
      physics.setSlippery(true);
    },
    onEnd: (physics) => {
      physics.setSlippery(false);
    },
  },
  WIND_BLAST: {
    type: 'WIND_BLAST',
    label: 'MEGA WIND BLAST!',
    description: 'Lean against the gust!',
    warningMs: GAME_CONFIG.EVENT_WARNING_MS,
    activeMs: 8000,
    createData: () => {
      const angle = Math.random() * Math.PI * 2;
      return {
        windBlast: {
          dirX: Math.round(Math.cos(angle) * 1000) / 1000,
          dirZ: Math.round(Math.sin(angle) * 1000) / 1000,
          strength: 12.5,
        },
      };
    },
    onStart: (physics, state) => {
      if (state.windBlast) {
        physics.setWindBlast(state.windBlast);
      }
    },
    onEnd: (physics) => {
      physics.setWindBlast(null);
    },
  },
  BOUNCE_ZONE: {
    type: 'BOUNCE_ZONE',
    label: 'SUPER BOUNCE ZONE!',
    description: 'Stepping inside launches you skyward!',
    warningMs: GAME_CONFIG.EVENT_WARNING_MS,
    activeMs: 10000,
    createData: (physics) => {
      const safeDist = Math.max(0.5, physics.getArenaRadius() * 0.42);
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * safeDist;
      return {
        bounceZone: {
          x: Math.round(Math.cos(angle) * dist * 100) / 100,
          z: Math.round(Math.sin(angle) * dist * 100) / 100,
          radius: 2.35,
        },
      };
    },
    onStart: (physics, state) => {
      if (state.bounceZone) {
        physics.setBounceZone(state.bounceZone);
      }
    },
    onEnd: (physics) => {
      physics.setBounceZone(null);
    },
  },
  PLATFORM_SHRINK: {
    type: 'PLATFORM_SHRINK',
    label: 'ARENA SHRINKING!',
    description: 'Move toward the center!',
    warningMs: GAME_CONFIG.EVENT_WARNING_MS,
    activeMs: 7000,
    canRun: (physics) => physics.getArenaRadius() > GAME_CONFIG.ARENA_MIN_RADIUS + 1.2,
    createData: (physics) => {
      const current = physics.getArenaRadius();
      const targetRadius = Math.max(GAME_CONFIG.ARENA_MIN_RADIUS, current - 2.0);
      return { targetRadius: Math.round(targetRadius * 100) / 100 };
    },
    onStart: () => {
      // Shrinking happens gradually in onTick
    },
    onTick: (dt, physics, state) => {
      const target = state.targetRadius ?? GAME_CONFIG.ARENA_MIN_RADIUS;
      const current = physics.getArenaRadius();
      if (current > target) {
        const rate = 2.0 / 7.0; // ~0.285 units/sec
        physics.setArenaRadius(Math.max(target, current - rate * dt));
      }
    },
    onEnd: () => {
      // Shrunk radius persists for the match
    },
  },
};

export class EventDirector {
  private readonly registry: Map<ArenaEventType, ArenaEventDefinition>;
  private activeEvent: { def: ArenaEventDefinition; state: ActiveEventState } | null = null;
  private nextEventAtMs: number = GAME_CONFIG.EVENT_FIRST_DELAY_MS;
  private lastEventType: ArenaEventType | null = null;

  constructor(private readonly callbacks: EventDirectorCallbacks) {
    this.registry = new Map(
      Object.entries(EVENT_DEFINITIONS) as Array<[ArenaEventType, ArenaEventDefinition]>
    );
  }

  public registerEvent(definition: ArenaEventDefinition): void {
    this.registry.set(definition.type, definition);
  }

  public update(dtMs: number, elapsedMs: number, physics: PhysicsWorld): void {
    if (this.activeEvent) {
      const current = this.activeEvent;
      current.state.remainingMs = Math.max(0, current.state.remainingMs - dtMs);

      if (current.state.phase === 'warning') {
        if (current.state.remainingMs <= 0) {
          current.state.phase = 'active';
          current.state.totalMs = current.def.activeMs;
          current.state.remainingMs = current.def.activeMs;
          current.def.onStart(physics, current.state);
          this.callbacks.onEventStarted({ ...current.state });
        }
      } else {
        current.def.onTick?.(dtMs / 1000, physics, current.state);
        if (current.state.remainingMs <= 0) {
          current.def.onEnd(physics, current.state);
          const finishedState = { ...current.state };
          this.activeEvent = null;
          this.nextEventAtMs = elapsedMs + GAME_CONFIG.EVENT_COOLDOWN_MS;
          this.callbacks.onEventEnded(finishedState);
        }
      }
      return;
    }

    if (elapsedMs >= this.nextEventAtMs) {
      this.triggerRandomEvent(physics);
    }
  }

  public triggerRandomEvent(physics: PhysicsWorld, forcedType?: ArenaEventType): ActiveEventState | null {
    if (this.activeEvent) return null;

    let candidates = Array.from(this.registry.values()).filter(
      (def) => !def.canRun || def.canRun(physics)
    );
    if (candidates.length > 1 && this.lastEventType) {
      candidates = candidates.filter((def) => def.type !== this.lastEventType);
    }
    if (candidates.length === 0) return null;

    const chosen = forcedType
      ? this.registry.get(forcedType) ?? candidates[0]
      : candidates[Math.floor(Math.random() * candidates.length)];

    const extra = chosen.createData(physics);
    const state: ActiveEventState = {
      id: generateId('evt'),
      type: chosen.type,
      phase: 'warning',
      remainingMs: chosen.warningMs,
      totalMs: chosen.warningMs,
      label: chosen.label,
      description: chosen.description,
      ...extra,
    };

    this.lastEventType = chosen.type;
    this.activeEvent = { def: chosen, state };
    this.callbacks.onEventWarning({ ...state });
    return { ...state };
  }

  public getActiveEvents(): ActiveEventState[] {
    if (!this.activeEvent) return [];
    return [{ ...this.activeEvent.state }];
  }

  public cleanup(physics: PhysicsWorld): void {
    if (this.activeEvent) {
      if (this.activeEvent.state.phase === 'active') {
        this.activeEvent.def.onEnd(physics, this.activeEvent.state);
      }
      this.activeEvent = null;
    }
  }
}
