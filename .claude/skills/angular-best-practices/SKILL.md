---
name: angular-best-practices
description: Angular 22 conventions for the @home/ui library (standalone, zoneless, signals, Tailwind 4 + theme.css, Vitest). Use whenever you write, change, review or test an Angular component, directive, service, provider, template, form or style in this repo, including @home/ui/household and @home/ui/realtime.
---

# Angular best practices for @home/ui

This repo is a **library**, not an app: five apps install it from a tarball, so every public
change is an API change. Release steps, consumers and the tarball rules are in `CLAUDE.md`; what
each export does is in `home/ui-app/projects/home/ui/README.md` (update its section in the same
commit). Paths below are relative to `home/ui-app/projects/home/ui/` unless they start with `home/`.

Stack (from the lockfile): Angular 22.3, TypeScript 6.0 (strict is TS 6's default), RxJS 7.8,
`@angular/cdk` 22, `@ng-icons` 36, Tailwind 4.3 in the demo app, Vitest 5 with jsdom via
`@angular/build:unit-test`. Zoneless: there is no `zone.js` anywhere. pnpm.

After an Angular upgrade, reread Angular's guidance (`get_best_practices` from the Angular CLI MCP
server, or `home/ui-app/node_modules/@angular/core/resources/best-practices.md`) and update this
skill. When that MCP server is connected, check an unfamiliar or new API with
`search_documentation` (version 22) before using it, and confirm it is in the installed `.d.ts`.

## 1. Before writing code: copy these

| Work | Start from |
|---|---|
| Small presentational component | `src/lib/components/confirm-delete-actions/` (inputs, outputs, `host`) |
| Component with inline template, HTTP and a form | `src/lib/components/feedback-form/feedback-form.component.ts` |
| Form control for consumers' reactive forms | `src/lib/components/currency-input/` (component + `money-input.directive.ts`) |
| Root service with signal state | `src/lib/services/toast.service.ts`, `src/lib/services/navigation.service.ts` (`@Service`) |
| Service loading from an API | `household/src/lib/household-context.service.ts` |
| Functional HTTP interceptor | `household/src/lib/household.interceptor.ts`, `sessionInterceptor` in `household/src/lib/session.ts` |
| Config token + `provideX()` | `household/src/lib/household.config.ts` + `provide-household.ts`, `src/lib/providers/provider.ts` |
| Function that uses DI (`injectX()` style) | `src/lib/services/screen-wake-lock.ts` (`keepScreenAwake()`) |
| Specs | component: `currency-input.component.spec.ts`; HTTP: `household/src/lib/household.interceptor.spec.ts`; timers: `src/lib/services/toast.service.spec.ts` |

A new export must be added to the entry point's `public-api.ts` (`src/`, `household/src/` or
`realtime/src/`). `household` and `realtime` are secondary entry points: `realtime` imports from
`@home/ui/household`, never from relative paths across entry points.

## 2. Components

- Standalone only; no NgModules. **Don't write `standalone: true`** (the default since v20). 11
  older files still have it: leave them unless you're editing that file anyway.
- **Don't set `changeDetection`**: OnPush is the default in v22. Never use `ChangeDetectorRef`
  tricks; state is signals.
- Inputs/outputs/queries: `input()`, `input.required()`, `output()`, `model()` for two-way,
  `viewChild()` / `contentChild()`. No decorators (`@Input`, `@ViewChild`… appear nowhere; keep it
  so). Inputs are `readonly`; members only the template uses are `protected`.
- Host bindings and listeners go in the `host: {}` object (`money-input.directive.ts`), never
  `@HostBinding` / `@HostListener`.
- Templates: inline `template:` for small components, `templateUrl: 'x.component.html'` beside the
  file otherwise (both are common here). Styles: prefer none; Tailwind and `theme.css` classes
  cover it. `season-background` still uses `styleUrls`; new code uses `styleUrl` or `styles`.
- Named exports, class names ending in `Component`/`Directive`, one per file
  (`kebab-name.component.ts`).
- Selector prefix is **`app-`** (the directive is `input[appMoneyInput]`), even though
  `angular.json` says `lib`. Consumers' templates use these names: never rename a selector
  outside a major release.
- Make DOM globals overridable for tests (`reloadPage`, `navigate`, `fetchFn` fields) rather than
  touching `location` directly in logic.

## 3. State

- Signals for all state: a private `_x = signal()` with a public `x = this._x.asReadonly()`, and
  `computed()` for derived values. `update()`/`set()` only.
- `linkedSignal` and `resource`/`httpResource` exist in 22.3 but the library doesn't use them yet;
  fine for new code when they fit.
- `effect()` only to sync signals to something outside Angular: the DOM (`data-look` in
  `seasonal-theme.service.ts`), a connection (`household-events.service.ts`), navigation
  (`household-gate.component.ts`). Wrap the side effect in `untracked()`. Never use an effect to
  copy one signal into another; use `computed`.
- Reactive-forms state (`control.invalid`, `touched`) is not a signal: read it in a plain method,
  not a `computed` (see the comment in `currency-input.component.ts`).
- RxJS: Router events, CDK overlay streams and `HouseholdEvents` are Observables. Subscribe in the
  constructor with `.pipe(takeUntilDestroyed())`, or clean up with
  `inject(DestroyRef).onDestroy()` for timers, listeners and overlays.
  One-shot HTTP in a service or component: `await firstValueFrom(...)`.

## 4. Services and DI

- `inject()` only; no constructor parameters (none exist).
- New root singletons: **`@Service()`** (v22; same as `@Injectable({ providedIn: 'root' })`). It
  is already used in `navigation.service.ts` and `season-icon.service.ts`. Keep `@Injectable` in the
  existing services unless you're changing that file, and where you need
  `useClass`/`useValue`/non-root scopes.
- Config comes from an `InjectionToken` provided by a `provideX(config)` function, defaults
  applied there or at the read (`config.seasonal ?? true`). Shell slots use tokens
  (`SHELL_ACCOUNT_COMPONENT`) rather than imports between entry points.
- One job per service. Start-up work goes in `provideAppInitializer` inside `provideHomeTheme`.
- `localStorage` can throw: wrap reads and writes in try/catch (`household-context.service.ts`).

## 5. Data and the API

The library calls two backends, always through relative URLs on the same origin (nginx and
Cloudflare Access in front; see `~/WebstormProjects/home-server/README.md`):

- **household-api** — `~/IdeaProjects/household-api-sb` (Spring Boot, MongoDB; local:
  `http://localhost:9020/api/v1`, `local` profile skips Access). The library uses `GET /me`
  (`HouseholdContext`, base `/household-api/api/v1`, configurable `apiUrl`) and `POST /feedback`
  (`FEEDBACK_API_URL`).
- **Each app's API** via **home-household-spring** — `~/IdeaProjects/home-household-spring`:
  checks `X-Household-Id` (`428 HOUSEHOLD_REQUIRED`, `403 NOT_A_MEMBER`) and serves the
  `text/event-stream` that `@home/ui/realtime` reads (ids only; refetch on `resync`).

Rules:
- HTTP goes through `HttpClient` (apps provide it `withFetch()` and the interceptors); the
  realtime stream is the one exception, using `fetch` because `EventSource` can't send headers.
- Errors are `{ "error": { code, message } }` (`ApiErrorBody`); show `apiErrorMessage(err)` or the
  API's message via `ToastService.error`. Status `0` means the Access session expired
  (`sessionInterceptor`), not a 401.
- API shapes are hand-written TypeScript: `household/src/lib/models.ts` (`/me`), `HouseholdChange`
  in `realtime/src/lib/household-events.service.ts`. Dates arrive as ISO strings.
- Changing a contract: backend first (household-api or home-household-spring, with its release
  steps), then these models, then a library release, then the consumers.
- Every write to household-api needs a JSON body, `{}` included.

## 6. Templates

- Built-in control flow only (`@if`, `@for`, `@switch`); `@for` always has `track` (an id, or
  `option.value`). No `*ngIf`/`*ngFor`, `ngClass`, `ngStyle` or `CommonModule`: import only the
  directives and pipes used.
- `[class.x]` / `[class]` and `[style.x]` bindings; for many conditional classes build the
  string in a method (`inputClasses()` in `currency-input.component.ts`).
- Keep logic out of templates: call a signal, a `computed` or a short method.
- `[attr.aria-*]="cond || null"` to drop an attribute.
- Forms: public form controls work with the **reactive forms** the apps use
  (`FormControl` inputs, or a `ControlValueAccessor` + `Validator` like `MoneyInputDirective`,
  keeping Angular's error shapes such as `{ min: { min, actual } }`). A self-contained internal
  form may use plain signals (`feedback-form`) or Signal Forms (`@angular/forms/signals`, stable
  in v22). Don't put Signal Forms types in a public API without a major release.
- No `<img>` in the library today; if one is added, use `NgOptimizedImage`.

## 7. Styling

- Color comes only from `theme.css` (`src/lib/styles/theme.css`): the `.app-*` classes listed in
  the README's Theme CSS section, or `var(--theme-*)`. Layout and spacing come from Tailwind.
  Never hard-code colors or use Tailwind palette colors (`bg-gray-…`, `text-red-…`) in templates;
  they break dark and party themes. (Seasonal swatches in `seasonal-looks.ts` are data, not UI.)
- Classes in library templates must exist in **Tailwind v3.4 too** (personal-recipe is on v3):
  use the scale (`min-h-11`, not `min-h-[44px]`). Consumers scan `node_modules/@home/ui`.
- `theme.css` is loaded unlayered; when a theme rule must beat a utility, raise its specificity
  (`.app-spinner.animate-spin`). Keep layout out of `theme.css`.
- New tokens: define them for light, dark and party, and check contrast (the party hue sweep in
  `theme.service.spec.ts`). Use `<app-loading>`, not copied spinner markup.

## 8. Accessibility

WCAG AA and clean AXE checks; the apps are used on phones.
- Touch targets at least 44 px (`min-h-11`, `w-11 h-11`).
- Every control has a name: `<label for>` tied to an `id` (unique per instance:
  `let nextId = 0` pattern), `aria-invalid` and `aria-describedby` for errors, `aria-required`.
- Buttons get `type="button"` unless they submit; toggles report `aria-pressed` /
  `aria-expanded` (+ `aria-controls` only while the target exists).
- Decorative icons get `aria-hidden="true"`; icon-only buttons get an `aria-label`.
- Announcements go through CDK `LiveAnnouncer` (as `ToastService` does); don't add `aria-live`
  around toasts.
- Honour `prefers-reduced-motion` with an `@media` rule, as `theme.css` and
  `seasonal-background.component.ts` do (slow a spinner rather than stop it). Text
  4.5:1, input borders 3:1 (`--theme-input-border`).
- Overlays and sheets need focus management: Escape closes, focus returns to the opener, and a
  focus trap (CDK `cdkTrapFocus`). `BottomSheetComponent` doesn't trap focus yet; add it when
  you touch it.

## 9. TypeScript and formatting

- Strict TS 6 plus `noImplicitOverride`, `noPropertyAccessFromIndexSignature` (use
  `dataset['look']`), `noImplicitReturns`. No `any` (none today); use `unknown` and narrow.
- `readonly` fields, explicit return types on public methods, string-literal unions over enums
  (`HouseholdStatus`). JSDoc on public members: say what it's for, briefly.
- Prettier (`home/ui-app/.prettierrc`): 100 columns, single quotes, Angular parser for HTML;
  2-space indent (`.editorconfig`).

## 10. Tests

- Vitest 5 + jsdom through `ng test @home/ui` (from `home/ui-app`). Import `describe`, `it`,
  `expect`, `vi` from `vitest`. Specs sit beside the file as `*.spec.ts`.
- Components: `TestBed.createComponent`, a small host component when inputs matter, then
  `fixture.detectChanges()` / `await fixture.whenStable()`; query with
  `nativeElement.querySelector` and assert on attributes, roles and labels, not internals.
- HTTP: `provideHttpClient(withInterceptors([...]))` + `provideHttpClientTesting()`,
  `HttpTestingController.expectOne(...)`, `http.verify()` in `afterEach`.
- Fakes: `vi.fn()`, `vi.spyOn`, `vi.stubGlobal('localStorage', createStorageMock())` from
  `household/src/lib/testing.spec-helpers.ts`; `vi.useFakeTimers()` for timers; override the
  `reloadPage`/`navigate`/`fetchFn` fields. Call `TestBed.tick()` to run effects
  (`seasonal.spec.ts`).
- Before a commit: `ng test @home/ui` and `pnpm build:lib` both pass (run in `home/ui-app`).

## Checklist

- [ ] Copied the closest existing file; no `standalone: true`, no `changeDetection`
- [ ] Signal inputs/outputs, `inject()`, `host: {}`, `@Service()` for new singletons
- [ ] `@if`/`@for` with `track`; no `ngClass`/`CommonModule`
- [ ] Colors only from `theme.css`; Tailwind classes valid in v3.4 and v4
- [ ] 44 px targets, labels tied to inputs, `type="button"`, icons `aria-hidden`
- [ ] Exported from `public-api.ts`; README section updated
- [ ] Spec added or extended; `ng test @home/ui` and `pnpm build:lib` pass
- [ ] Breaking for consumers? Then a major version (`feat!`), per `CLAUDE.md`
