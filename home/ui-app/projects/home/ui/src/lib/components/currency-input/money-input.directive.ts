import { Directive, effect, ElementRef, forwardRef, inject, input, untracked } from '@angular/core';
import {
  AbstractControl,
  ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  ValidationErrors,
  Validator,
} from '@angular/forms';

/** Digits with an optional sign and decimal point, once `$`, commas and spaces are gone. */
const AMOUNT = /^-?(\d+\.?\d*|\.\d+)$/;

/**
 * Binds a text input to a `number | null` control. Accepts `$`, `,` and spaces, rounds to cents,
 * and shows two decimals once the field loses focus.
 *
 * Errors: `currencyFormat` when the text isn't an amount, and `min` (the same shape Angular's
 * `MinValidator` gives a number input) when the amount is below `min`.
 */
@Directive({
  selector: 'input[appMoneyInput]',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInputDirective), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => MoneyInputDirective), multi: true },
  ],
  host: {
    '(input)': 'handleInput()',
    '(blur)': 'handleBlur()',
  },
})
export class MoneyInputDirective implements ControlValueAccessor, Validator {
  readonly min = input<string | number | null | undefined>(undefined);

  private readonly el: HTMLInputElement = inject(ElementRef).nativeElement;
  private parsed = true;
  private value: number | null = null;
  private onChange: (value: number | null) => void = () => {};
  private onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  constructor() {
    effect(() => {
      this.min();
      untracked(() => this.onValidatorChange());
    });
  }

  writeValue(value: number | null | undefined): void {
    this.value = value ?? null;
    this.parsed = true;
    this.el.value = value == null ? '' : String(value);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.el.disabled = disabled;
  }

  validate(control: AbstractControl): ValidationErrors | null {
    if (!this.parsed) return { currencyFormat: true };
    const min = toNumber(this.min());
    const actual = control.value;
    if (min !== null && typeof actual === 'number' && actual < min) {
      return { min: { min, actual } };
    }
    return null;
  }

  protected handleInput(): void {
    const text = this.el.value.replace(/[$,\s]/g, '');
    this.parsed = text === '' || AMOUNT.test(text);
    this.value = text === '' || !this.parsed ? null : Math.round(Number(text) * 100) / 100;
    this.onChange(this.value);
  }

  protected handleBlur(): void {
    if (this.parsed && this.value !== null) this.el.value = this.value.toFixed(2);
    this.onTouched();
  }
}

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
