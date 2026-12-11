import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgComponentOutlet } from '@angular/common';
import { NavigationEnd, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { MobileBottomNavComponent } from '../mobile-bottom-nav/mobile-bottom-nav.component';
import { ToastContainerComponent } from '../toast-container/toast-container.component';
import { DesktopSidenavComponent } from '../desktop-sidenav/desktop-sidenav.component';
import { HOME_THEME_TOKEN } from '../../providers/provider';
import {
  SHELL_ACCOUNT_COMPACT_COMPONENT,
  SHELL_ACCOUNT_COMPONENT,
} from '../../providers/shell-account';
import { ShellLayoutService } from '../../services/shell-layout.service';
import { SeasonalBackgroundComponent } from '../../seasonal/seasonal-background.component';
import { SeasonalThemeService } from '../../seasonal/seasonal-theme.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    ToastContainerComponent,
    MobileBottomNavComponent,
    DesktopSidenavComponent,
    NgComponentOutlet,
    NgIcon,
    SeasonalBackgroundComponent,
  ],
  templateUrl: './shell.component.html',
})
export class ShellComponent {
  readonly config = inject(HOME_THEME_TOKEN);
  protected readonly homeLink = this.config.homeLink ?? true;
  protected readonly seasonal = this.config.seasonal ?? true;
  protected readonly seasonalTheme = inject(SeasonalThemeService);
  protected readonly account = inject(SHELL_ACCOUNT_COMPONENT, { optional: true });
  protected readonly compactAccount = inject(SHELL_ACCOUNT_COMPACT_COMPONENT, { optional: true });
  protected readonly layout = inject(ShellLayoutService);

  /**
   * The page scrolls inside <main>, not the window, so the router's own scroll handling never
   * reaches it. The shell does it instead: a new page starts at the top, Back and Forward return to
   * where you were, and a change to only the query or fragment (a filter, a tab) stays put.
   */
  private readonly main = viewChild<ElementRef<HTMLElement>>('main');
  private readonly injector = inject(Injector);
  /** Scroll positions by history entry, as the router numbers them. */
  private readonly positions = new Map<number, number>();
  private entry = 0;
  private path: string | null = null;
  private restoring: number | null = null;

  constructor() {
    const router = inject(Router);
    // The shell is created during the first navigation, so start from wherever that went.
    this.path = router.url.split(/[?#]/)[0];
    this.entry = router.lastSuccessfulNavigation()?.id ?? 0;
    router.events
      .pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationStart) {
          const main = this.main()?.nativeElement;
          if (main) this.positions.set(this.entry, main.scrollTop);
          this.restoring =
            event.navigationTrigger === 'popstate' ? (event.restoredState?.navigationId ?? null) : null;
        } else if (event instanceof NavigationEnd) {
          this.scrollAfter(event);
        }
      });
  }

  private scrollAfter(event: NavigationEnd): void {
    const path = event.urlAfterRedirects.split(/[?#]/)[0];
    const samePage = path === this.path;
    // Back and Forward keep the history entry's original number.
    this.entry = this.restoring ?? event.id;
    this.path = path;
    const saved = this.restoring !== null ? this.positions.get(this.restoring) : undefined;
    if (saved === undefined && samePage) return;
    const main = this.main()?.nativeElement;
    if (!main) return;
    main.scrollTop = 0;
    if (saved) {
      // Once the page has rendered, so it's tall enough to scroll back down.
      afterNextRender(() => (main.scrollTop = saved), { injector: this.injector });
    }
  }

  // Whole class names, so Tailwind finds them when it scans the library.
  protected readonly contentClass = computed(() =>
    this.layout.sidenavCollapsed() ? 'lg:pl-16' : 'lg:pl-64',
  );
  protected readonly mainClass = computed(() => {
    if (!this.layout.fill()) {
      return this.layout.navCollapsed()
        ? 'overflow-y-auto pb-16 lg:pb-6'
        : 'overflow-y-auto pb-24 lg:pb-6';
    }
    // The page scrolls itself; leave room for the fixed bottom nav while it's showing.
    return this.layout.navCollapsed()
      ? 'flex flex-col min-h-0 overflow-hidden'
      : 'flex flex-col min-h-0 overflow-hidden pb-18 lg:pb-0';
  });
  protected readonly headerClass = computed(() => {
    const position = this.layout.fill() ? 'shrink-0' : 'sticky top-0';
    return this.layout.headerCollapsed() ? `${position} py-2` : `${position} pt-4 pb-3`;
  });
}
