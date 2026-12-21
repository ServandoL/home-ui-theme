import { Component, computed, input } from '@angular/core';

/** A themed spinner with a name screen readers announce. */
@Component({
  selector: 'app-loading',
  template: `
    <div role="status" class="flex justify-center" [class]="padding()">
      <span
        class="app-spinner animate-spin rounded-full"
        [class]="sizeClass()"
        aria-hidden="true"
      ></span>
      <span class="sr-only">{{ label() }}</span>
    </div>
  `,
})
export class LoadingIndicatorComponent {
  readonly label = input('Loading…');
  readonly size = input<'sm' | 'md'>('md');
  readonly padding = input('py-16');

  protected readonly sizeClass = computed(() =>
    this.size() === 'sm' ? 'w-5 h-5 border-2' : 'w-8 h-8 border-4',
  );
}
