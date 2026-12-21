import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LoadingIndicatorComponent } from './loading-indicator.component';

describe('LoadingIndicatorComponent', () => {
  function render(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(LoadingIndicatorComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders a status with its label', () => {
    const status = render({ label: 'Loading bills…' }).querySelector('[role="status"]')!;

    expect(status.textContent?.trim()).toBe('Loading bills…');
    expect(status.classList).toContain('flex');
    expect(status.classList).toContain('py-16');
  });

  it('hides the spinner itself and sizes it', () => {
    const root = render();
    const spinner = root.querySelector('.app-spinner')!;
    expect(spinner.getAttribute('aria-hidden')).toBe('true');
    expect(spinner.classList).toContain('animate-spin');
    expect(spinner.classList).toContain('w-8');
    expect(spinner.classList).toContain('border-4');
  });

  it('uses the small classes for size="sm"', () => {
    const spinner = render({ size: 'sm' }).querySelector('.app-spinner')!;

    expect(spinner.classList).toContain('w-5');
    expect(spinner.classList).toContain('border-2');
    expect(spinner.classList).not.toContain('w-8');
  });
});
