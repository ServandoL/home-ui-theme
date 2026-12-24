import { Component } from '@angular/core';
import { ShellComponent } from '@home/ui';

@Component({
  selector: 'app-root',
  imports: [ShellComponent],
  styleUrl: './app.css',
  template: `<app-shell />`,
})
export class App {}
