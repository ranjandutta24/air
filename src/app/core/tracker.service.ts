import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Aircraft, Settings, Source, ViewAircraft } from './models';
import { FlightDataService } from './flight-data.service';
import { LocationService } from './location.service';
import { SettingsService } from './settings.service';
import { NotifyService } from './notify.service';
import { bearingDeg, closestApproach, destination, distanceKm, elevationDeg, slantKm } from './geo';
import { EMERGENCY_SQUAWKS, RARE_TYPES, airlineName, isHeavy, modelName } from './lookups';
import { LogbookService } from './logbook.service';

@Injectable({ providedIn: 'root' })
export class TrackerService {
  private data = inject(FlightDataService);
  private loc = inject(LocationService);
  private cfg = inject(SettingsService);
  private notify = inject(NotifyService);
  private logbook = inject(LogbookService);

  /** position history per aircraft id, oldest first */
  private history = signal(new Map<string, { pts: [number, number][]; at: number }>());

  private raw = signal<Aircraft[]>([]);
  /** 1 Hz clock used for dead-reckoning between polls and for the countdown. */
  readonly now = signal(Date.now());
  readonly loading = signal(false);
  readonly error = signal('');
  readonly note = signal('');
  readonly source = signal<Source | null>(null);
  readonly lastUpdated = signal<number | null>(null);
  readonly paused = signal(false);
  readonly nextAt = signal(0);
  private inflight = false;

  /** Everything inside the radius, nearest first, with geometry relative to the user. */
  readonly aircraft = computed<ViewAircraft[]>(() => {
    const me = this.loc.location();
    const s = this.cfg.settings();
    const nowS = this.now() / 1000;
    const hist = this.history();
    const out: ViewAircraft[] = [];
    for (const a of this.raw()) {
      if (s.hideGround && a.onGround) continue;
      // extrapolate along track since the position report (max 60 s)
      const dt = Math.min(60, Math.max(0, nowS - a.ts));
      const [lat, lon] = a.onGround || !a.gsKt ? [a.lat, a.lon] : destination(a.lat, a.lon, a.track, (a.gsKt * 1.852 * dt) / 3600);
      const distKm = distanceKm(me.lat, me.lon, lat, lon);
      if (distKm > s.radiusKm) continue;
      const bearing = bearingDeg(me.lat, me.lon, lat, lon);
      const v: ViewAircraft = {
        ...a, lat, lon, distKm, bearing,
        slantKm: slantKm(distKm, a.altFt),
        elevationDeg: elevationDeg(distKm, a.altFt),
        approach: a.onGround ? null : closestApproach(distKm, bearing, a.track, a.gsKt),
        airlineName: airlineName(a.airlineIcao, a.callsign),
        modelName: modelName(a.typeCode, a.descr),
        interesting: [],
        overhead: !a.onGround && distKm <= s.overheadKm,
        trail: hist.get(a.id)?.pts ?? [],
        heavy: isHeavy(a.typeCode),
      };
      v.interesting = reasons(v, s);
      out.push(v);
    }
    return out.sort((x, y) => x.distKm - y.distKm);
  });

  readonly overhead = computed(() => this.aircraft().filter((a) => a.overhead));
  readonly interestingCount = computed(() => this.aircraft().filter((a) => a.interesting.length).length);

  constructor() {
    setInterval(() => {
      const t = Date.now();
      this.now.set(t);
      if (!this.paused() && t >= this.nextAt() && document.visibilityState !== 'hidden') this.refresh();
      else if (!this.paused() && t >= this.nextAt() + 50_000) this.refresh(); // slow poll in background so notifications still fire
    }, 1000);

    // re-fetch immediately when location / radius / provider changes
    effect(() => {
      const me = this.loc.location();
      const s = this.cfg.settings();
      void me; void s.radiusKm; void s.provider;
      untracked(() => this.refresh());
    });
  }

  async refresh() {
    if (this.inflight) return;
    this.inflight = true;
    this.loading.set(true);
    const me = this.loc.location();
    const s = this.cfg.settings();
    try {
      const res = await this.data.fetchNearby(me.lat, me.lon, s.radiusKm, s.provider);
      this.raw.set(res.aircraft);
      this.pushHistory(res.aircraft);
      this.source.set(res.source);
      this.note.set(res.note ?? '');
      this.error.set('');
      this.lastUpdated.set(Date.now());
      this.now.set(Date.now());
      const view = this.aircraft();
      this.notify.check(view);
      this.logbook.record(view);
    } catch (e) {
      this.error.set(`Couldn't load flights: ${(e as Error).message}. Check that the dev server / server.js proxy is running, or switch the data source to Demo in Settings.`);
    } finally {
      this.inflight = false;
      this.loading.set(false);
      this.nextAt.set(Date.now() + this.cfg.settings().refreshSec * 1000);
    }
  }

  private pushHistory(list: Aircraft[]) {
    const now = Date.now();
    const next = new Map(this.history());
    for (const a of list) {
      if (a.onGround) continue;
      const h = next.get(a.id);
      const pts = h ? [...h.pts] : [];
      const last = pts[pts.length - 1];
      if (!last || Math.abs(last[0] - a.lat) > 1e-4 || Math.abs(last[1] - a.lon) > 1e-4) pts.push([a.lat, a.lon]);
      next.set(a.id, { pts: pts.slice(-30), at: now });
    }
    for (const [k, v] of next) if (now - v.at > 5 * 60_000) next.delete(k);
    this.history.set(next);
  }

  togglePause() {
    this.paused.update((p) => !p);
    if (!this.paused()) this.refresh();
  }
}

function reasons(a: ViewAircraft, s: Settings): string[] {
  const r: string[] = [];
  if (s.ruleEmergency && EMERGENCY_SQUAWKS[a.squawk]) r.push(EMERGENCY_SQUAWKS[a.squawk]);
  const terms = s.watchlist.split(/[,\s]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
  if (terms.length) {
    const hay = [a.callsign, a.flightNo, a.registration, a.typeCode, a.airlineIcao, a.hex].map((x) => (x || '').toUpperCase());
    if (terms.some((t) => hay.some((h) => h && (h === t || h.startsWith(t))))) r.push('Watchlist');
  }
  if (s.ruleRare && RARE_TYPES[a.typeCode]) r.push(RARE_TYPES[a.typeCode]);
  if (s.ruleMilitary && a.military) r.push('Military aircraft');
  if (s.ruleOverhead && a.overhead) r.push('Overhead now');
  if (s.ruleLow && !a.onGround && a.altFt != null && a.altFt > 0 && a.altFt < s.lowFt) r.push(`Low flying (< ${s.lowFt.toLocaleString()} ft)`);
  return r;
}
