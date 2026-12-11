import {
  PLAYER_MAX_Y,
  PLAYER_MIN_Y,
  TOUCH_DRAG_SENSITIVITY,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from './constants';

export interface InputSnapshot {
  moveX: number; // -1..1
  moveY: number; // -1..1
  dragDeltaX: number;
  dragDeltaY: number;
  tapTarget: { x: number; y: number } | null;
  fireHeld: boolean;
}

const TAP_MAX_TRAVEL_PX = 14;
const TAP_TOUCH_OFFSET_Y = 34;

export class GameInputController {
  private keys = new Set<string>();
  private pointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragDeltaX = 0;
  private dragDeltaY = 0;
  private totalDragDistance = 0;
  private tapTarget: { x: number; y: number } | null = null;
  private externalFireHeld = false;
  private active = false;
  private canvas: HTMLCanvasElement;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.active) return;
    if (
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'Space'
    ) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
        e.preventDefault();
      }
    }
    if (
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'KeyA' ||
      e.code === 'KeyD' ||
      e.code === 'KeyW' ||
      e.code === 'KeyS'
    ) {
      this.tapTarget = null;
    }
    this.keys.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onWindowBlur = (): void => {
    this.reset();
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (!this.active || this.pointerId !== null) return;
    const pos = this.toVirtualCoords(e);
    if (!pos) return;
    this.pointerId = e.pointerId;
    this.lastPointerX = pos.x;
    this.lastPointerY = pos.y;
    this.totalDragDistance = 0;
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    const pos = this.toVirtualCoords(e);
    if (!pos) return;
    const rawDx = pos.x - this.lastPointerX;
    const rawDy = pos.y - this.lastPointerY;
    this.lastPointerX = pos.x;
    this.lastPointerY = pos.y;

    const stepDist = Math.hypot(rawDx, rawDy);
    this.totalDragDistance += stepDist;

    if (this.totalDragDistance >= 4) {
      this.tapTarget = null;
      const sensitivity = e.pointerType === 'touch' ? TOUCH_DRAG_SENSITIVITY : 1;
      this.dragDeltaX += rawDx * sensitivity;
      this.dragDeltaY += rawDy * sensitivity;
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    const pos = this.toVirtualCoords(e);
    // Quick tap without dragging -> glide plane smoothly to the tapped point (kid-friendly for TK!)
    if (this.active && pos && this.totalDragDistance < TAP_MAX_TRAVEL_PX) {
      const offsetY = e.pointerType === 'touch' ? TAP_TOUCH_OFFSET_Y : 0;
      this.tapTarget = {
        x: Math.max(30, Math.min(VIRTUAL_WIDTH - 30, pos.x)),
        y: Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, pos.y - offsetY)),
      };
    }
    this.pointerId = null;
    this.totalDragDistance = 0;
  };

  private readonly onPointerCancel = (e: PointerEvent): void => {
    if (this.pointerId !== e.pointerId) return;
    this.pointerId = null;
    this.totalDragDistance = 0;
  };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('lostpointercapture', this.onPointerCancel);
  }

  private toVirtualCoords(e: PointerEvent): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIRTUAL_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * VIRTUAL_HEIGHT,
    };
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.reset();
    }
  }

  setExternalFireHeld(held: boolean): void {
    this.externalFireHeld = held;
  }

  clearTapTarget(): void {
    this.tapTarget = null;
  }

  reset(): void {
    this.keys.clear();
    this.pointerId = null;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.totalDragDistance = 0;
    this.tapTarget = null;
    this.externalFireHeld = false;
  }

  getSnapshot(): InputSnapshot {
    let moveX = 0;
    let moveY = 0;

    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) moveY -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const dragDeltaX = this.dragDeltaX;
    const dragDeltaY = this.dragDeltaY;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;

    const fireHeld = this.externalFireHeld || this.keys.has('Space');

    return {
      moveX,
      moveY,
      dragDeltaX,
      dragDeltaY,
      tapTarget: this.tapTarget,
      fireHeld,
    };
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('lostpointercapture', this.onPointerCancel);
  }
}
