import { LiveAnnouncer } from '@angular/cdk/a11y';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ToastService } from '../../services/toast.service';
import { ToastContainerComponent } from './toast-container.component';

describe('ToastContainerComponent', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [{ provide: LiveAnnouncer, useValue: { announce: vi.fn() } }],
    });
    const fixture = TestBed.createComponent(ToastContainerComponent);
    const service = TestBed.inject(ToastService);
    return { fixture, service, root: fixture.nativeElement as HTMLElement };
  }

  it('names the dismiss button after the message and hides the icons', () => {
    const { fixture, service, root } = setup();
    service.error('Could not save');
    fixture.detectChanges();

    const dismiss = root.querySelector('button')!;
    expect(dismiss.getAttribute('aria-label')).toBe('Dismiss: Could not save');
    for (const svg of Array.from(root.querySelectorAll('svg'))) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    }
    expect(root.querySelector('[aria-live]')).toBeNull();
  });

  it('renders the action before the dismiss button and runs it on click', () => {
    const { fixture, service, root } = setup();
    const run = vi.fn();
    service.success('Removed Poster', { action: { label: 'Undo', run } });
    fixture.detectChanges();

    const [action, dismiss] = Array.from(root.querySelectorAll('button'));
    expect(action.textContent?.trim()).toBe('Undo');
    expect(dismiss.getAttribute('aria-label')).toContain('Dismiss');

    action.click();
    fixture.detectChanges();
    expect(run).toHaveBeenCalledTimes(1);
    expect(root.querySelectorAll('button')).toHaveLength(0);
  });
});
