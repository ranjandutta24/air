import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { TrackerService } from './core/tracker.service';
import { LocationService } from './core/location.service';
import { SettingsService } from './core/settings.service';
import { SoundService } from './core/sound.service';
import { LogbookService } from './core/logbook.service';
import { ThemeService } from './core/theme.service';
import { RadarComponent } from './ui/radar';
import { AircraftListComponent } from './ui/aircraft-list';
import { DetailComponent } from './ui/detail';
import { SettingsPanelComponent } from './ui/settings-panel';
import { LogbookPanelComponent } from './ui/logbook-panel';
import { ToastsComponent } from './ui/toasts';
import { fmt } from './ui/fmt';

type Panel = 'none' | 'settings' | 'logbook';
const RANGES = [10, 25, 50, 100, 200];

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, RadarComponent, AircraftListComponent, DetailComponent, SettingsPanelComponent, LogbookPanelComponent, ToastsComponent],
  templateUrl: './app.html',
  host: {
    '(document:keydown)': 'onKey($event)',
    '(document:fullscreenchange)': 'onFsChange()',
  },
})
export class App {
  protected t = inject(TrackerService);
  protected loc = inject(LocationService);
  protected cfg = inject(SettingsService);
  protected sound = inject(SoundService);
  protected log = inject(LogbookService);
  protected theme = inject(ThemeService);
  protected readonly fmt = fmt;
  protected readonly ranges = RANGES;

  private scope = viewChild<ElementRef<HTMLElement>>('scope');
  protected selectedId = signal<string | null>(null);
  protected panel = signal<Panel>('none');
  protected isFullscreen = signal(false);

  protected selected = computed(() => {
    const id = this.selectedId();
    return id ? (this.t.aircraft().find((a) => a.id === id) ?? null) : null;
  });
  /** what the full-screen HUD shows: selection, otherwise the nearest aircraft */
  protected focus = computed(() => this.selected() ?? this.t.aircraft()[0] ?? null);
  protected nearest = computed(() => this.t.aircraft()[0] ?? null);
  protected booting = computed(() => !this.t.lastUpdated() && !this.t.error());

  protected stats = computed(() => {
    const list = this.t.aircraft().filter((a) => !a.onGround);
    const highest = list.reduce((m, a) => ((a.altFt ?? 0) > (m?.altFt ?? -1) ? a : m), null as (typeof list)[number] | null);
    const fastest = list.reduce((m, a) => (a.gsKt > (m?.gsKt ?? -1) ? a : m), null as (typeof list)[number] | null);
    return { count: this.t.aircraft().length, highest, fastest, interesting: this.t.interestingCount() };
  });

  protected ago = computed(() => {
    const at = this.t.lastUpdated();
    if (!at) return '—';
    const s = Math.max(0, Math.round((this.t.now() - at) / 1000));
    return s < 2 ? 'just now' : `${s}s ago`;
  });
  protected countdown = computed(() => Math.max(0, Math.ceil((this.t.nextAt() - this.t.now()) / 1000)));
  protected progress = computed(() => {
    const total = this.cfg.settings().refreshSec * 1000;
    return Math.max(0, Math.min(1, 1 - (this.t.nextAt() - this.t.now()) / total));
  });
  protected sourceLabel = computed(() => {
    const s = this.t.source();
    return s === 'fr24' ? 'Flightradar24' : s === 'adsblol' ? 'adsb.lol' : s === 'demo' ? 'Demo data' : 'Connecting…';
  });
  protected clock = computed(() => {
    const d = new Date(this.t.now());
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  });

  constructor() {
    if (!new URLSearchParams(location.search).has('lat')) this.loc.locate();
  }

  protected select(id: string) {
    this.panel.set('none');
    this.selectedId.set(this.selectedId() === id ? null : id);
  }
  protected open(p: Panel) {
    this.selectedId.set(null);
    this.panel.set(this.panel() === p ? 'none' : p);
  }
  protected closePanels() {
    this.selectedId.set(null);
    this.panel.set('none');
  }

  protected toggleSound() {
    const on = !this.cfg.settings().radarSound;
    if (on) this.sound.unlock();
    this.cfg.patch({ radarSound: on });
  }
  protected setView(v: 'map' | 'sky') {
    this.cfg.patch({ view: v });
  }
  protected setRange(km: number) {
    this.cfg.patch({ radiusKm: km });
  }
  protected zoom(dir: 1 | -1) {
    const r = this.cfg.settings().radiusKm;
    const idx = RANGES.findIndex((x) => x >= r);
    const i = Math.max(0, Math.min(RANGES.length - 1, (idx < 0 ? RANGES.length - 1 : idx) + dir));
    this.setRange(RANGES[i]);
  }
  protected async toggleFullscreen() {
    const el = this.scope()?.nativeElement;
    if (!el) return;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await el.requestFullscreen?.().catch(() => undefined);
  }

  protected onFsChange() {
    this.isFullscreen.set(!!document.fullscreenElement);
  }

  protected onKey(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement)?.tagName;
    if (e.key === 'Escape') return this.closePanels();
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const list = this.t.aircraft();
    const step = (d: number) => {
      if (!list.length) return;
      const i = list.findIndex((a) => a.id === this.selectedId());
      const n = list[(i + d + list.length) % list.length];
      this.panel.set('none');
      this.selectedId.set(n.id);
      this.sound.tick();
    };
    const actions: Record<string, () => void> = {
      r: () => this.t.refresh(),
      ' ': () => this.t.togglePause(),
      v: () => this.setView(this.cfg.settings().view === 'map' ? 'sky' : 'map'),
      s: () => this.toggleSound(),
      f: () => this.toggleFullscreen(),
      l: () => this.open('logbook'),
      t: () => this.theme.toggle(),
      j: () => step(1),
      k: () => step(-1),
      '+': () => this.zoom(-1),
      '=': () => this.zoom(-1),
      '-': () => this.zoom(1),
      '/': () => document.getElementById('ac-search')?.focus(),
    };
    const fn = actions[k];
    if (fn) {
      e.preventDefault();
      fn();
    }
  }
}
