import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { SettingsService } from '../core/settings.service';
import { FALLBACK, LocationService } from '../core/location.service';
import { NotifyService } from '../core/notify.service';
import { Provider, Settings } from '../core/models';

@Component({
  selector: 'sw-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = cfg.settings();
    <header class="d-head">
      <h2>Settings</h2>
      <button class="icon-btn" (click)="close.emit()" aria-label="Close settings">✕</button>
    </header>

    <section class="group">
      <h3>Your location</h3>
      <p class="muted small mono">{{ loc.location().lat.toFixed(4) }}, {{ loc.location().lon.toFixed(4) }} — {{ loc.location().label }}
        @if (loc.location().accuracyM) { (±{{ loc.location().accuracyM! | number: '1.0-0' }} m) }</p>
      <div class="row">
        <button class="btn" (click)="loc.locate()" [disabled]="loc.state() === 'locating'">
          {{ loc.state() === 'locating' ? 'Locating…' : '◎ Use my location' }}</button>
        <button class="btn ghost" (click)="useFallback()">Odisha (link centre)</button>
      </div>
      <label class="field">
        <span>Coordinates or a Flightradar24 link</span>
        <div class="row">
          <input #coord type="text" placeholder="20.55, 84.03  or  flightradar24.com/20.55,84.03/6"
                 (keydown.enter)="applyCoords(coord.value)" />
          <button class="btn" (click)="applyCoords(coord.value)">Set</button>
        </div>
      </label>
      @if (locMsg() || loc.message()) { <p class="warn small">{{ locMsg() || loc.message() }}</p> }
    </section>

    <section class="group">
      <h3>Search area</h3>
      <label class="field"><span>Radius: <b class="mono">{{ s.radiusKm }} km</b></span>
        <input type="range" min="5" max="250" step="5" [value]="s.radiusKm" (change)="num('radiusKm', $event)" /></label>
      <label class="field"><span>"Overhead" means within <b class="mono">{{ s.overheadKm }} km</b></span>
        <input type="range" min="1" max="20" step="1" [value]="s.overheadKm" (input)="num('overheadKm', $event)" /></label>
      <label class="field"><span>Refresh every</span>
        <select [value]="s.refreshSec" (change)="num('refreshSec', $event)">
          @for (n of [5, 10, 15, 30, 60]; track n) { <option [value]="n" [selected]="n === s.refreshSec">{{ n }} seconds</option> }
        </select></label>
      <label class="check"><input type="checkbox" [checked]="s.hideGround" (change)="bool('hideGround', $event)" /> Hide aircraft on the ground</label>
    </section>

    <section class="group">
      <h3>Data source</h3>
      <div class="seg" role="radiogroup">
        @for (p of providers; track p.id) {
          <label [class.on]="s.provider === p.id"><input type="radio" name="prov" [checked]="s.provider === p.id" (change)="setProvider(p.id)" />
            <b>{{ p.label }}</b><small>{{ p.hint }}</small></label>
        }
      </div>
    </section>

    <section class="group">
      <h3>Notify me about</h3>
      <label class="check"><input type="checkbox" [checked]="s.ruleRare" (change)="bool('ruleRare', $event)" /> Rare &amp; giant aircraft (A380, 747, An-124, Beluga, MD-11…)</label>
      <label class="check"><input type="checkbox" [checked]="s.ruleMilitary" (change)="bool('ruleMilitary', $event)" /> Military aircraft</label>
      <label class="check"><input type="checkbox" [checked]="s.ruleEmergency" (change)="bool('ruleEmergency', $event)" /> Emergency squawks (7500 / 7600 / 7700)</label>
      <label class="check"><input type="checkbox" [checked]="s.ruleOverhead" (change)="bool('ruleOverhead', $event)" /> Anything passing overhead</label>
      <label class="check"><input type="checkbox" [checked]="s.ruleLow" (change)="bool('ruleLow', $event)" /> Low flying, below
        <input class="inline mono" type="number" min="500" max="20000" step="500" [value]="s.lowFt" (change)="num('lowFt', $event)" /> ft</label>
      <label class="field"><span>Watchlist — callsigns, flight numbers, registrations, type or airline codes</span>
        <input type="text" placeholder="e.g. UAE, A388, VT-ANA, AI101" [value]="s.watchlist" (change)="text('watchlist', $event)" /></label>
      <div class="row">
        <label class="check"><input type="checkbox" [checked]="s.notifySound" (change)="bool('notifySound', $event)" /> Sound</label>
        <label class="check"><input type="checkbox" [checked]="s.notifyBrowser" (change)="bool('notifyBrowser', $event)" /> System notifications when tab is in background</label>
      </div>
      @if (s.notifyBrowser && notify.permission() !== 'granted') {
        @if (notify.permission() === 'unsupported') { <p class="muted small">This browser doesn't support system notifications — in-app alerts still work.</p> }
        @else if (notify.permission() === 'denied') { <p class="warn small">Notifications are blocked for this site in your browser settings.</p> }
        @else { <button class="btn" (click)="notify.requestPermission()">Allow notifications</button> }
      }
    </section>

    <button class="btn ghost small" (click)="cfg.reset()">Reset to defaults</button>
  `,
  imports: [DecimalPipe],
})
export class SettingsPanelComponent {
  protected cfg = inject(SettingsService);
  protected loc = inject(LocationService);
  protected notify = inject(NotifyService);
  readonly close = output<void>();
  protected locMsg = signal('');

  protected readonly providers: { id: Provider; label: string; hint: string }[] = [
    { id: 'auto', label: 'Auto', hint: 'Flightradar24, fall back to adsb.lol' },
    { id: 'fr24', label: 'Flightradar24', hint: 'Richest data: routes, photos' },
    { id: 'adsblol', label: 'adsb.lol', hint: 'Open community ADS-B feed' },
    { id: 'demo', label: 'Demo', hint: 'Simulated traffic, works offline' },
  ];

  protected num(k: keyof Settings, e: Event) {
    this.cfg.patch({ [k]: +(e.target as HTMLInputElement).value } as Partial<Settings>);
  }
  protected bool(k: keyof Settings, e: Event) {
    this.cfg.patch({ [k]: (e.target as HTMLInputElement).checked } as Partial<Settings>);
  }
  protected text(k: keyof Settings, e: Event) {
    this.cfg.patch({ [k]: (e.target as HTMLInputElement).value } as Partial<Settings>);
  }
  protected setProvider(p: Provider) {
    this.cfg.patch({ provider: p });
  }
  protected useFallback() {
    this.loc.setManual(FALLBACK.lat, FALLBACK.lon, FALLBACK.label);
  }
  protected applyCoords(v: string) {
    const p = this.loc.parse(v);
    if (!p) return this.locMsg.set('Paste "lat, lon" or a Flightradar24 map link.');
    this.locMsg.set('');
    if (this.loc.setManual(p.lat, p.lon)) this.locMsg.set('');
  }
}
