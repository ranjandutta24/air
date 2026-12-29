import { Injectable, effect, inject } from '@angular/core';
import { SettingsService } from './settings.service';
import { activeTheme } from '../ui/fmt';

const META: Record<string, string> = { blue: '#04081a', phosphor: '#010603' };

/** Applies the chosen theme as data-theme on <html> (blue is the default, so it sets no attribute). */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private cfg = inject(SettingsService);
  constructor() {
    effect(() => {
      const t = this.cfg.settings().theme ?? 'blue';
      activeTheme.set(t);
      const root = document.documentElement;
      if (t === 'blue') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', t);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t] ?? META['blue']);
    });
  }
  toggle() {
    this.cfg.patch({ theme: this.cfg.settings().theme === 'phosphor' ? 'blue' : 'phosphor' });
  }
}
