import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ViewAircraft } from '../core/models';
import { fmt } from './fmt';
import { PLANE_PATH } from './radar';

@Component({
  selector: 'sw-aircraft-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!aircraft().length) {
      <div class="empty">
        <svg viewBox="-12 -12 24 24" aria-hidden="true"><path [attr.d]="plane" fill="currentColor" /></svg>
        <p>No aircraft within {{ radiusKm() }} km right now.</p>
        <p class="muted">Try a larger radius in Settings — quieter skies are common at night or away from air corridors.</p>
      </div>
    }
    <ul class="list" role="listbox" aria-label="Nearby aircraft">
      @for (a of aircraft(); track a.id) {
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
              @for (r of a.interesting.slice(0, 1); track r) { <span class="chip">★ {{ r }}</span> }
            </div>
            <div class="row2">{{ a.airlineName || (a.military ? 'Military' : 'Private / unknown operator') }} · {{ a.modelName || 'Unknown type' }}</div>
          </div>
          <div class="nums">
            <div class="mono big">{{ fmt.km(a.distKm) }}</div>
            <div class="mono small">{{ fmt.dir(a.bearing) }} · {{ fmt.alt(a) }}</div>
          </div>
        </li>
      }
    </ul>
  `,
})
export class AircraftListComponent {
  readonly aircraft = input.required<ViewAircraft[]>();
  readonly radiusKm = input.required<number>();
  readonly selectedId = input<string | null>(null);
  readonly select = output<string>();
  protected readonly fmt = fmt;
  protected readonly plane = PLANE_PATH;
}
