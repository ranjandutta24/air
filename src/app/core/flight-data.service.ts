import { Injectable } from '@angular/core';
import { Aircraft, FlightDetails, Provider, Source } from './models';
import { boundsFor, destination } from './geo';
import { MILITARY_PREFIXES, MILITARY_TYPES } from './lookups';

/**
 * All network calls go through same-origin /api/* paths. In development the Angular dev-server
 * proxy (proxy.conf.json) forwards them; in production server.js does. This avoids browser CORS
 * blocks on the Flightradar24 endpoints.
 */
const API = {
  fr24Feed: '/api/fr24/feed',
  fr24Details: '/api/fr24/details',
  adsb: '/api/adsb',
};

export interface FetchResult {
  aircraft: Aircraft[];
  source: Source;
  note?: string;
}

@Injectable({ providedIn: 'root' })
export class FlightDataService {
  private detailsCache = new Map<string, { at: number; data: FlightDetails | null }>();
  private demoFleet: Aircraft[] = [];
  private demoCentre = '';

  async fetchNearby(lat: number, lon: number, radiusKm: number, provider: Provider): Promise<FetchResult> {
    if (provider === 'demo') return { aircraft: this.demo(lat, lon, radiusKm), source: 'demo' };
    if (provider === 'fr24') return { aircraft: await this.fr24(lat, lon, radiusKm), source: 'fr24' };
    if (provider === 'adsblol') return { aircraft: await this.adsbLol(lat, lon, radiusKm), source: 'adsblol' };
    // auto: Flightradar24 first, fall back to the open adsb.lol feed
    try {
      return { aircraft: await this.fr24(lat, lon, radiusKm), source: 'fr24' };
    } catch (e) {
      const aircraft = await this.adsbLol(lat, lon, radiusKm);
      return { aircraft, source: 'adsblol', note: `Flightradar24 unavailable (${(e as Error).message}) — using adsb.lol` };
    }
  }

  // ---------------------------------------------------------------- Flightradar24
  private async fr24(lat: number, lon: number, radiusKm: number): Promise<Aircraft[]> {
    const b = boundsFor(lat, lon, radiusKm * 1.05);
    const qs = new URLSearchParams({
      bounds: [b.north, b.south, b.west, b.east].map((n) => n.toFixed(3)).join(','),
      faa: '1', satellite: '1', mlat: '1', flarm: '1', adsb: '1', gnd: '1', air: '1',
      vehicles: '0', estimated: '1', maxage: '14400', gliders: '1', stats: '0',
    });
    const json = await this.getJson(`${API.fr24Feed}?${qs}`);
    const out: Aircraft[] = [];
    for (const [id, v] of Object.entries(json ?? {})) {
      if (!Array.isArray(v) || v.length < 17) continue;
      // [hex, lat, lon, track, alt, speed, squawk, radar, type, reg, ts, from, to, flightNo, onGround, vs, callsign, glider, airlineIcao]
      const callsign = String(v[16] ?? '').trim();
      const type = String(v[8] ?? '').trim();
      out.push({
        id,
        hex: String(v[0] ?? '').toLowerCase(),
        lat: +v[1], lon: +v[2], track: +v[3] || 0,
        altFt: Number.isFinite(+v[4]) ? +v[4] : null,
        gsKt: +v[5] || 0,
        squawk: String(v[6] ?? ''),
        typeCode: type,
        registration: String(v[9] ?? ''),
        ts: +v[10] || Date.now() / 1000,
        origin: String(v[11] ?? ''),
        destination: String(v[12] ?? ''),
        flightNo: String(v[13] ?? ''),
        onGround: v[14] === 1 || v[14] === true,
        vsFpm: +v[15] || 0,
        callsign,
        airlineIcao: String(v[18] ?? ''),
        military: isMilitary(type, callsign),
        source: 'fr24',
      });
    }
    return out;
  }

  /** Rich details (airline, model, route, photo) for one Flightradar24 flight id. */
  async details(a: Aircraft): Promise<FlightDetails | null> {
    if (a.source !== 'fr24') return null;
    const hit = this.detailsCache.get(a.id);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.data;
    let data: FlightDetails | null = null;
    try {
      const j = await this.getJson(`${API.fr24Details}?version=1.5&flight=${encodeURIComponent(a.id)}`);
      const thumb = j?.aircraft?.images?.medium?.[0] ?? j?.aircraft?.images?.large?.[0] ?? j?.aircraft?.images?.thumbnails?.[0];
      const o = j?.airport?.origin, d = j?.airport?.destination;
      data = {
        airlineName: j?.airline?.name ?? undefined,
        modelText: j?.aircraft?.model?.text ?? undefined,
        registration: j?.aircraft?.registration ?? undefined,
        flightNo: j?.identification?.number?.default ?? undefined,
        photo: thumb?.src, photoCredit: thumb?.copyright, photoLink: thumb?.link,
        originCode: o?.code?.iata, originName: o?.name, originCity: o?.position?.region?.city,
        destCode: d?.code?.iata, destName: d?.name, destCity: d?.position?.region?.city,
        status: j?.status?.text ?? undefined,
      };
    } catch {
      data = null;
    }
    this.detailsCache.set(a.id, { at: Date.now(), data });
    return data;
  }

  // ---------------------------------------------------------------- adsb.lol (open data, ODbL)
  private async adsbLol(lat: number, lon: number, radiusKm: number): Promise<Aircraft[]> {
    const nm = Math.min(250, Math.ceil(radiusKm / 1.852));
    const json = await this.getJson(`${API.adsb}/v2/point/${lat.toFixed(4)}/${lon.toFixed(4)}/${nm}`);
    const now = (json?.now ?? Date.now()) / 1000;
    return (json?.ac ?? [])
      .filter((a: any) => Number.isFinite(a.lat) && Number.isFinite(a.lon))
      .map((a: any): Aircraft => {
        const callsign = String(a.flight ?? '').trim();
        const type = String(a.t ?? '').trim();
        const ground = a.alt_baro === 'ground';
        const alt = ground ? 0 : Number.isFinite(a.alt_baro) ? a.alt_baro : Number.isFinite(a.alt_geom) ? a.alt_geom : null;
        return {
          id: a.hex, hex: a.hex, lat: a.lat, lon: a.lon,
          track: a.track ?? a.true_heading ?? 0, altFt: alt, onGround: ground,
          gsKt: a.gs ?? 0, vsFpm: a.baro_rate ?? a.geom_rate ?? 0, squawk: a.squawk ?? '',
          typeCode: type, registration: a.r ?? '', callsign, flightNo: '',
          airlineIcao: /^[A-Z]{3}\d/.test(callsign) ? callsign.slice(0, 3) : '',
          origin: '', destination: '', ts: now - (a.seen_pos ?? a.seen ?? 0),
          military: (a.dbFlags & 1) === 1 || isMilitary(type, callsign),
          source: 'adsblol', descr: a.desc,
        };
      });
  }

  // ---------------------------------------------------------------- demo
  private demo(lat: number, lon: number, radiusKm: number): Aircraft[] {
    const key = `${lat.toFixed(2)},${lon.toFixed(2)},${radiusKm}`;
    const now = Date.now() / 1000;
    if (key !== this.demoCentre || !this.demoFleet.length) {
      this.demoCentre = key;
      const seeds: [string, string, string, string, number, string, string][] = [
        ['IGO6142', '6E6142', 'IGO', 'A20N', 35000, 'CCU', 'BLR'], ['AIC2401', 'AI2401', 'AIC', 'A21N', 37000, 'DEL', 'BBI'],
        ['UAE570', 'EK570', 'UAE', 'A388', 39000, 'DXB', 'CCU'], ['AKJ1203', 'QP1203', 'AKJ', 'B38M', 33000, 'BOM', 'CCU'],
        ['SEJ8721', 'SG8721', 'SEJ', 'B738', 9000, 'BBI', 'HYD'], ['QTR8KA', 'QR540', 'QTR', 'B77W', 41000, 'DOH', 'SIN'],
        ['SIA477', 'SQ477', 'SIA', 'A359', 38000, 'SIN', 'DEL'], ['IFC2331', '', 'IFC', 'C17', 22000, '', ''],
        ['AXB1932', 'IX1932', 'AXB', 'B38M', 4200, 'BBI', 'CCU'], ['THA323', 'TG323', 'THA', 'B788', 36000, 'BKK', 'BOM'],
        ['FDX5281', 'FX5281', 'FDX', 'MD11', 31000, 'CAN', 'BOM'], ['IGO553', '6E553', 'IGO', 'A321', 2600, 'DEL', 'BBI'],
        ['LLR9631', '9I631', 'LLR', 'AT76', 14000, 'BBI', 'JRG'], ['VTBDJ', '', '', 'B350', 18000, '', ''],
      ];
      this.demoFleet = seeds.map(([callsign, flightNo, airline, type, alt, from, to], i) => {
        const r = i === 2 ? radiusKm * 0.35 : radiusKm * (0.15 + ((i * 37) % 80) / 100);
        const brg = (i * 83) % 360;
        const [plat, plon] = destination(lat, lon, brg, r);
        const track = i === 2 ? (brg + 180) % 360 : (brg + 90 + i * 29) % 360;
        return {
          id: `demo${i}`, hex: (0x800000 + i * 4097).toString(16), lat: plat, lon: plon, track,
          altFt: alt, onGround: false, gsKt: alt > 20000 ? 440 + i * 6 : 210 + i * 5,
          vsFpm: alt < 5000 ? -900 : 0, squawk: i === 9 ? '7700' : String(2000 + i * 111), typeCode: type,
          registration: `VT-${String.fromCharCode(65 + i)}X${String.fromCharCode(70 + i)}`, callsign, flightNo,
          airlineIcao: airline, origin: from, destination: to, ts: now, military: isMilitary(type, callsign), source: 'demo',
        } as Aircraft;
      });
    }
    // advance every aircraft along its track
    this.demoFleet = this.demoFleet.map((a) => {
      const dt = now - a.ts;
      const [nlat, nlon] = destination(a.lat, a.lon, a.track, (a.gsKt * 1.852 * dt) / 3600);
      return { ...a, lat: nlat, lon: nlon, ts: now };
    });
    return this.demoFleet.map((a) => ({ ...a }));
  }

  private async getJson(url: string): Promise<any> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12_000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error('non-JSON response (is the proxy running?)');
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new Error('timeout');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}

function isMilitary(type: string, callsign: string): boolean {
  return MILITARY_TYPES.has(type) || MILITARY_PREFIXES.some((p) => callsign.startsWith(p));
}
