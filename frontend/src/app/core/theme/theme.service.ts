import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type AppTheme = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  readonly theme = signal<AppTheme>(this.readInitialTheme());

  constructor() {
    effect(() => {
      const current = this.theme();
      this.doc.documentElement.setAttribute('data-bs-theme', current);
      try {
        localStorage.setItem('fundrise_theme', current);
      } catch {
        // Ignore storage errors in restricted environments
      }
    });
  }

  toggle(): void {
    this.theme.update((t) => (t === 'light' ? 'dark' : 'light'));
  }

  private readInitialTheme(): AppTheme {
    try {
      return localStorage.getItem('fundrise_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }
}
