import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHomeTheme } from '../../providers/provider';
import { ToastService } from '../../services/toast.service';
import { HelpPageComponent } from '../help-page/help-page.component';
import { appIdFromBase, FEEDBACK_API_URL } from './feedback-form.component';

@Component({ template: '' })
class Blank {}

async function render(feedback?: boolean) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: Blank }]),
      provideHttpClient(),
      provideHttpClientTesting(),
      provideHomeTheme({ appName: 'Budget', routes: [], feedback }),
    ],
  });
  // The tracker starts in provideHomeTheme's initializer.
  await TestBed.inject(Router).navigateByUrl('/expenses?month=3');
  await TestBed.inject(Router).navigateByUrl('/help');
  const fixture = TestBed.createComponent(HelpPageComponent);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    page,
    http: TestBed.inject(HttpTestingController),
    type(text: string) {
      const textarea = page.querySelector('textarea')!;
      textarea.value = text;
      textarea.dispatchEvent(new Event('input'));
    },
    async submit() {
      page.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    },
  };
}

describe('FeedbackFormComponent', () => {
  it('takes the app from the base href', () => {
    expect(appIdFromBase('https://home.example/')).toBe('home');
    expect(appIdFromBase('https://home.example/budget/')).toBe('budget');
    expect(appIdFromBase('https://home.example/recipe-book/')).toBe('recipe-book');
  });

  it('sends the kind, message and the page before Help, then thanks them', async () => {
    const { page, http, type, submit, fixture } = await render();
    expect(page.querySelector('#help-feedback')?.textContent).toContain('Send feedback');

    (page.querySelectorAll('input[type=radio]')[1] as HTMLInputElement).dispatchEvent(new Event('change'));
    type('  Add a dark chart  ');
    await submit();

    const request = http.expectOne(FEEDBACK_API_URL);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      app: appIdFromBase(document.baseURI),
      kind: 'IDEA',
      message: 'Add a dark chart',
      page: new URL(document.baseURI).pathname.replace(/\/$/, '') + '/expenses?month=3',
    });
    request.flush({ id: '1' }, { status: 201, statusText: 'Created' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(page.querySelector('[role=status]')?.textContent).toContain('Thanks');
    expect(page.querySelector('form')).toBeNull();
  });

  it('asks for a message instead of sending an empty one', async () => {
    const { page, http, type, submit, fixture } = await render();
    type('   ');
    await submit();
    fixture.detectChanges();
    http.expectNone(FEEDBACK_API_URL);
    expect(page.textContent).toContain('Write a few words first.');
    expect(page.querySelector('textarea')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('shows the API’s message when sending fails, and keeps what they wrote', async () => {
    const { page, http, type, submit, fixture } = await render();
    const error = vi.spyOn(TestBed.inject(ToastService), 'error');
    type('It broke');
    await submit();
    http
      .expectOne(FEEDBACK_API_URL)
      .flush(
        { error: { code: 'TOO_MANY_REQUESTS', message: 'That’s a lot of feedback for one day.' } },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await fixture.whenStable();
    fixture.detectChanges();
    expect(error).toHaveBeenCalledWith('That’s a lot of feedback for one day.');
    expect(page.querySelector('textarea')?.value).toBe('It broke');
  });

  it('can be turned off', async () => {
    const { page } = await render(false);
    expect(page.querySelector('#help-feedback')).toBeNull();
  });
});
