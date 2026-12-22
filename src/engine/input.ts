export interface InputState {
  moveX: number;
  moveY: number;
}

export interface InputCallbacks {
  isGameplayActive: () => boolean;
  onBlink: () => void;
  onActiveItem: () => void;
  onActiveLongPress: () => void;
  onBomb: () => void;
  onChip: () => void;
  onChipLongPress: () => void;
  onPause: () => void;
  onArenaTap: (normX: number, normY: number) => void;
  onAnyInteraction: () => void;
}

interface StickTracker {
  pointerId: number | null;
  originX: number;
  originY: number;
  dx: number;
  dy: number;
  active: boolean;
  lastEventTime: number;
}

export class InputManager {
  private moveStick: StickTracker = {
    pointerId: null,
    originX: 0,
    originY: 0,
    dx: 0,
    dy: 0,
    active: false,
    lastEventTime: 0,
  };
  private keys = new Set<string>();
  private callbacks: InputCallbacks;

  private moveZone: HTMLElement;
  private moveBase: HTMLElement;
  private moveKnob: HTMLElement;
  private maxRadius = 40;

  constructor(callbacks: InputCallbacks) {
    this.callbacks = callbacks;
    this.moveZone = document.getElementById('move-zone')!;
    this.moveBase = document.getElementById('move-base')!;
    this.moveKnob = document.getElementById('move-knob')!;

    this.bindMoveStick();
    this.bindButtons();
    this.bindArenaTap();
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

  /**
   * Floating-Follow Thumb Stick (Agent 9): anchors cleanly at touch point with smooth follow-drift
   * and stale-pointer recovery so OS gestures on mobile never lock up the stick!
   */
  private bindMoveStick(): void {
    const zone = this.moveZone;
    const base = this.moveBase;
    const knob = this.moveKnob;
    const tracker = this.moveStick;

    const placeBase = (rect: DOMRect) => {
      const lx = tracker.originX - rect.left;
      const ly = tracker.originY - rect.top;
      base.style.left = `${lx - 48}px`;
      base.style.top = `${ly - 48}px`;
    };

    const updateFromPoint = (clientX: number, clientY: number) => {
      const rect = zone.getBoundingClientRect();
      let rx = clientX - tracker.originX;
      let ry = clientY - tracker.originY;
      let dist = Math.hypot(rx, ry);

      // Gentle follow-drift when thumb moves far past outer ring
      const followThresh = this.maxRadius * 1.3;
      if (dist > followThresh) {
        const pull = dist - followThresh;
        const ang = Math.atan2(ry, rx);
        tracker.originX = Math.max(rect.left + 32, Math.min(rect.right - 32, tracker.originX + Math.cos(ang) * pull));
        tracker.originY = Math.max(rect.top + 32, Math.min(rect.bottom - 32, tracker.originY + Math.sin(ang) * pull));
        placeBase(rect);
        rx = clientX - tracker.originX;
        ry = clientY - tracker.originY;
        dist = Math.hypot(rx, ry);
      }

      const clamped = Math.min(dist, this.maxRadius);
      const angle = Math.atan2(ry, rx);
      const nx = dist > 5 ? (Math.cos(angle) * clamped) / this.maxRadius : 0;
      const ny = dist > 5 ? (Math.sin(angle) * clamped) / this.maxRadius : 0;
      tracker.dx = Number.isFinite(nx) ? nx : 0;
      tracker.dy = Number.isFinite(ny) ? ny : 0;
      tracker.lastEventTime = performance.now();
      knob.style.transform = `translate(${tracker.dx * this.maxRadius}px, ${tracker.dy * this.maxRadius}px)`;
    };

    zone.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      this.callbacks.onAnyInteraction();
      const now = performance.now();
      // Recover automatically if a prior mobile touch was swallowed by an OS gesture
      if (tracker.pointerId !== null && now - tracker.lastEventTime < 1200) return;
      tracker.pointerId = e.pointerId;
      tracker.active = true;
      tracker.lastEventTime = now;
      try {
        zone.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      const rect = zone.getBoundingClientRect();
      tracker.originX = Math.max(rect.left + 32, Math.min(rect.right - 32, e.clientX));
      tracker.originY = Math.max(rect.top + 32, Math.min(rect.bottom - 32, e.clientY));
      placeBase(rect);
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
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }

  private bindButtons(): void {
    // Instant firing on BLINK (zero dodge latency!)
    const blinkEl = document.getElementById('btn-blink');
    if (blinkEl) {
      blinkEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.callbacks.onAnyInteraction();
        blinkEl.classList.add('pressed');
        this.callbacks.onBlink();
      });
      const clear = () => blinkEl.classList.remove('pressed');
      blinkEl.addEventListener('pointerup', clear);
      blinkEl.addEventListener('pointercancel', clear);
      blinkEl.addEventListener('pointerleave', clear);
    }

    // Bomb triggers cleanly on tap
    const bombEl = document.getElementById('btn-bomb');
    if (bombEl) {
      bombEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.callbacks.onAnyInteraction();
        bombEl.classList.add('pressed');
        this.callbacks.onBomb();
      });
      const clear = () => bombEl.classList.remove('pressed');
      bombEl.addEventListener('pointerup', clear);
      bombEl.addEventListener('pointercancel', clear);
      bombEl.addEventListener('pointerleave', clear);
    }

    // Active Item & Chip support Long-Press (380ms) to inspect without firing!
    const wireWithLongPress = (id: string, onTap: () => void, onLong: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      let timer: number | null = null;
      let longFired = false;

      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.callbacks.onAnyInteraction();
        el.classList.add('pressed');
        longFired = false;
        timer = window.setTimeout(() => {
          longFired = true;
          onLong();
        }, 380);
      });

      const finish = (fire: boolean) => {
        el.classList.remove('pressed');
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
        if (fire && !longFired) onTap();
      };

      el.addEventListener('pointerup', () => finish(true));
      el.addEventListener('pointercancel', () => finish(false));
      el.addEventListener('pointerleave', () => finish(false));
    };

    wireWithLongPress('btn-active-item', () => this.callbacks.onActiveItem(), () => this.callbacks.onActiveLongPress());
    wireWithLongPress('btn-chip', () => this.callbacks.onChip(), () => this.callbacks.onChipLongPress());
  }

  private bindArenaTap(): void {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;
    canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (!this.callbacks.isGameplayActive()) return;
      this.callbacks.onAnyInteraction();
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      this.callbacks.onArenaTap(nx, ny);
    });
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      this.callbacks.onAnyInteraction();

      // Only prevent default scrolling during active gameplay (Agent 10 fix!)
      if (this.callbacks.isGameplayActive() && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') this.callbacks.onBlink();
        else if (code === 'KeyE') this.callbacks.onBomb();
        else if (code === 'KeyQ') this.callbacks.onActiveItem();
        else if (code === 'KeyF') this.callbacks.onChip();
        else if (code === 'Escape' || code === 'KeyP') this.callbacks.onPause();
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
