import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Signal, signal } from '@angular/core';

/** The bits of the Screen Wake Lock API used here, which not every browser has. */
interface WakeLockSentinelLike {
  release(): Promise<void>;
  addEventListener(type: 'release', listener: () => void): void;
}

interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/**
 * Keeps the screen on while the calling component is open, where the browser allows: for pages
 * read at arm's length, such as a recipe's cook mode or a row counter.
 *
 * Call it in an injection context, usually a field initializer or the constructor:
 * `readonly awake = keepScreenAwake();`. It asks for the lock at once, asks again whenever the
 * page is shown after being hidden (the browser drops the lock then), and releases it when the
 * component is destroyed.
 *
 * The signal is `null` until the browser answers, `true` while the screen is held on, and
 * `false` where the browser has no wake lock or refuses it (the screen then times out as usual).
 */
export function keepScreenAwake(): Signal<boolean | null> {
  const document = inject(DOCUMENT);
  const awake = signal<boolean | null>(null);
  const navigator = document.defaultView?.navigator as
    (Navigator & { wakeLock?: WakeLockLike }) | undefined;
  const wakeLock = navigator?.wakeLock;
  if (!wakeLock) {
    awake.set(false);
    return awake.asReadonly();
  }

  let lock: WakeLockSentinelLike | null = null;
  let asking = false;
  let destroyed = false;

  const ask = async () => {
    if (lock || asking || destroyed || document.visibilityState === 'hidden') return;
    asking = true;
    try {
      const sentinel = await wakeLock.request('screen');
      if (destroyed) {
        // The page closed while the browser was answering.
        await sentinel.release().catch(() => undefined);
        return;
      }
      lock = sentinel;
      awake.set(true);
      sentinel.addEventListener('release', () => {
        if (lock !== sentinel) return;
        lock = null;
        awake.set(false);
      });
    } catch {
      awake.set(false);
    } finally {
      asking = false;
    }
  };

  const onVisibility = () => {
    if (document.visibilityState === 'visible') void ask();
  };
  document.addEventListener('visibilitychange', onVisibility);

  inject(DestroyRef).onDestroy(() => {
    destroyed = true;
    document.removeEventListener('visibilitychange', onVisibility);
    const held = lock;
    lock = null;
    void held?.release().catch(() => undefined);
  });

  void ask();
  return awake.asReadonly();
}
