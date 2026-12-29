import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, resource } from '@angular/core';
import { ViewAircraft } from '../core/models';
import { FlightDataService } from '../core/flight-data.service';
import { SettingsService } from '../core/settings.service';
import { compassWords } from '../core/geo';
import { fmt } from './fmt';

@Component({
  selector: 'sw-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let a = aircraft();
    @let d = details.value();
    <header class="d-head">
      <div>
        <div class="eyebrow">{{ d?.airlineName || a.airlineName || (a.military ? 'Military' : 'Operator unknown') }}</div>
        <h2 class="mono">{{ d?.flightNo || fmt.name(a) }}</h2>
        <div class="muted mono">{{ a.callsign }}{{ a.registration ? ' · ' + a.registration : '' }}</div>
      </div>
      <button class="icon-btn" (click)="close.emit()" aria-label="Close details">✕</button>
    </header>

    @if (a.interesting.length) {
      <div class="reasons">@for (r of a.interesting; track r) { <span class="chip">★ {{ r }}</span> }</div>
    }

    @if (d?.photo) {
      <figure class="photo">
        <img [src]="d!.photo" [alt]="(d?.modelText || a.modelName) + ' ' + a.registration" loading="lazy" referrerpolicy="no-referrer" />
        @if (d?.photoCredit) { <figcaption>© {{ d!.photoCredit }}</figcaption> }
      </figure>
    }

    <div class="model">{{ d?.modelText || a.modelName || 'Unknown aircraft type' }} <span class="muted mono">{{ a.typeCode }}</span></div>

    @if (a.origin || a.destination || d?.originCode) {
      <div class="route-card">
        <div><div class="iata mono">{{ d?.originCode || a.origin || '—' }}</div><div class="muted small">{{ d?.originCity || d?.originName || '' }}</div></div>
        <div class="route-line" aria-hidden="true"><span></span></div>
        <div class="right"><div class="iata mono">{{ d?.destCode || a.destination || '—' }}</div><div class="muted small">{{ d?.destCity || d?.destName || '' }}</div></div>
      </div>
      @if (d?.status) { <div class="muted small status">{{ d!.status }}</div> }
    }

    <section class="look">
      <svg viewBox="-50 -50 100 100" class="rose" aria-hidden="true">
        <circle r="44" class="rose-ring" />
        @for (t of ticks; track t) { <line [attr.transform]="'rotate(' + t + ')'" y1="-44" [attr.y2]="t % 90 === 0 ? -36 : -40" class="tick" /> }
        <text y="-28" class="rose-n">N</text>
        <g [attr.transform]="'rotate(' + a.bearing + ')'"><path d="M0,-34 L6,-14 L0,-18 L-6,-14 Z" class="arrow" /><line y1="-16" y2="0" class="arrow-tail" /></g>
        <circle r="2.5" class="rose-me" />
      </svg>
      <div>
        <div class="eyebrow">Where to look</div>
        <p class="look-text">
          Face <strong>{{ words() }}</strong> ({{ a.bearing | number: '1.0-0' }}°)
          @if (a.elevationDeg > 0.5) { and look <strong>{{ a.elevationDeg | number: '1.0-0' }}° up</strong> }
          @else { — it's <strong>near the horizon</strong> }
        </p>
        <p class="muted small">{{ fmt.km(a.distKm) }} away on the ground · {{ fmt.km(a.slantKm) }} line-of-sight</p>
      </div>
    </section>

    <dl class="stats">
      <div><dt>Altitude</dt><dd class="mono">{{ fmt.alt(a) }}<small>{{ fmt.altM(a) }}</small></dd></div>
      <div><dt>Ground speed</dt><dd class="mono">{{ fmt.speed(a.gsKt) }}</dd></div>
      <div><dt>Heading</dt><dd class="mono">{{ fmt.dir(a.track) }}</dd></div>
      <div><dt>Vertical</dt><dd class="mono">{{ fmt.vs(a.vsFpm) }}</dd></div>
      <div><dt>Approach</dt><dd>{{ fmt.approach(a) }}</dd></div>
      <div><dt>Squawk</dt><dd class="mono">{{ a.squawk || '—' }}</dd></div>
      <div><dt>ICAO 24-bit</dt><dd class="mono">{{ a.hex.toUpperCase() || '—' }}</dd></div>
      <div><dt>Data</dt><dd>{{ sourceName() }}</dd></div>
    </dl>

    <div class="links">
      <button class="btn" [class.on]="watched()" (click)="toggleWatch()">{{ watched() ? '★ On watchlist' : '☆ Add to watchlist' }}</button>
      @if (a.source === 'fr24') {
        <a class="btn ghost" [href]="'https://www.flightradar24.com/' + (a.callsign || a.registration) + '/' + a.id" target="_blank" rel="noopener">Open on Flightradar24 ↗</a>
      }
      @if (a.source !== 'demo' && a.hex) {
        <a class="btn ghost" [href]="'https://adsb.lol/?icao=' + a.hex" target="_blank" rel="noopener">Track on adsb.lol ↗</a>
      }
    </div>
    @if (details.isLoading()) { <p class="muted small">Loading flight details…</p> }
  `,
  imports: [DecimalPipe],
})
export class DetailComponent {
  private data = inject(FlightDataService);
  private cfg = inject(SettingsService);
  readonly aircraft = input.required<ViewAircraft>();
  readonly close = output<void>();
  protected readonly fmt = fmt;
  protected readonly ticks = Array.from({ length: 24 }, (_, i) => i * 15);

  /** Keyed on id only so the 1 Hz position updates don't refetch. */
  private readonly key = computed(() => this.aircraft().id);
  protected readonly details = resource({
    params: () => ({ id: this.key() }),
    loader: () => this.data.details(this.aircraft()),
  });

  private readonly watchKey = computed(() => {
    const a = this.aircraft();
    return (a.registration || a.callsign || a.hex).toUpperCase();
  });
  protected readonly watched = computed(() =>
    this.cfg.settings().watchlist.toUpperCase().split(/[,\s]+/).includes(this.watchKey()));
  protected toggleWatch() {
    const key = this.watchKey();
    const list = this.cfg.settings().watchlist.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
    const next = this.watched() ? list.filter((t) => t.toUpperCase() !== key) : [...list, key];
    this.cfg.patch({ watchlist: next.join(', ') });
  }

  protected readonly words = computed(() => compassWords(this.aircraft().bearing));
  protected readonly sourceName = computed(() =>
    ({ fr24: 'Flightradar24', adsblol: 'adsb.lol (open ADS-B)', demo: 'Demo simulation' })[this.aircraft().source],
  );
}
