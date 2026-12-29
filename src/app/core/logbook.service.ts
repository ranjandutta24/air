import { Injectable, computed, signal } from '@angular/core';
import { LogEntry, ViewAircraft } from './models';

const KEY = 'skywatch.logbook.v1';
const MAX = 3000;

/** A personal spotting log: every unique aircraft that came within range, kept in localStorage. */
@Injectable({ providedIn: 'root' })
export class LogbookService {
  readonly entries = signal<LogEntry[]>(this.load());
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  /** key → time it was first logged, for aircraft that newly entered range during this session (NEW badge) */
  readonly newThisSession = signal<Map<string, number>>(new Map());
  private primed = false;

  readonly stats = computed(() => {
    const e = this.entries().filter((x) => !x.demo);
    const types = new Set(e.map((x) => x.typeCode).filter(Boolean));
    const airlines = new Set(e.map((x) => x.airline).filter(Boolean));
    const closest = e.reduce((m, x) => (x.closestKm < (m?.closestKm ?? Infinity) ? x : m), null as LogEntry | null);
    const highest = e.reduce((m, x) => (x.maxAltFt > (m?.maxAltFt ?? -1) ? x : m), null as LogEntry | null);
    const dayAgo = Date.now() - 86_400_000;
    return { total: e.length, types: types.size, airlines: airlines.size, closest, highest, today: e.filter((x) => x.firstSeen > dayAgo).length };
  });

  record(list: ViewAircraft[]) {
    if (!list.length) return;
    const now = Date.now();
    const map = new Map(this.entries().map((e) => [e.key, e]));
    const fresh = new Map(this.newThisSession());
    let changed = false;
    for (const a of list) {
      if (a.onGround) continue;
      const key = (a.hex || a.id) + (a.source === 'demo' ? ':demo' : '');
      const prev = map.get(key);
      const name = a.flightNo || a.callsign || a.registration || a.hex.toUpperCase();
      const route = a.origin || a.destination ? `${a.origin || '?'}→${a.destination || '?'}` : '';
      if (!prev) {
        map.set(key, {
          key, name, callsign: a.callsign, registration: a.registration, typeCode: a.typeCode, model: a.modelName,
          airline: a.airlineName, route, firstSeen: now, lastSeen: now, closestKm: a.distKm, maxAltFt: a.altFt ?? 0,
          sightings: 1, tags: [...a.interesting], demo: a.source === 'demo',
        });
        if (this.primed) fresh.set(key, now);
        changed = true;
        continue;
      }
      // a new "sighting" if we haven't seen it for 30 min
      const sightings = now - prev.lastSeen > 30 * 60_000 ? prev.sightings + 1 : prev.sightings;
      map.set(key, {
        ...prev, name, route: route || prev.route, lastSeen: now, sightings,
        closestKm: Math.min(prev.closestKm, a.distKm), maxAltFt: Math.max(prev.maxAltFt, a.altFt ?? 0),
        model: prev.model || a.modelName, airline: prev.airline || a.airlineName,
        tags: [...new Set([...prev.tags, ...a.interesting.filter((r) => r !== 'Overhead now')])].slice(0, 4),
      });
      changed = true;
    }
    this.primed = true;
    if (!changed) return;
    const arr = [...map.values()].sort((x, y) => y.lastSeen - x.lastSeen).slice(0, MAX);
    this.entries.set(arr);
    this.newThisSession.set(fresh);
    this.scheduleSave();
  }

  clear() {
    this.entries.set([]);
    this.scheduleSave();
  }

  exportCsv(): string {
    const cols: (keyof LogEntry)[] = ['name', 'callsign', 'registration', 'typeCode', 'model', 'airline', 'route', 'firstSeen', 'lastSeen', 'closestKm', 'maxAltFt', 'sightings', 'tags'];
    const esc = (v: unknown) => {
      const s = Array.isArray(v) ? v.join('; ') : typeof v === 'number' && v > 1e12 ? new Date(v).toISOString() : String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(','), ...this.entries().filter((e) => !e.demo).map((e) => cols.map((c) => esc(c === 'closestKm' ? e.closestKm.toFixed(2) : e[c])).join(','))].join('\n');
  }

  private scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        localStorage.setItem(KEY, JSON.stringify(this.entries()));
      } catch {
        /* quota — ignore */
      }
    }, 1500);
  }

  private load(): LogEntry[] {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '[]');
    } catch {
      return [];
    }
  }
}
