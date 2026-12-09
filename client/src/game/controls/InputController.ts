import { GAME_CONFIG } from '@wobble-wars/shared';
import { socketClient } from '../../multiplayer/socketClient';
import { vibrateDash } from '../../utils/haptics';
import { soundEngine } from '../audio/SoundEngine';
import { gameRuntime } from '../physics/gameRuntime';

class InputController {
  private keysDown = new Set<string>();
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private seq = 0;
  private sendTimer: ReturnType<typeof setInterval> | null = null;
  private active = false;
  private dashCharging = false;
  private dashChargeStartedAt = 0;
  private lastSentX = 0;
  private lastSentZ = 0;

  public attach(): void {
    if (this.active) return;
    this.active = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.sendTimer = setInterval(() => {
      this.flushInput(false);
    }, 33); // 30Hz input stream
  }

  public detach(): void {
    if (!this.active) return;
    this.active = false;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);

    if (this.sendTimer) {
      clearInterval(this.sendTimer);
      this.sendTimer = null;
    }

    this.resetAll();
  }

  public setTouchMove(x: number, z: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveZ = Math.max(-1, Math.min(1, z));
    this.syncRuntimeInput();
  }

  public startDash(): void {
    if (this.dashCharging) return;
    soundEngine.unlock();
    this.dashCharging = true;
    this.dashChargeStartedAt = performance.now();
    gameRuntime.localInput.charging = true;
    soundEngine.playDashCharge();
    socketClient.sendDashCharge();
  }

  public releaseDash(): void {
    if (!this.dashCharging) return;
    this.dashCharging = false;
    gameRuntime.localInput.charging = false;

    const held = Math.max(0, performance.now() - this.dashChargeStartedAt);
    const ratio = Math.max(
      GAME_CONFIG.DASH_MIN_CHARGE_RATIO,
      Math.min(1, held / GAME_CONFIG.DASH_MAX_CHARGE_MS)
    );
    soundEngine.playDashRelease(ratio);
    vibrateDash(ratio);
    socketClient.sendDashRelease();
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;
    soundEngine.unlock();

    if (code === 'Space') {
      this.startDash();
      return;
    }

    this.keysDown.add(code);
    this.syncRuntimeInput();
    this.flushInput(true);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Space') {
      this.releaseDash();
      return;
    }
    this.keysDown.delete(code);
    this.syncRuntimeInput();
    this.flushInput(true);
  };

  private handleBlur = () => {
    this.resetAll();
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.resetAll();
    }
  };

  private resetAll(): void {
    this.keysDown.clear();
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    if (this.dashCharging) {
      this.releaseDash();
    }
    this.syncRuntimeInput();
    this.flushInput(true);
  }

  private computeCombinedMove(): { x: number; z: number } {
    let kx = 0;
    let kz = 0;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) kx -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) kx += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) kz -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) kz += 1;

    const x = Math.abs(this.touchMoveX) > 0.04 ? this.touchMoveX : kx;
    const z = Math.abs(this.touchMoveZ) > 0.04 ? this.touchMoveZ : kz;
    const mag = Math.hypot(x, z);
    if (mag > 1) {
      return { x: x / mag, z: z / mag };
    }
    return { x, z };
  }

  private syncRuntimeInput(): void {
    const { x, z } = this.computeCombinedMove();
    gameRuntime.localInput.moveX = x;
    gameRuntime.localInput.moveZ = z;
  }

  private flushInput(force: boolean): void {
    const { x, z } = this.computeCombinedMove();
    const changed = Math.abs(x - this.lastSentX) > 0.02 || Math.abs(z - this.lastSentZ) > 0.02;
    const moving = Math.hypot(x, z) > 0.04;

    if (force || changed || moving) {
      this.seq += 1;
      gameRuntime.localInput.seq = this.seq;
      this.lastSentX = x;
      this.lastSentZ = z;
      socketClient.sendInput(this.seq, Math.round(x * 100) / 100, Math.round(z * 100) / 100);
      if (moving) {
        soundEngine.playMoveBlip();
      }
    }
  }
}

export const inputController = new InputController();
