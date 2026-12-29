import { Injectable, effect, signal } from '@angular/core';
import { DEFAULT_SETTINGS, Settings } from './models';

const KEY = 'skywatch.settings.v1';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  readonly settings = signal<Settings>(this.load());

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.settings()));
      } catch {
        /* private mode — ignore */
      }
    });
  }

  patch(p: Partial<Settings>) {
    this.settings.update((s) => ({ ...s, ...p }));
  }

  reset() {
    this.settings.set({ ...DEFAULT_SETTINGS });
  }

  private load(): Settings {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    return { ...DEFAULT_SETTINGS };
  }
}
