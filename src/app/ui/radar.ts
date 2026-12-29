import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ViewAircraft } from '../core/models';
import { fmt } from './fmt';

export const PLANE_PATH =
  'M0,-7 L1.3,-2 L7,1.2 L7,2.6 L1.3,1.2 L1,5 L3,6.4 L3,7.3 L0,6.5 L-3,7.3 L-3,6.4 L-1,5 L-1.3,1.2 L-7,2.6 L-7,1.2 L-1.3,-2 Z';

@Component({
  selector: 'sw-radar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="-120 -120 240 240" role="img" [attr.aria-label]="'Sky radar, ' + aircraft().length + ' aircraft within ' + radiusKm() + ' kilometres'">
      <defs>
        <radialGradient id="sky" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#16244a" />
          <stop offset="100%" stop-color="#0a1124" />
        </radialGradient>
        <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#5ee1ff" stop-opacity="0" />
          <stop offset="100%" stop-color="#5ee1ff" stop-opacity=".22" />
        </linearGradient>
      </defs>
      <circle r="104" fill="url(#sky)" />
      <g class="sweep"><path d="M0,0 L0,-104 A104,104 0 0,1 52,-90 Z" fill="url(#sweep)" /></g>
      @for (r of rings; track r) {
        <circle [attr.r]="r * 100" class="ring" />
        <text class="ring-label" [attr.x]="3" [attr.y]="-r * 100 + 7">{{ ringLabel(r) }}</text>
      }
      @if (overheadR() > 0) {
        <circle [attr.r]="overheadR()" class="overhead-zone" />
      }
      <line x1="-104" y1="0" x2="104" y2="0" class="axis" />
      <line x1="0" y1="-104" x2="0" y2="104" class="axis" />
      <text class="cardinal" x="0" y="-108">N</text>
      <text class="cardinal" x="112" y="3">E</text>
      <text class="cardinal" x="0" y="116">S</text>
      <text class="cardinal" x="-112" y="3">W</text>

      @for (p of plotted(); track p.a.id) {
        <g class="ac" [class.sel]="p.a.id === selectedId()" [class.hot]="p.a.interesting.length > 0"
           [attr.transform]="'translate(' + p.x + ',' + p.y + ')'"
           (click)="select.emit(p.a.id)" (keydown.enter)="select.emit(p.a.id)" tabindex="0"
           [attr.aria-label]="fmt.name(p.a) + ', ' + fmt.km(p.a.distKm) + ' ' + fmt.dir(p.a.bearing)">
          @if (p.a.interesting.length) { <circle r="9" class="halo" /> }
          @if (p.a.id === selectedId()) { <circle r="11" class="sel-ring" /> }
          <path [attr.d]="plane" [attr.transform]="'rotate(' + p.a.track + ') scale(.78)'" [attr.fill]="p.color" />
          @if (p.label) {
            <text class="ac-label" x="9" y="-5">{{ fmt.name(p.a) }}</text>
            <text class="ac-sub" x="9" y="2">{{ fl(p.a) }}</text>
          }
        </g>
      }
      <g class="me"><circle r="3.2" /><circle r="7" class="me-pulse" /></g>
    </svg>
  `,
})
export class RadarComponent {
  readonly aircraft = input.required<ViewAircraft[]>();
  readonly radiusKm = input.required<number>();
  readonly overheadKm = input(5);
  readonly selectedId = input<string | null>(null);
  readonly select = output<string>();

  protected readonly fmt = fmt;
  protected readonly plane = PLANE_PATH;
  protected readonly rings = [0.25, 0.5, 0.75, 1];

  protected readonly overheadR = computed(() => Math.min(100, (this.overheadKm() / this.radiusKm()) * 100));

  protected readonly plotted = computed(() => {
    const R = this.radiusKm();
    const sel = this.selectedId();
    return this.aircraft().map((a, i) => {
      const r = Math.min(1, a.distKm / R) * 100;
      const rad = (a.bearing * Math.PI) / 180;
      return {
        a,
        x: +(r * Math.sin(rad)).toFixed(2),
        y: +(-r * Math.cos(rad)).toFixed(2),
        color: fmt.altColor(a.altFt, a.onGround),
        label: i < 6 || a.id === sel || a.interesting.length > 0,
      };
    }).reverse(); // nearest drawn last = on top
  });

  protected fl(a: ViewAircraft) {
    if (a.onGround) return 'GND';
    return a.altFt == null ? '' : a.altFt >= 10000 ? 'FL' + Math.round(a.altFt / 100) : Math.round(a.altFt).toLocaleString('en-US') + ' ft';
  }

  protected ringLabel(r: number) {
    const km = this.radiusKm() * r;
    return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
  }
}
