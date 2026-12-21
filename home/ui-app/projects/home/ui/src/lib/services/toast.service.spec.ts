import { LiveAnnouncer } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    announce = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: LiveAnnouncer, useValue: { announce } }],
    });
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  const messages = () => service.toasts().map((t) => t.message);

  it('announces success politely and errors assertively', () => {
    service.success('Saved');
    service.error('Failed');

    expect(announce).toHaveBeenNthCalledWith(1, 'Saved', 'polite');
    expect(announce).toHaveBeenNthCalledWith(2, 'Failed', 'assertive');
  });

  it('gives toasts created in the same tick their own ids', () => {
    service.success('One');
    service.success('Two');
    const [one, two] = service.toasts();

    expect(one.id).not.toBe(two.id);
    service.dismiss(one.id);
    expect(messages()).toEqual(['Two']);
  });

  it('keeps a success for 3.5 s and an error for 7 s', () => {
    service.success('Saved');
    service.error('Failed');

    vi.advanceTimersByTime(3499);
    expect(messages()).toEqual(['Saved', 'Failed']);
    vi.advanceTimersByTime(1);
    expect(messages()).toEqual(['Failed']);
    vi.advanceTimersByTime(3499);
    expect(messages()).toEqual(['Failed']);
    vi.advanceTimersByTime(1);
    expect(messages()).toEqual([]);
  });

  it('pauses the timer and resumes it with the time that was left', () => {
    service.success('Saved');
    const { id } = service.toasts()[0];

    vi.advanceTimersByTime(1000);
    service.pause(id);
    vi.advanceTimersByTime(10_000);
    expect(messages()).toEqual(['Saved']);

    service.resume(id);
    vi.advanceTimersByTime(2499);
    expect(messages()).toEqual(['Saved']);
    vi.advanceTimersByTime(1);
    expect(messages()).toEqual([]);
  });

  it('ignores a second resume', () => {
    service.success('Saved');
    const { id } = service.toasts()[0];

    service.pause(id);
    service.resume(id);
    service.resume(id);
    vi.advanceTimersByTime(3500);
    expect(messages()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('ToastService actions', () => {
  let service: ToastService;
  let announce: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    announce = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: LiveAnnouncer, useValue: { announce } }],
    });
    service = TestBed.inject(ToastService);
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('announces that the action is available', () => {
    service.success('Removed Poster', { action: { label: 'Undo', run: () => {} } });

    expect(announce).toHaveBeenCalledWith('Removed Poster. Undo available.', 'polite');
  });

  it('keeps a toast with an action for 8 s', () => {
    service.success('Removed Poster', { action: { label: 'Undo', run: () => {} } });

    vi.advanceTimersByTime(3500);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(4499);
    expect(service.toasts()).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(service.toasts()).toHaveLength(0);
  });

  it('runs the action once and removes the toast', () => {
    const run = vi.fn();
    service.success('Removed Poster', { action: { label: 'Undo', run } });
    const { id } = service.toasts()[0];

    service.runAction(id);
    service.runAction(id);

    expect(run).toHaveBeenCalledTimes(1);
    expect(service.toasts()).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('takes a custom duration', () => {
    service.error('Offline', { duration: 1000 });

    vi.advanceTimersByTime(1000);
    expect(service.toasts()).toEqual([]);
  });
});
