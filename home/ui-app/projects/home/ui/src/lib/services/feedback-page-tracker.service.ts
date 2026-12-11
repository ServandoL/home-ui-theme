import { inject, Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

/**
 * Remembers the last page someone was on before Help, so a bug report says where the problem
 * was. provideHomeTheme starts it.
 */
@Injectable({ providedIn: 'root' })
export class FeedbackPageTracker {
  private readonly router = inject(Router, { optional: true });
  private last: string | null = null;

  start(): void {
    this.router?.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe((e) => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      if (!/^\/help(?:[?#]|$)/.test(url)) this.last = url;
    });
  }

  /** The app's route before Help, e.g. `/expenses`, or null on the first page. */
  lastPage(): string | null {
    return this.last;
  }
}
