import { LiveAnnouncer } from '@angular/cdk/a11y';
import { inject, Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

const DURATIONS: Record<Toast['type'], number> = { success: 3500, error: 7000 };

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

  success(message: string): void {
    this.show(message, 'success');
  }

  error(message: string): void {
    this.show(message, 'error');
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

  private show(message: string, type: Toast['type']): void {
    const id = this.nextId++;
    this._toasts.update((t) => [...t, { id, message, type }]);
    // The container has no live region: announcing here works even though the toast element
    // is inserted at the same moment, and keeps the visual stack as it is.
    void this.announcer.announce(message, type === 'error' ? 'assertive' : 'polite');
    const timer: Timer = { handle: null, remaining: DURATIONS[type], startedAt: 0 };
    this.timers.set(id, timer);
    this.start(id, timer);
  }

  private start(id: number, timer: Timer): void {
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => this.dismiss(id), timer.remaining);
  }
}
