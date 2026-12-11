import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DOCUMENT, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { HOME_THEME_TOKEN } from '../../providers/provider';
import { FeedbackPageTracker } from '../../services/feedback-page-tracker.service';
import { ToastService } from '../../services/toast.service';

/** household-api's feedback endpoint; every app shares the origin. */
export const FEEDBACK_API_URL = '/household-api/api/v1/feedback';

export const FEEDBACK_MESSAGE_MAX = 4000;

export type FeedbackKind = 'BUG' | 'IDEA' | 'QUESTION';

/** The app's slug from its base href: `/budget/` is `budget`, `/` is `home`. */
export function appIdFromBase(baseUri: string): string {
  const segment = new URL(baseUri).pathname.split('/').filter(Boolean)[0];
  return segment ?? 'home';
}

/**
 * A short form that sends a problem, idea or question to household-api, which files it as an
 * issue for whoever looks after the apps. HelpPageComponent shows it.
 */
@Component({
  selector: 'app-feedback-form',
  template: `
    <section class="flex flex-col gap-3" aria-labelledby="help-feedback">
      <h2 id="help-feedback" class="text-lg font-semibold app-text">Send feedback</h2>
      @if (sent()) {
        <div class="app-card rounded-xl p-4 flex flex-col gap-2" role="status">
          <p class="app-text font-medium">Thanks, it’s on its way.</p>
          <p class="text-sm app-text-muted">Whoever looks after these apps gets it right away.</p>
          <button type="button" class="app-link text-sm font-medium self-start" (click)="sent.set(false)">
            Send something else
          </button>
        </div>
      } @else {
        <form class="app-card rounded-xl p-4 flex flex-col gap-3" (submit)="submit($event)" novalidate>
          <p class="text-sm app-text-muted">
            Something not working, an idea, or a question about {{ appName }}? It goes to whoever looks after
            these apps, with your email so they can follow up.
          </p>
          <fieldset class="flex flex-col gap-2">
            <legend class="text-sm font-medium app-text mb-1">What is it?</legend>
            <div class="flex flex-wrap gap-2">
              @for (option of kinds; track option.value) {
                <label
                  class="app-theme-option rounded-xl border px-3 py-2 min-h-[44px] flex items-center gap-2 text-sm cursor-pointer"
                  [class.app-theme-option-active]="kind() === option.value"
                >
                  <input
                    type="radio"
                    name="feedback-kind"
                    [value]="option.value"
                    [checked]="kind() === option.value"
                    (change)="kind.set(option.value)"
                  />
                  {{ option.label }}
                </label>
              }
            </div>
          </fieldset>
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-medium app-text">{{ prompt() }}</span>
            <textarea
              class="app-input w-full px-4 py-3 border rounded-xl text-base min-h-[8rem]"
              [class.app-input-invalid]="invalid()"
              [attr.aria-invalid]="invalid()"
              aria-describedby="feedback-count"
              [maxLength]="max"
              [value]="message()"
              (input)="onInput($event)"
            ></textarea>
            <span id="feedback-count" class="text-xs app-text-subtle self-end">
              {{ message().length }} / {{ max }}
            </span>
          </label>
          @if (invalid()) {
            <p class="text-sm app-text-danger">Write a few words first.</p>
          }
          <button
            type="submit"
            class="app-button-primary rounded-xl px-4 py-2.5 min-h-[44px] font-medium self-start disabled:opacity-60"
            [disabled]="sending()"
          >
            {{ sending() ? 'Sending…' : 'Send' }}
          </button>
        </form>
      }
    </section>
  `,
})
export class FeedbackFormComponent {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly tracker = inject(FeedbackPageTracker);
  private readonly baseUri = inject(DOCUMENT).baseURI;
  private readonly app = appIdFromBase(this.baseUri);
  private readonly basePath = new URL(this.baseUri).pathname.replace(/\/$/, '');

  protected readonly appName = inject(HOME_THEME_TOKEN).appName;
  protected readonly max = FEEDBACK_MESSAGE_MAX;
  protected readonly kinds: { value: FeedbackKind; label: string }[] = [
    { value: 'BUG', label: 'A problem' },
    { value: 'IDEA', label: 'An idea' },
    { value: 'QUESTION', label: 'A question' },
  ];
  protected readonly kind = signal<FeedbackKind>('BUG');
  protected readonly message = signal('');
  protected readonly invalid = signal(false);
  protected readonly sending = signal(false);
  protected readonly sent = signal(false);

  protected prompt(): string {
    switch (this.kind()) {
      case 'BUG':
        return 'What happened, and what did you expect?';
      case 'IDEA':
        return 'What would you like it to do?';
      default:
        return 'What would you like to know?';
    }
  }

  protected onInput(event: Event): void {
    this.message.set((event.target as HTMLTextAreaElement).value);
    if (this.invalid() && this.message().trim()) this.invalid.set(false);
  }

  protected async submit(event: Event): Promise<void> {
    event.preventDefault();
    const message = this.message().trim();
    if (!message) {
      this.invalid.set(true);
      return;
    }
    if (this.sending()) return;
    this.sending.set(true);
    const last = this.tracker.lastPage();
    try {
      await firstValueFrom(
        this.http.post(FEEDBACK_API_URL, {
          app: this.app,
          kind: this.kind(),
          message,
          ...(last ? { page: (this.basePath + last).slice(0, 300) } : {}),
        }),
      );
      this.message.set('');
      this.kind.set('BUG');
      this.sent.set(true);
    } catch (e) {
      const apiMessage = e instanceof HttpErrorResponse ? e.error?.error?.message : undefined;
      this.toast.error(typeof apiMessage === 'string' ? apiMessage : 'Couldn’t send that. Try again.');
    } finally {
      this.sending.set(false);
    }
  }
}

