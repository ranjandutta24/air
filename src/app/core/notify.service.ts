import { Injectable, inject, signal } from '@angular/core';
import { ViewAircraft } from './models';
import { SettingsService } from './settings.service';
import { compass } from './geo';

export interface Toast {
  id: number;
  flightId: string;
  title: string;
  body: string;
  tone: 'info' | 'rare' | 'alert';
}

const COOLDOWN_MS = 30 * 60_000;

@Injectable({ providedIn: 'root' })
export class NotifyService {
  private settings = inject(SettingsService);
  private seen = new Map<string, number>();
  private nextId = 1;
  private audio?: AudioContext;
  readonly toasts = signal<Toast[]>([]);
  readonly permission = signal<NotificationPermission | 'unsupported'>(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  );

  async requestPermission() {
    if (typeof Notification === 'undefined') return;
    this.permission.set(await Notification.requestPermission());
  }

  /** Called after every refresh with the enriched aircraft list. */
  check(list: ViewAircraft[]) {
    const now = Date.now();
    const fresh: Toast[] = [];
    for (const a of list) {
      if (!a.interesting.length) continue;
      const key = `${a.hex || a.id}|${a.interesting[0]}`;
      const last = this.seen.get(key);
      if (last && now - last < COOLDOWN_MS) continue;
      this.seen.set(key, now);
      const name = a.flightNo || a.callsign || a.registration || a.hex.toUpperCase();
      const body = [
        a.modelName, a.airlineName,
        a.altFt != null ? `${Math.round(a.altFt).toLocaleString()} ft` : '',
        `${a.distKm.toFixed(1)} km ${compass(a.bearing)}`,
      ].filter(Boolean).join(' · ');
      const tone: Toast['tone'] = a.interesting.some((r) => r.startsWith('Squawk')) ? 'alert'
        : a.interesting.some((r) => r === 'Overhead now' || r === 'Watchlist') ? 'info' : 'rare';
      fresh.push({ id: this.nextId++, flightId: a.id, title: `${a.interesting[0]} · ${name}`, body, tone });
    }
    // emergencies first, then everything else in distance order
    fresh.sort((x, y) => (x.tone === 'alert' ? 0 : 1) - (y.tone === 'alert' ? 0 : 1));
    if (fresh.length > 2) {
      const [top, ...rest] = fresh;
      // newest toast is shown on top, so push the summary first and the most important one last
      this.push({
        id: this.nextId++, flightId: rest[0].flightId, tone: 'info',
        title: `+${rest.length} more interesting aircraft nearby`,
        body: rest.map((t) => t.title.split(' · ').pop()).join(', '),
      });
      this.push(top);
      this.browser(`${fresh.length} interesting aircraft nearby`, fresh.map((t) => t.title).join('\n'), 'batch');
    } else {
      for (const t of fresh) {
        this.push(t);
        this.browser(t.title, t.body, t.flightId);
      }
    }
    // forget very old entries
    for (const [k, t] of this.seen) if (now - t > COOLDOWN_MS * 4) this.seen.delete(k);
  }

  dismiss(id: number) {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }

  private push(t: Toast) {
    this.toasts.update((list) => [t, ...list].slice(0, 3));
    setTimeout(() => this.dismiss(t.id), 9_000);
    if (this.settings.settings().notifySound) this.beep(t.tone === 'alert');
  }

  private browser(title: string, body: string, tag: string) {
    const s = this.settings.settings();
    if (!s.notifyBrowser || this.permission() !== 'granted' || document.visibilityState === 'visible') return;
    try {
      new Notification(title, { body, tag, icon: 'favicon.ico' });
    } catch {
      /* some mobile browsers require a service worker; the in-app toast still shows */
    }
  }

  private beep(urgent: boolean) {
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = urgent ? 880 : 660;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.4);
    } catch {
      /* ignore */
    }
  }
}
