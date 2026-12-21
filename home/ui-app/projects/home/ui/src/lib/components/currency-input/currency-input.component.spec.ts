import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { CurrencyInputComponent } from './currency-input.component';

@Component({
  imports: [CurrencyInputComponent],
  template: `
    <app-currency-input [control]="amount" label="Amount" [required]="true" errorText="Enter an amount" />
    <app-currency-input [control]="tip" label="Tip" />
  `,
})
class Host {
  readonly amount = new FormControl<number | null>(null, Validators.required);
  readonly tip = new FormControl<number | null>(null);
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const [amountInput, tipInput] = Array.from(root.querySelectorAll('input'));
  return { fixture, root, amountInput, tipInput };
}

describe('CurrencyInputComponent', () => {
  it('links the label to the input', () => {
    const { root, amountInput } = setup();
    const label = root.querySelector('label')!;

    expect(amountInput.id).not.toBe('');
    expect(label.htmlFor).toBe(amountInput.id);
    expect(amountInput.labels?.[0]).toBe(label);
  });

  it('gives each instance its own id', () => {
    const { amountInput, tipInput } = setup();

    expect(amountInput.id).not.toBe(tipInput.id);
  });

  it('marks a touched invalid control and describes it with the error', () => {
    const { fixture, root, amountInput } = setup();
    expect(amountInput.getAttribute('aria-invalid')).toBe('false');
    expect(amountInput.hasAttribute('aria-describedby')).toBe(false);
    expect(amountInput.getAttribute('aria-required')).toBe('true');

    fixture.componentInstance.amount.markAsTouched();
    fixture.detectChanges();

    expect(amountInput.getAttribute('aria-invalid')).toBe('true');
    expect(amountInput.classList).toContain('app-input-invalid');
    const error = root.querySelector(`#${amountInput.getAttribute('aria-describedby')}`);
    expect(error?.textContent?.trim()).toBe('Enter an amount');
  });

  it('clears the error once the value is valid', () => {
    const { fixture, amountInput } = setup();
    const amount = fixture.componentInstance.amount;
    amount.markAsTouched();
    fixture.detectChanges();

    amount.setValue(5);
    fixture.detectChanges();

    expect(amountInput.getAttribute('aria-invalid')).toBe('false');
    expect(amountInput.hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('CurrencyInputComponent as a text field', () => {
  it('is a decimal text input that keeps the default min', () => {
    const { fixture, amountInput } = setup();
    const amount = fixture.componentInstance.amount;

    expect(amountInput.type).toBe('text');
    expect(amountInput.inputMode).toBe('decimal');
    expect(amountInput.hasAttribute('step')).toBe(false);

    amountInput.value = '$0';
    amountInput.dispatchEvent(new Event('input'));
    expect(amount.value).toBe(0);
    expect(amount.errors).toEqual({ min: { min: 0.01, actual: 0 } });
  });
});
