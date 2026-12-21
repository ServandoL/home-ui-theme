import { Component, inject } from '@angular/core';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  templateUrl: 'toast-container.component.html',
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);

  /** Resumes the timer once neither the pointer nor focus is on the toast. */
  protected leave(id: number, event: MouseEvent | FocusEvent): void {
    const toast = event.currentTarget as HTMLElement;
    const next = event instanceof FocusEvent ? (event.relatedTarget as Node | null) : null;
    const focused = next ? toast.contains(next) : event.type === 'mouseleave' && toast.contains(document.activeElement);
    const hovered = event.type === 'focusout' && toast.matches(':hover');
    if (!focused && !hovered) this.toastService.resume(id);
  }
}
