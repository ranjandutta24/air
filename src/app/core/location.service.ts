import { Injectable, signal } from '@angular/core';
import { UserLocation } from './models';

const KEY = 'skywatch.location.v1';
/** Centre of the Flightradar24 link the app was built from: flightradar24.com/20.55,84.03/6 */
export const FALLBACK: UserLocation = { lat: 20.55, lon: 84.03, label: 'Odisha, India (default)' };

export type LocState = 'idle' | 'locating' | 'ok' | 'denied' | 'manual' | 'error';

@Injectable({ providedIn: 'root' })
export class LocationService {
  readonly location = signal<UserLocation>(this.initial());
  readonly state = signal<LocState>('idle');
  readonly message = signal('');

  /** Ask the browser for the user's position. */
  locate(): Promise<void> {
    if (!('geolocation' in navigator)) {
      this.state.set('error');
      this.message.set('This browser has no geolocation — enter coordinates manually.');
      return Promise.resolve();
    }
    this.state.set('locating');
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          this.set({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracyM: pos.coords.accuracy,
            label: 'My location',
          }, 'ok');
          resolve();
        },
        (err) => {
          this.state.set(err.code === err.PERMISSION_DENIED ? 'denied' : 'error');
          this.message.set(
            err.code === err.PERMISSION_DENIED
              ? 'Location permission denied — showing the saved/default location. You can set it manually.'
              : `Could not get your location (${err.message}).`,
          );
          resolve();
        },
        { enableHighAccuracy: false, timeout: 15_000, maximumAge: 120_000 },
      );
    });
  }

  setManual(lat: number, lon: number, label = 'Custom location') {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      this.message.set('Latitude must be −90…90 and longitude −180…180.');
      return false;
    }
    this.set({ lat, lon, label }, 'manual');
    return true;
  }

  /** Accepts "20.55, 84.03" or any Flightradar24 URL like https://www.flightradar24.com/20.55,84.03/6 */
  parse(text: string): { lat: number; lon: number } | null {
    const m = text.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/);
    if (!m) return null;
    return { lat: +m[1], lon: +m[2] };
  }

  private set(loc: UserLocation, state: LocState) {
    this.location.set(loc);
    this.state.set(state);
    this.message.set('');
    try {
      localStorage.setItem(KEY, JSON.stringify(loc));
    } catch {
      /* ignore */
    }
  }

  private initial(): UserLocation {
    // ?lat=..&lon=.. in the URL wins, then the last saved location, then the default
    const q = new URLSearchParams(location.search);
    const lat = parseFloat(q.get('lat') ?? ''), lon = parseFloat(q.get('lon') ?? '');
    if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon, label: 'From link' };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return FALLBACK;
  }
}
