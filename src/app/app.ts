import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TrackerService } from './core/tracker.service';
import { LocationService } from './core/location.service';
import { SettingsService } from './core/settings.service';
import { RadarComponent } from './ui/radar';
import { AircraftListComponent } from './ui/aircraft-list';
import { DetailComponent } from './ui/detail';
import { SettingsPanelComponent } from './ui/settings-panel';
import { ToastsComponent } from './ui/toasts';
import { fmt } from './ui/fmt';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, RadarComponent, AircraftListComponent, DetailComponent, SettingsPanelComponent, ToastsComponent],
  templateUrl: './app.html',
  host: { '(document:keydown.escape)': 'closePanels()' },
})
export class App {
  protected t = inject(TrackerService);
  protected loc = inject(LocationService);
  protected cfg = inject(SettingsService);
  protected readonly fmt = fmt;

  protected selectedId = signal<string | null>(null);
  protected showSettings = signal(false);

  protected selected = computed(() => {
    const id = this.selectedId();
    return id ? (this.t.aircraft().find((a) => a.id === id) ?? null) : null;
  });

  protected nearest = computed(() => this.t.aircraft()[0] ?? null);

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

  protected sourceLabel = computed(() => {
    const s = this.t.source();
    return s === 'fr24' ? 'Flightradar24' : s === 'adsblol' ? 'adsb.lol' : s === 'demo' ? 'Demo data' : 'Connecting…';
  });

  constructor() {
    if (!new URLSearchParams(location.search).has('lat')) this.loc.locate();
  }

  protected select(id: string) {
    this.showSettings.set(false);
    this.selectedId.set(this.selectedId() === id ? null : id);
  }

  protected openSettings() {
    this.selectedId.set(null);
    this.showSettings.set(true);
  }

  protected closePanels() {
    this.selectedId.set(null);
    this.showSettings.set(false);
  }
}
