import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { LogbookService } from '../core/logbook.service';
import { fmt } from './fmt';

@Component({
  selector: 'sw-logbook',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DecimalPipe],
  template: `
    @let st = log.stats();
    <header class="d-head">
      <div>
        <div class="eyebrow">Spotter's logbook</div>
        <h2>{{ st.total | number }} aircraft</h2>
        <div class="muted small">Every aircraft that came within range, saved on this device.</div>
      </div>
      <button class="icon-btn" (click)="close.emit()" aria-label="Close logbook">✕</button>
    </header>

    <dl class="log-kpis">
      <div><dt>Today</dt><dd class="mono">{{ st.today }}</dd></div>
      <div><dt>Types</dt><dd class="mono">{{ st.types }}</dd></div>
      <div><dt>Airlines</dt><dd class="mono">{{ st.airlines }}</dd></div>
    </dl>
    @if (st.closest) {
      <div class="records">
        <div><span class="eyebrow">Closest pass</span><b class="mono">{{ st.closest.name }}</b><span class="muted small">{{ fmt.km(st.closest.closestKm) }} · {{ st.closest.model || st.closest.typeCode }}</span></div>
        @if (st.highest) {
          <div><span class="eyebrow">Highest</span><b class="mono">{{ st.highest.name }}</b><span class="muted small">{{ st.highest.maxAltFt | number }} ft · {{ st.highest.model || st.highest.typeCode }}</span></div>
        }
      </div>
    }

    <div class="list-tools">
      <div class="search"><span aria-hidden="true">⌕</span>
        <input type="search" placeholder="Search logbook" [value]="q()" (input)="q.set($any($event.target).value)" aria-label="Search logbook" /></div>
      <label class="check small"><input type="checkbox" [checked]="starOnly()" (change)="starOnly.set($any($event.target).checked)" /> ★ only</label>
    </div>

    @if (!rows().length) {
      <p class="muted empty">No entries yet — aircraft are logged automatically as they come into range.</p>
    }
    <ul class="log-list">
      @for (e of rows(); track e.key) {
        <li>
          <div>
            <b class="mono">{{ e.name }}</b>
            @if (e.route) { <span class="route mono">{{ e.route }}</span> }
            @if (e.demo) { <span class="chip demo">demo</span> }
            @for (t of e.tags.slice(0, 1); track t) { <span class="chip">★ {{ t }}</span> }
            <div class="muted small">{{ e.airline || 'Unknown operator' }} · {{ e.model || e.typeCode || 'Unknown type' }}{{ e.registration ? ' · ' + e.registration : '' }}</div>
          </div>
          <div class="right mono small">
            <div>{{ fmt.km(e.closestKm) }}</div>
            <div class="muted">{{ e.lastSeen | date: 'd MMM, HH:mm' }}{{ e.sightings > 1 ? ' · ×' + e.sightings : '' }}</div>
          </div>
        </li>
      }
    </ul>
    @if (filtered().length > rows().length) {
      <button class="btn ghost small" (click)="limit.set(limit() + 100)">Show more ({{ filtered().length - rows().length }})</button>
    }

    <div class="row foot-actions">
      <button class="btn" (click)="download()" [disabled]="!st.total">⇩ Export CSV</button>
      @if (confirming()) {
        <button class="btn danger" (click)="log.clear(); confirming.set(false)">Yes, clear everything</button>
        <button class="btn ghost" (click)="confirming.set(false)">Cancel</button>
      } @else {
        <button class="btn ghost" (click)="confirming.set(true)" [disabled]="!log.entries().length">Clear logbook</button>
      }
    </div>
  `,
})
export class LogbookPanelComponent {
  protected log = inject(LogbookService);
  readonly close = output<void>();
  protected readonly fmt = fmt;
  protected q = signal('');
  protected starOnly = signal(false);
  protected limit = signal(100);
  protected confirming = signal(false);

  protected filtered = computed(() => {
    const q = this.q().trim().toUpperCase();
    return this.log.entries().filter((e) =>
      (!this.starOnly() || e.tags.length) &&
      (!q || [e.name, e.callsign, e.registration, e.typeCode, e.model, e.airline, e.route].some((x) => (x || '').toUpperCase().includes(q))));
  });
  protected rows = computed(() => this.filtered().slice(0, this.limit()));

  protected download() {
    const blob = new Blob([this.log.exportCsv()], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `skywatch-logbook-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
