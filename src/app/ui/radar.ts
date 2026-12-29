import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, output, viewChild,
} from '@angular/core';
import { ViewAircraft } from '../core/models';
import { SoundService } from '../core/sound.service';
import { bearingDeg, distanceKm } from '../core/geo';
import { fmt } from './fmt';

export const PLANE_PATH =
  'M0,-7 L1.3,-2 L7,1.2 L7,2.6 L1.3,1.2 L1,5 L3,6.4 L3,7.3 L0,6.5 L-3,7.3 L-3,6.4 L-1,5 L-1.3,1.2 L-7,2.6 L-7,1.2 L-1.3,-2 Z';

const R = 100;
/** sweep afterglow: 24 slices fading behind the beam */
const WEDGE = Array.from({ length: 24 }, (_, i) => {
  const a0 = (-(i + 1) * 2.2 * Math.PI) / 180, a1 = (-i * 2.2 * Math.PI) / 180;
  const p = (a: number) => `${(R * Math.sin(a)).toFixed(2)},${(-R * Math.cos(a)).toFixed(2)}`;
  return { d: `M0,0 L${p(a0)} A${R},${R} 0 0,1 ${p(a1)} Z`, o: +(0.22 * Math.pow(1 - i / 24, 1.8)).toFixed(3) };
});
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

@Component({
  selector: 'sw-radar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg #svg viewBox="-128 -128 256 256" role="img"
         [attr.aria-label]="(mode() === 'sky' ? 'Sky dome view' : 'Radar map') + ', ' + plotted().length + ' aircraft'">
      <defs>
        <radialGradient id="scope" cx="50%" cy="50%" r="50%">
          <stop offset="0%" class="scope-1" />
          <stop offset="70%" class="scope-2" />
          <stop offset="100%" class="scope-3" />
        </radialGradient>
        <radialGradient id="vignette" cx="50%" cy="50%" r="50%">
          <stop offset="75%" stop-color="#000" stop-opacity="0" />
          <stop offset="100%" stop-color="#000" stop-opacity=".55" />
        </radialGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.6" /></filter>
        <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0V10" fill="none" class="grid-line" stroke-opacity=".05" stroke-width=".4" />
        </pattern>
        <clipPath id="scopeClip"><circle r="100" /></clipPath>
      </defs>

      <!-- bezel -->
      <circle r="122" class="bezel" />
      <circle r="108" class="bezel-inner" />
      @for (t of ticks; track t) {
        <line [attr.transform]="'rotate(' + t + ')'" [attr.y1]="-108" [attr.y2]="t % 30 === 0 ? -101 : t % 10 === 0 ? -103.5 : -105.5"
              [class.major]="t % 30 === 0" class="tick" />
      }
      @for (t of degLabels; track t) {
        <text class="deg" [attr.transform]="'rotate(' + t + ') translate(0,-113) rotate(' + -t + ')'" dy="2">{{ degText(t) }}</text>
      }

      <g clip-path="url(#scopeClip)">
        <circle r="100" fill="url(#scope)" />
        <rect x="-100" y="-100" width="200" height="200" fill="url(#grid)" />
        @for (r of rings(); track r.r) {
          <circle [attr.r]="r.r" class="ring" />
        }
        <line x1="-100" y1="0" x2="100" y2="0" class="axis" />
        <line x1="0" y1="-100" x2="0" y2="100" class="axis" />
        <line x1="-70.7" y1="-70.7" x2="70.7" y2="70.7" class="axis faint" />
        <line x1="-70.7" y1="70.7" x2="70.7" y2="-70.7" class="axis faint" />
        @if (mode() === 'map' && overheadR() > 0) { <circle [attr.r]="overheadR()" class="overhead-zone" /> }
        @if (mode() === 'sky') { <circle r="8" class="zenith" /> }

        <!-- trails -->
        @if (mode() === 'map' && showTrails()) {
          @for (p of plotted(); track p.a.id) {
            @if (p.trail) {
              <polyline [attr.points]="p.trail" class="trail" [attr.stroke]="p.color" />
            }
          }
        }

        <!-- sweep -->
        <g #sweep class="sweep" [class.off]="reduced">
          @for (w of wedge; track $index) { <path [attr.d]="w.d" [attr.fill-opacity]="w.o" class="wedge" /> }
          <line x1="0" y1="0" x2="0" y2="-100" class="beam" filter="url(#glow)" />
        </g>
        <circle r="100" fill="url(#vignette)" pointer-events="none" />
      </g>

      @for (r of rings(); track r.r) {
        <text class="ring-label" [attr.x]="r.r * 0.3827 + 1.5" [attr.y]="-r.r * 0.9239 + 5">{{ r.label }}</text>
      }
      <text class="cardinal" x="0" y="-92" dy="2">N</text>
      <text class="cardinal" [attr.x]="mode() === 'sky' ? -92 : 92" y="0" dy="2">E</text>
      <text class="cardinal" x="0" y="92" dy="2">S</text>
      <text class="cardinal" [attr.x]="mode() === 'sky' ? 92 : -92" y="0" dy="2">W</text>

      <!-- aircraft -->
      @for (p of plotted(); track p.a.id) {
        <g class="ac" [class.sel]="p.a.id === selectedId()" [class.hot]="p.a.interesting.length > 0"
           [attr.data-id]="p.a.id" [attr.data-ang]="p.ang" [attr.data-brg]="p.a.bearing" [attr.data-alt]="p.a.altFt ?? 0"
           [attr.data-near]="p.near" [attr.data-hot]="p.a.interesting.length ? 1 : 0"
           [attr.transform]="'translate(' + p.x + ',' + p.y + ')'"
           (click)="pick(p.a.id)" (keydown.enter)="pick(p.a.id)" tabindex="0"
           [attr.aria-label]="fmt.name(p.a) + ', ' + fmt.km(p.a.distKm) + ' ' + fmt.dir(p.a.bearing) + ', ' + fmt.alt(p.a)">
          <circle r="8" class="flash" [attr.fill]="p.color" />
          @if (p.a.interesting.length) { <circle r="9" class="halo" /> }
          @if (p.a.id === selectedId()) {
            <g class="sel-brackets"><path d="M-12,-7 V-12 H-7 M7,-12 H12 V-7 M12,7 V12 H7 M-7,12 H-12 V7" /></g>
          }
          <path [attr.d]="plane" [attr.transform]="'rotate(' + p.rot + ') scale(' + (p.a.heavy ? 0.95 : 0.74) + ')'"
                [attr.fill]="p.color" filter="url(#glow)" class="glyph" />
          @if (p.label) {
            <g class="tag" [attr.transform]="p.x > 55 ? 'translate(-10,0)' : 'translate(10,0)'" [attr.text-anchor]="p.x > 55 ? 'end' : 'start'">
              <text class="ac-label" y="-4">{{ fmt.name(p.a) }}</text>
              <text class="ac-sub" y="3.5">{{ fl(p.a) }}{{ p.a.vsFpm > 400 ? ' ▲' : p.a.vsFpm < -400 ? ' ▼' : '' }}</text>
            </g>
          }
        </g>
      }

      <g class="me" pointer-events="none">
        @if (mode() === 'map') {
          <circle r="2.6" class="me-dot" />
          <circle r="2.6" class="me-ping" />
        } @else {
          <text class="zenith-label" y="12">ZENITH</text>
        }
      </g>
    </svg>
  `,
})
export class RadarComponent {
  private sound = inject(SoundService);
  readonly aircraft = input.required<ViewAircraft[]>();
  readonly radiusKm = input.required<number>();
  readonly overheadKm = input(5);
  readonly selectedId = input<string | null>(null);
  readonly center = input.required<{ lat: number; lon: number }>();
  readonly mode = input<'map' | 'sky'>('map');
  readonly showTrails = input(true);
  readonly sweepSec = input(4);
  readonly select = output<string>();

  private svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  private sweepEl = viewChild.required<ElementRef<SVGGElement>>('sweep');

  protected readonly fmt = fmt;
  protected readonly plane = PLANE_PATH;
  protected readonly wedge = WEDGE;
  protected readonly ticks = TICKS;
  protected readonly degLabels = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  protected readonly reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly overheadR = computed(() => Math.min(100, (this.overheadKm() / this.radiusKm()) * 100));

  protected readonly rings = computed(() => {
    if (this.mode() === 'sky') {
      return [
        { r: 100, label: '0° horizon' }, { r: 66.7, label: '30°' }, { r: 33.3, label: '60°' },
      ];
    }
    return [0.25, 0.5, 0.75, 1].map((f) => {
      const km = this.radiusKm() * f;
      return { r: f * 100, label: km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km` };
    });
  });

  protected readonly plotted = computed(() => {
    const Rkm = this.radiusKm();
    const sel = this.selectedId();
    const sky = this.mode() === 'sky';
    const c = this.center();
    const list = this.aircraft().filter((a) => !sky || (!a.onGround && a.elevationDeg > 0));
    return list.map((a, i) => {
      const r = sky ? ((90 - Math.min(90, a.elevationDeg)) / 90) * 100 : Math.min(1, a.distKm / Rkm) * 100;
      const rad = (a.bearing * Math.PI) / 180;
      // looking up at the sky east and west swap, like a star chart
      const x = +((sky ? -1 : 1) * r * Math.sin(rad)).toFixed(2);
      const y = +(-r * Math.cos(rad)).toFixed(2);
      const ang = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
      let trail = '';
      if (!sky && a.trail.length > 1) {
        trail = [...a.trail, [a.lat, a.lon] as [number, number]].map(([la, lo]) => {
          const d = Math.min(1.15, distanceKm(c.lat, c.lon, la, lo) / Rkm) * 100;
          const b = (bearingDeg(c.lat, c.lon, la, lo) * Math.PI) / 180;
          return `${(d * Math.sin(b)).toFixed(1)},${(-d * Math.cos(b)).toFixed(1)}`;
        }).join(' ');
      }
      return {
        a, x, y, ang: +ang.toFixed(1), trail,
        rot: sky ? (360 - a.track) % 360 : a.track,
        near: +(1 - Math.min(1, a.distKm / Rkm)).toFixed(2),
        color: fmt.altColor(a.altFt, a.onGround),
        label: i < 7 || a.id === sel || a.interesting.length > 0,
      };
    }).reverse();
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (this.reduced) return;
      const hits = new Map<string, number>();
      let prev = -1;
      let raf = 0;
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        const P = this.sweepSec() * 1000;
        const angle = ((now % P) / P) * 360;
        this.sweepEl().nativeElement.setAttribute('transform', `rotate(${angle.toFixed(2)})`);
        if (prev >= 0 && angle < prev) this.sound.sweepPing();
        const sel = this.selectedId();
        const nodes = this.svg().nativeElement.querySelectorAll<SVGGElement>('g.ac');
        for (const el of nodes) {
          const id = el.dataset['id']!;
          const a = +el.dataset['ang']!;
          if (prev >= 0 && crossed(prev, angle, a)) {
            hits.set(id, now);
            this.sound.blip(+el.dataset['brg']!, +el.dataset['alt']!, +el.dataset['near']!, el.dataset['hot'] === '1');
          } else if (!hits.has(id)) {
            hits.set(id, now - P * ((angle - a + 360) % 360) / 360); // seed so new contacts fade naturally
          }
          const age = now - hits.get(id)!;
          const floor = id === sel ? 0.95 : el.dataset['hot'] === '1' ? 0.6 : 0.32;
          el.style.opacity = Math.max(floor, Math.exp(-age / (P * 0.6))).toFixed(3);
          const flash = el.firstElementChild as SVGCircleElement | null;
          if (flash) flash.style.opacity = Math.max(0, 0.4 * Math.exp(-age / 240)).toFixed(3);
        }
        prev = angle;
      };
      raf = requestAnimationFrame(frame);
      destroyRef.onDestroy(() => cancelAnimationFrame(raf));
    });
  }

  protected pick(id: string) {
    this.sound.tick();
    this.select.emit(id);
  }

  protected fl(a: ViewAircraft) {
    if (a.onGround) return 'GND';
    return a.altFt == null ? '' : a.altFt >= 10000 ? 'FL' + Math.round(a.altFt / 100) : Math.round(a.altFt).toLocaleString('en-US') + ' ft';
  }

  protected degText(t: number) {
    return String(this.mode() === 'sky' ? (360 - t) % 360 : t).padStart(3, '0');
  }
}

function crossed(prev: number, cur: number, a: number) {
  return cur >= prev ? a > prev && a <= cur : a > prev || a <= cur;
}
