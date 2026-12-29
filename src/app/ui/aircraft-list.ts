import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FilterKey, SortKey, ViewAircraft } from '../core/models';
import { SettingsService } from '../core/settings.service';
import { LogbookService } from '../core/logbook.service';
import { fmt } from './fmt';
import { PLANE_PATH } from './radar';

const FILTERS: { id: FilterKey; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'interesting', label: '★ Interesting' },
  { id: 'heavy', label: 'Wide-body' },
  { id: 'climbing', label: '▲ Climbing' },
  { id: 'descending', label: '▼ Descending' },
  { id: 'military', label: 'Military' },
];

@Component({
  selector: 'sw-aircraft-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="list-tools">
      <div class="search">
        <span aria-hidden="true">⌕</span>
        <input id="ac-search" type="search" placeholder="Search flight, airline, type, reg…  ( / )" [value]="query()"
               (input)="query.set($any($event.target).value)" aria-label="Search aircraft" />
      </div>
      <select [value]="cfg.settings().sortBy" (change)="setSort($any($event.target).value)" aria-label="Sort by">
        <option value="distance" [selected]="cfg.settings().sortBy === 'distance'">Nearest</option>
        <option value="altitude" [selected]="cfg.settings().sortBy === 'altitude'">Lowest altitude</option>
        <option value="speed" [selected]="cfg.settings().sortBy === 'speed'">Fastest</option>
        <option value="approach" [selected]="cfg.settings().sortBy === 'approach'">Arriving soonest</option>
      </select>
    </div>
    <div class="filters" role="tablist" aria-label="Filter">
      @for (f of filters; track f.id) {
        <button role="tab" [attr.aria-selected]="filter() === f.id" [class.on]="filter() === f.id" (click)="filter.set(f.id)">
          {{ f.label }} <span class="n mono">{{ counts()[f.id] }}</span>
        </button>
      }
    </div>

    @if (!shown().length) {
      <div class="empty">
        <svg viewBox="-12 -12 24 24" aria-hidden="true"><path [attr.d]="plane" fill="currentColor" /></svg>
        @if (aircraft().length) {
          <p>Nothing matches this filter.</p>
          <button class="btn ghost small" (click)="filter.set('all'); query.set('')">Show all {{ aircraft().length }}</button>
        } @else {
          <p>No aircraft within {{ radiusKm() }} km right now.</p>
          <p class="muted">Try a larger range — quieter skies are common at night or away from air corridors.</p>
        }
      </div>
    }
    <ul class="list" role="listbox" aria-label="Nearby aircraft">
      @for (a of shown(); track a.id) {
        <li role="option" [attr.aria-selected]="a.id === selectedId()" [class.sel]="a.id === selectedId()"
            [class.hot]="a.interesting.length > 0" tabindex="0"
            (click)="select.emit(a.id)" (keydown.enter)="select.emit(a.id)">
          <div class="dirbadge" [style.--c]="fmt.altColor(a.altFt, a.onGround)">
            <svg viewBox="-10 -10 20 20" aria-hidden="true"><path [attr.d]="plane" [attr.transform]="'rotate(' + a.track + ')'" /></svg>
          </div>
          <div class="main">
            <div class="row1">
              <strong class="mono">{{ fmt.name(a) }}</strong>
              @if (a.origin || a.destination) {
                <span class="route mono">{{ a.origin || '???' }} → {{ a.destination || '???' }}</span>
              }
              @if (isNew(a)) { <span class="chip new">NEW</span> }
              @for (r of a.interesting.slice(0, 1); track r) { <span class="chip">★ {{ r }}</span> }
            </div>
            <div class="row2">{{ a.airlineName || (a.military ? 'Military' : 'Private / unknown operator') }} · {{ a.modelName || 'Unknown type' }}</div>
            <div class="altbar" aria-hidden="true"><span [style.width.%]="altPct(a)" [style.background]="fmt.altColor(a.altFt, a.onGround)"></span></div>
          </div>
          <div class="nums">
            <div class="mono big">{{ fmt.km(a.distKm) }}</div>
            <div class="mono small">{{ fmt.dir(a.bearing) }}</div>
            <div class="mono small">{{ fmt.alt(a) }}{{ a.vsFpm > 400 ? ' ▲' : a.vsFpm < -400 ? ' ▼' : '' }}</div>
          </div>
        </li>
      }
    </ul>
  `,
})
export class AircraftListComponent {
  protected cfg = inject(SettingsService);
  private log = inject(LogbookService);
  readonly aircraft = input.required<ViewAircraft[]>();
  readonly radiusKm = input.required<number>();
  readonly selectedId = input<string | null>(null);
  readonly select = output<string>();
  protected readonly fmt = fmt;
  protected readonly plane = PLANE_PATH;
  protected readonly filters = FILTERS;
  protected readonly filter = signal<FilterKey>('all');
  protected readonly query = signal('');

  protected readonly counts = computed(() => {
    const c = {} as Record<FilterKey, number>;
    for (const f of FILTERS) c[f.id] = this.aircraft().filter((a) => match(a, f.id)).length;
    return c;
  });

  protected readonly shown = computed(() => {
    const q = this.query().trim().toUpperCase();
    const f = this.filter();
    const list = this.aircraft().filter((a) => match(a, f) && (!q ||
      [a.flightNo, a.callsign, a.registration, a.typeCode, a.modelName, a.airlineName, a.origin, a.destination, a.hex]
        .some((x) => (x || '').toUpperCase().includes(q))));
    const by = this.cfg.settings().sortBy;
    const key = (a: ViewAircraft) =>
      by === 'altitude' ? (a.onGround ? -1 : (a.altFt ?? 1e6))
      : by === 'speed' ? -a.gsKt
      : by === 'approach' ? (a.approach?.approaching ? a.approach.inSec : 1e9 + a.distKm)
      : a.distKm;
    return [...list].sort((x, y) => key(x) - key(y));
  });

  protected setSort(v: SortKey) {
    this.cfg.patch({ sortBy: v });
  }

  protected altPct(a: ViewAircraft) {
    return a.onGround || a.altFt == null ? 2 : Math.max(3, Math.min(100, (a.altFt / 43000) * 100));
  }

  protected isNew(a: ViewAircraft) {
    const t = this.log.newThisSession().get((a.hex || a.id) + (a.source === 'demo' ? ':demo' : ''));
    return !!t && Date.now() - t < 3 * 60_000;
  }
}

function match(a: ViewAircraft, f: FilterKey): boolean {
  switch (f) {
    case 'interesting': return a.interesting.length > 0;
    case 'heavy': return a.heavy;
    case 'climbing': return a.vsFpm > 400;
    case 'descending': return a.vsFpm < -400;
    case 'military': return a.military;
    default: return true;
  }
}
