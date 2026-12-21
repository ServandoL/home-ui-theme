import { Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MoneyInputDirective } from './money-input.directive';

let nextId = 0;

type NumericControl = FormControl<number | null> | FormControl<number>;

@Component({
  selector: 'app-currency-input',
  standalone: true,
  imports: [ReactiveFormsModule, MoneyInputDirective],
  templateUrl: 'currency-input.component.html',
})
export class CurrencyInputComponent {
  readonly control = input.required<NumericControl>();
  readonly label = input('');
  readonly required = input(false);
  readonly optionalLabel = input('');
  readonly placeholder = input('0.00');
  readonly min = input('0.01');
  /** @deprecated Ignored since 3.8.0: amounts are rounded to cents. */
  readonly step = input('0.01');
  readonly containerClass = input('');
  readonly inputClass = input('');
  readonly errorText = input('');
  /** The `<input>`'s id; the label points at it. Unique by default. */
  readonly inputId = input(`app-currency-input-${nextId++}`);

  protected readonly errorId = computed(() => `${this.inputId()}-error`);

  // FormControl reads its status and touched state untracked, so a computed() would never
  // update. Plain methods run on every change detection instead.
  invalid(): boolean {
    const control = this.control();
    return control.invalid && control.touched;
  }

  protected showError(): boolean {
    return !!this.errorText() && this.invalid();
  }

  inputClasses(): string {
    const classes = [
      'app-input w-full pl-8 pr-4 py-3 border rounded-xl text-base min-h-11',
      this.inputClass(),
    ].filter(Boolean);

    if (this.invalid()) {
      classes.push('app-input-invalid');
    }

    return classes.join(' ');
  }
}
