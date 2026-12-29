import { compass } from '../core/geo';
import { ViewAircraft } from '../core/models';

export const fmt = {
  alt(a: { altFt: number | null; onGround: boolean }): string {
    if (a.onGround) return 'On ground';
    if (a.altFt == null) return '—';
    return `${Math.round(a.altFt).toLocaleString('en-US')} ft`;
  },
  altM(a: { altFt: number | null }): string {
    return a.altFt == null ? '' : `${Math.round(a.altFt * 0.3048).toLocaleString('en-US')} m`;
  },
  km(k: number): string {
    return k < 10 ? `${k.toFixed(1)} km` : `${Math.round(k)} km`;
  },
  dir(deg: number): string {
    return `${compass(deg)} ${Math.round(deg)}°`;
  },
  speed(kt: number): string {
    return kt ? `${Math.round(kt)} kt · ${Math.round(kt * 1.852)} km/h` : '—';
  },
  vs(fpm: number): string {
    if (Math.abs(fpm) < 200) return 'Level';
    return `${fpm > 0 ? '▲ Climbing' : '▼ Descending'} ${Math.abs(Math.round(fpm)).toLocaleString('en-US')} ft/min`;
  },
  dur(sec: number): string {
    if (sec < 60) return `${Math.round(sec)} s`;
    const m = Math.round(sec / 60);
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  },
  name(a: ViewAircraft): string {
    return a.flightNo || a.callsign || a.registration || a.hex.toUpperCase();
  },
  approach(a: ViewAircraft): string {
    const ap = a.approach;
    if (!ap) return a.onGround ? 'On the ground' : 'Holding / slow';
    if (!ap.approaching) return 'Moving away';
    return `Closest ${fmt.km(ap.cpaKm)} in ${fmt.dur(ap.inSec)}`;
  },
  /** Altitude → colour ramp, low = warm, high = cool. */
  altColor(altFt: number | null, ground = false): string {
    if (ground || altFt == null) return '#8a93a6';
    const t = Math.max(0, Math.min(1, altFt / 40000));
    const hue = 28 + t * 190; // orange → cyan → blue
    return `hsl(${hue.toFixed(0)} 90% ${(62 - t * 6).toFixed(0)}%)`;
  },
};
