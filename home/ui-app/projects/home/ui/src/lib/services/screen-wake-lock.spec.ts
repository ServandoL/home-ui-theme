import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepScreenAwake } from './screen-wake-lock';

@Component({ template: '' })
class Page {
  readonly awake = keepScreenAwake();
}

/** A wake lock sentinel the browser can drop, as it does when the page is hidden. */
class FakeSentinel {
  readonly release = vi.fn(async () => this.drop());
  private listeners: (() => void)[] = [];
  addEventListener(_type: 'release', listener: () => void) {
    this.listeners.push(listener);
  }
  drop() {
    this.listeners.forEach((l) => l());
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('keepScreenAwake', () => {
  const wakeLockDescriptor = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');
  const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');
  let visibility: DocumentVisibilityState;
  let sentinels: FakeSentinel[];
  let request: ReturnType<typeof vi.fn>;

  function stubWakeLock(value: unknown) {
    Object.defineProperty(navigator, 'wakeLock', { value, configurable: true, writable: true });
  }

  function setVisibility(state: DocumentVisibilityState) {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  beforeEach(() => {
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      get: () => visibility,
      configurable: true,
    });
    sentinels = [];
    request = vi.fn(async () => {
      const sentinel = new FakeSentinel();
      sentinels.push(sentinel);
      return sentinel;
    });
    stubWakeLock({ request });
  });

  afterEach(() => {
    if (wakeLockDescriptor) Object.defineProperty(navigator, 'wakeLock', wakeLockDescriptor);
    else delete (navigator as unknown as Record<string, unknown>)['wakeLock'];
    if (visibilityDescriptor)
      Object.defineProperty(document, 'visibilityState', visibilityDescriptor);
    else delete (document as unknown as Record<string, unknown>)['visibilityState'];
  });

  async function open() {
    const fixture = TestBed.createComponent(Page);
    await settle();
    return fixture;
  }

  it('holds the screen on once the browser agrees', async () => {
    const fixture = await open();
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    expect(fixture.componentInstance.awake()).toBe(true);
  });

  it('is null until the browser answers', () => {
    request.mockReturnValue(new Promise(() => undefined));
    const fixture = TestBed.createComponent(Page);
    expect(fixture.componentInstance.awake()).toBeNull();
  });

  it('asks again when the page is shown after the browser dropped the lock', async () => {
    const fixture = await open();
    setVisibility('hidden');
    sentinels[0].drop();
    expect(fixture.componentInstance.awake()).toBe(false);
    await settle();
    expect(request).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.awake()).toBe(true);
  });

  it('does not ask again while it holds the lock', async () => {
    await open();
    setVisibility('visible');
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('releases the lock when the page closes, and stops listening', async () => {
    const fixture = await open();
    fixture.destroy();
    expect(sentinels[0].release).toHaveBeenCalledTimes(1);
    setVisibility('visible');
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('lets go of a lock that arrives after the page closed', async () => {
    let grant!: (sentinel: FakeSentinel) => void;
    const late = new FakeSentinel();
    request.mockReturnValue(new Promise<FakeSentinel>((resolve) => (grant = resolve)));
    const fixture = TestBed.createComponent(Page);
    fixture.destroy();
    grant(late);
    await settle();
    expect(late.release).toHaveBeenCalledTimes(1);
  });

  it('is false when the browser refuses', async () => {
    request.mockRejectedValue(new DOMException('Low power mode', 'NotAllowedError'));
    const fixture = await open();
    expect(fixture.componentInstance.awake()).toBe(false);
  });

  it('is false where the browser has no wake lock', async () => {
    stubWakeLock(undefined);
    const fixture = await open();
    expect(fixture.componentInstance.awake()).toBe(false);
  });

  it('waits for the page to be shown when it opens hidden', async () => {
    visibility = 'hidden';
    const fixture = await open();
    expect(request).not.toHaveBeenCalled();
    expect(fixture.componentInstance.awake()).toBeNull();
    setVisibility('visible');
    await settle();
    expect(fixture.componentInstance.awake()).toBe(true);
  });
});
