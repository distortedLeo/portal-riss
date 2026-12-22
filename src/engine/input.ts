export interface InputState {
  moveX: number;
  moveY: number;
}

export interface InputCallbacks {
  onBlink: () => void;
  onActiveItem: () => void;
  onBomb: () => void;
  onChip: () => void;
  onPause: () => void;
  onAnyInteraction: () => void;
}

interface StickTracker {
  pointerId: number | null;
  originX: number;
  originY: number;
  dx: number;
  dy: number;
  active: boolean;
}

export class InputManager {
  private moveStick: StickTracker = { pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0, active: false };
  private keys = new Set<string>();
  private callbacks: InputCallbacks;

  private moveZone: HTMLElement;
  private moveBase: HTMLElement;
  private moveKnob: HTMLElement;
  private maxRadius = 38;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
    this.moveZone = document.getElementById('move-zone')!;
    this.moveBase = document.getElementById('move-base')!;
    this.moveKnob = document.getElementById('move-knob')!;

    this.bindMoveStick();
    this.bindButtons();
    this.bindKeyboard();
    this.resetStickVisuals();
  }

  resetAll(): void {
    this.moveStick.pointerId = null;
    this.moveStick.dx = 0;
    this.moveStick.dy = 0;
    this.moveStick.active = false;
    this.keys.clear();
    this.resetStickVisuals();
  }

  private resetStickVisuals(): void {
    this.moveBase.style.left = '';
    this.moveBase.style.top = '';
    this.moveKnob.style.transform = 'translate(0px, 0px)';
  }

  private bindMoveStick(): void {
    const zone = this.moveZone;
    const base = this.moveBase;
    const knob = this.moveKnob;
    const tracker = this.moveStick;

    const updateFromPoint = (clientX: number, clientY: number) => {
      const rx = clientX - tracker.originX;
      const ry = clientY - tracker.originY;
      const dist = Math.hypot(rx, ry);
      const clamped = Math.min(dist, this.maxRadius);
      const angle = Math.atan2(ry, rx);
      const nx = dist > 4 ? (Math.cos(angle) * clamped) / this.maxRadius : 0;
      const ny = dist > 4 ? (Math.sin(angle) * clamped) / this.maxRadius : 0;
      tracker.dx = nx;
      tracker.dy = ny;
      knob.style.transform = `translate(${nx * this.maxRadius}px, ${ny * this.maxRadius}px)`;
    };

    zone.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.callbacks.onAnyInteraction();
      if (tracker.pointerId !== null) return;
      tracker.pointerId = e.pointerId;
      tracker.active = true;
      try {
        zone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture not supported
      }
      const rect = zone.getBoundingClientRect();
      const pad = 48;
      const localX = Math.max(pad, Math.min(rect.width - pad, e.clientX - rect.left));
      const localY = Math.max(pad, Math.min(rect.height - pad, e.clientY - rect.top));
      tracker.originX = rect.left + localX;
      tracker.originY = rect.top + localY;
      base.style.left = `${localX - 48}px`;
      base.style.top = `${localY - 48}px`;
      updateFromPoint(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e: PointerEvent) => {
      if (e.pointerId !== tracker.pointerId) return;
      e.preventDefault();
      updateFromPoint(e.clientX, e.clientY);
    });

    const release = (e: PointerEvent) => {
      if (e.pointerId !== tracker.pointerId) return;
      tracker.pointerId = null;
      tracker.active = false;
      tracker.dx = 0;
      tracker.dy = 0;
      base.style.left = '';
      base.style.top = '';
      knob.style.transform = 'translate(0px, 0px)';
    };

    zone.addEventListener('pointerup', release);
    zone.addEventListener('pointercancel', release);
    zone.addEventListener('lostpointercapture', release);
  }

  private bindButtons(): void {
    const wire = (id: string, fn: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.callbacks.onAnyInteraction();
        el.classList.add('pressed');
        fn();
      });
      const clear = () => el.classList.remove('pressed');
      el.addEventListener('pointerup', clear);
      el.addEventListener('pointercancel', clear);
      el.addEventListener('pointerleave', clear);
    };

    wire('btn-blink', () => this.callbacks.onBlink());
    wire('btn-active-item', () => this.callbacks.onActiveItem());
    wire('btn-bomb', () => this.callbacks.onBomb());
    wire('btn-chip', () => this.callbacks.onChip());
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      this.callbacks.onAnyInteraction();

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') this.callbacks.onBlink();
        else if (code === 'KeyE') this.callbacks.onBomb();
        else if (code === 'KeyQ') this.callbacks.onActiveItem();
        else if (code === 'KeyF') this.callbacks.onChip();
        else if (code === 'Escape' || code === 'KeyP') {
          this.callbacks.onPause();
        }
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.resetAll();
    });
  }

  sample(): InputState {
    let mx = this.moveStick.dx;
    let my = this.moveStick.dy;
    if (!this.moveStick.active) {
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
      const mLen = Math.hypot(mx, my);
      if (mLen > 1) {
        mx /= mLen;
        my /= mLen;
      }
    }

    return { moveX: mx, moveY: my };
  }
}
