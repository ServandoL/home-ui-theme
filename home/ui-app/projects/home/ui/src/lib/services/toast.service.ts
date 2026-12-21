import { LiveAnnouncer } from '@angular/cdk/a11y';
import { inject, Injectable, signal } from '@angular/core';

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastOptions {
  /** A button on the toast, e.g. Undo. Never make it the only way to recover. */
  action?: ToastAction;
  /** Milliseconds before the toast dismisses itself. */
  duration?: number;
}

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
  action?: ToastAction;
}

const DURATIONS: Record<Toast['type'], number> = { success: 3500, error: 7000 };
const ACTION_DURATION = 8000;

interface Timer {
  handle: ReturnType<typeof setTimeout> | null;
  remaining: number;
  startedAt: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly announcer = inject(LiveAnnouncer);
  private readonly _toasts = signal<Toast[]>([]);
  private readonly timers = new Map<number, Timer>();
  private nextId = 0;
  readonly toasts = this._toasts.asReadonly();

  success(message: string, options?: ToastOptions): void {
    this.show(message, 'success', options);
  }

  error(message: string, options?: ToastOptions): void {
    this.show(message, 'error', options);
  }

  /** Runs a toast's action once and dismisses the toast. */
  runAction(id: number): void {
    const toast = this._toasts().find((t) => t.id === id);
    if (!toast?.action) return;
    this.dismiss(id);
    toast.action.run();
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer?.handle) clearTimeout(timer.handle);
    this.timers.delete(id);
    this._toasts.update((t) => t.filter((x) => x.id !== id));
  }

  /** Stops a toast's timer, e.g. while the pointer or focus is on it. */
  pause(id: number): void {
    const timer = this.timers.get(id);
    if (!timer?.handle) return;
    clearTimeout(timer.handle);
    timer.handle = null;
    timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
  }

  /** Restarts a paused toast's timer with the time it had left. */
  resume(id: number): void {
    const timer = this.timers.get(id);
    if (!timer || timer.handle) return;
    this.start(id, timer);
  }

  private show(message: string, type: Toast['type'], options: ToastOptions = {}): void {
    const { action, duration } = options;
    const id = this.nextId++;
    this._toasts.update((t) => [...t, { id, message, type, ...(action && { action }) }]);
    // The container has no live region: announcing here works even though the toast element
    // is inserted at the same moment, and keeps the visual stack as it is.
    const announcement = action ? `${message}. ${action.label} available.` : message;
    void this.announcer.announce(announcement, type === 'error' ? 'assertive' : 'polite');
    const remaining = duration ?? (action ? ACTION_DURATION : DURATIONS[type]);
    const timer: Timer = { handle: null, remaining, startedAt: 0 };
    this.timers.set(id, timer);
    this.start(id, timer);
  }

  private start(id: number, timer: Timer): void {
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => this.dismiss(id), timer.remaining);
  }
}
