/**
 * Mutable per-frame input container shared between TouchControls, keyboard/mouse listeners,
 * and GameCanvas's Three.js loop without causing React re-renders.
 */
export interface PlayerInputState {
  moveX: number; // -1..1 from touch joystick (right positive)
  moveY: number; // -1..1 from touch joystick (forward positive)
  isJoystickActive: boolean;
  lookDeltaX: number; // accumulated raw px delta since last frame
  lookDeltaY: number; // accumulated raw px delta since last frame
  lookSource: 'mouse' | 'touch';
  zoomDelta: number; // accumulated distance delta (+ zooms out, - zooms in)
  pointerLocked: boolean;
  isDraggingLook: boolean;
}

class InputController {
  public readonly state: PlayerInputState = {
    moveX: 0,
    moveY: 0,
    isJoystickActive: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
    lookSource: 'mouse',
    zoomDelta: 0,
    pointerLocked: false,
    isDraggingLook: false,
  };

  public setTouchMove(x: number, y: number, active: boolean): void {
    this.state.moveX = x;
    this.state.moveY = y;
    this.state.isJoystickActive = active;
  }

  public addLookDelta(dx: number, dy: number, source: 'mouse' | 'touch'): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    // Clamp runaway spikes on pointer-lock re-entry
    const clampedX = Math.max(-180, Math.min(180, dx));
    const clampedY = Math.max(-180, Math.min(180, dy));
    this.state.lookDeltaX += clampedX;
    this.state.lookDeltaY += clampedY;
    this.state.lookSource = source;
  }

  public addZoomDelta(delta: number): void {
    if (!Number.isFinite(delta)) return;
    this.state.zoomDelta += Math.max(-6, Math.min(6, delta));
  }

  public consumeLook(): { dx: number; dy: number; source: 'mouse' | 'touch' } {
    const out = {
      dx: this.state.lookDeltaX,
      dy: this.state.lookDeltaY,
      source: this.state.lookSource,
    };
    this.state.lookDeltaX = 0;
    this.state.lookDeltaY = 0;
    return out;
  }

  public consumeZoom(): number {
    const z = this.state.zoomDelta;
    this.state.zoomDelta = 0;
    return z;
  }

  public resetTransient(): void {
    this.state.moveX = 0;
    this.state.moveY = 0;
    this.state.isJoystickActive = false;
    this.state.lookDeltaX = 0;
    this.state.lookDeltaY = 0;
    this.state.zoomDelta = 0;
    this.state.isDraggingLook = false;
  }
}

export const inputController = new InputController();
