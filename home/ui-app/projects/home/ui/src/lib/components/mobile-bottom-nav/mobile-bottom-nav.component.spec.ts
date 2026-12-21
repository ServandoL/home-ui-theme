import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, beforeEach } from 'vitest';
import { NavigationService } from '../../services/navigation.service';
import { MobileBottomNavComponent } from './mobile-bottom-nav.component';

const ROUTES = ['Home', 'Budget', 'Bills', 'Events', 'Settings'].map((name) => ({
  name,
  url: `/${name.toLowerCase()}`,
}));

describe('MobileBottomNavComponent', () => {
  let component: MobileBottomNavComponent;
  let fixture: ComponentFixture<MobileBottomNavComponent>;
  let nav: NavigationService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MobileBottomNavComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    nav = TestBed.inject(NavigationService);
    fixture = TestBed.createComponent(MobileBottomNavComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  const root = () => fixture.nativeElement as HTMLElement;

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('labels the nav landmark', () => {
    expect(root().querySelector('nav')?.getAttribute('aria-label')).toBe('Main');
  });

  it('tells assistive tech whether the app drawer is open', async () => {
    nav.setNavExpandType('bottom-drawer');
    nav.setRoutes(ROUTES);
    await fixture.whenStable();
    const toggle = () =>
      Array.from(root().querySelectorAll('button')).find((b) => b.hasAttribute('aria-expanded') && !b.hasAttribute('aria-label'))!;

    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(toggle().hasAttribute('aria-controls')).toBe(false);

    toggle().click();
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    const panelId = toggle().getAttribute('aria-controls')!;
    expect(root().querySelector(`#${panelId}`)).not.toBeNull();

    toggle().click();
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
  });

  it('marks the sidenav button as opening a dialog', async () => {
    nav.setNavExpandType('sidenav');
    nav.setRoutes(ROUTES);
    await fixture.whenStable();

    const more = root().querySelector('button[aria-haspopup="dialog"]');
    expect(more?.textContent).toContain('More');
  });

  it('gives every button type="button"', async () => {
    for (const type of ['bottom-drawer', 'sidenav'] as const) {
      nav.setNavExpandType(type);
      nav.setRoutes(ROUTES);
      await fixture.whenStable();
      const buttons = Array.from(root().querySelectorAll('button'));
      expect(buttons.length).toBeGreaterThan(0);
      for (const button of buttons) expect(button.getAttribute('type')).toBe('button');
    }
  });
});
