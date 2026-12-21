import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { MoneyInputDirective } from './money-input.directive';

@Component({
  imports: [ReactiveFormsModule, MoneyInputDirective],
  template: `<input type="text" appMoneyInput [formControl]="control" [min]="min()" />`,
})
class Host {
  readonly control = new FormControl<number | null>(null);
  readonly min = signal<string | null>(null);
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLInputElement = fixture.nativeElement.querySelector('input');
  const { control } = fixture.componentInstance;
  const type = (text: string) => {
    el.value = text;
    el.dispatchEvent(new Event('input'));
  };
  return { fixture, el, control, type };
}

describe('MoneyInputDirective', () => {
  it('parses dollars, commas and spaces into a number', () => {
    const { control, type } = setup();

    type('$1,200.5');
    expect(control.value).toBe(1200.5);
    expect(typeof control.value).toBe('number');
    expect(control.valid).toBe(true);

    type(' 3 ');
    expect(control.value).toBe(3);
  });

  it('rounds to cents', () => {
    const { control, type } = setup();

    type('2.345');
    expect(control.value).toBe(2.35);
  });

  it('treats empty text as null', () => {
    const { control, type } = setup();

    type('5');
    type('');
    expect(control.value).toBeNull();
    expect(control.errors).toBeNull();
  });

  it('flags text that is not an amount', () => {
    const { control, type } = setup();

    for (const text of ['12x', '1e3', '-', '.', '1.2.3']) {
      type(text);
      expect(control.value, text).toBeNull();
      expect(control.errors, text).toEqual({ currencyFormat: true });
    }

    type('12');
    expect(control.errors).toBeNull();
  });

  it('gives the same min error as a number input', async () => {
    const { fixture, control, type } = setup();
    fixture.componentInstance.min.set('0');
    await fixture.whenStable();

    type('-1');
    expect(control.value).toBe(-1);
    expect(control.errors).toEqual({ min: { min: 0, actual: -1 } });

    type('0');
    expect(control.errors).toBeNull();
  });

  it('revalidates when min changes', async () => {
    const { fixture, control, type } = setup();
    type('0');
    expect(control.valid).toBe(true);

    fixture.componentInstance.min.set('0.01');
    await fixture.whenStable();

    expect(control.errors).toEqual({ min: { min: 0.01, actual: 0 } });
  });

  it('shows values written by the form', () => {
    const { fixture, el, control } = setup();

    control.setValue(12);
    expect(el.value).toBe('12');

    control.setValue(null);
    fixture.detectChanges();
    expect(el.value).toBe('');
  });

  it('formats to two decimals on blur and marks the control touched', () => {
    const { el, control, type } = setup();

    type('12.5');
    el.dispatchEvent(new Event('blur'));

    expect(el.value).toBe('12.50');
    expect(control.value).toBe(12.5);
    expect(control.touched).toBe(true);
  });

  it('leaves text that did not parse alone on blur', () => {
    const { el, type } = setup();

    type('12x');
    el.dispatchEvent(new Event('blur'));

    expect(el.value).toBe('12x');
  });

  it('follows the control being disabled', () => {
    const { el, control } = setup();

    control.disable();
    expect(el.disabled).toBe(true);
    control.enable();
    expect(el.disabled).toBe(false);
  });
});
