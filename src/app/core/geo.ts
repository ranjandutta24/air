import { Approach } from './models';

const R_KM = 6371.0088;
const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial bearing from point 1 to point 2, degrees 0..360 (0 = north). */
export function bearingDeg(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const φ1 = toRad(lat1), φ2 = toRad(lat2), Δλ = toRad(lon2 - lon1);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/** Move a point along a track for a distance (km). */
export function destination(lat: number, lon: number, trackDeg: number, km: number): [number, number] {
  const δ = km / R_KM, θ = toRad(trackDeg), φ1 = toRad(lat), λ1 = toRad(lon);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return [toDeg(φ2), ((toDeg(λ2) + 540) % 360) - 180];
}

const POINTS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export function compass(deg: number): string {
  return POINTS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}
const WORDS = ['north', 'north-northeast', 'northeast', 'east-northeast', 'east', 'east-southeast', 'southeast',
  'south-southeast', 'south', 'south-southwest', 'southwest', 'west-southwest', 'west', 'west-northwest', 'northwest', 'north-northwest'];
export function compassWords(deg: number): string {
  return WORDS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

/** Elevation angle above the horizon, corrected for earth curvature. */
export function elevationDeg(groundKm: number, altFt: number | null): number {
  if (altFt == null) return 0;
  const hKm = (altFt * 0.3048) / 1000;
  const drop = (groundKm * groundKm) / (2 * R_KM);
  return toDeg(Math.atan2(hKm - drop, Math.max(groundKm, 0.001)));
}

export function slantKm(groundKm: number, altFt: number | null): number {
  const hKm = ((altFt ?? 0) * 0.3048) / 1000;
  return Math.sqrt(groundKm * groundKm + hKm * hKm);
}

/**
 * Closest point of approach assuming the aircraft keeps its current track & speed.
 * Uses a local flat east/north frame centred on the user (fine for < 300 km).
 */
export function closestApproach(distKm: number, bearing: number, track: number, gsKt: number): Approach | null {
  if (!gsKt || gsKt < 30) return null;
  const px = distKm * Math.sin(toRad(bearing));
  const py = distKm * Math.cos(toRad(bearing));
  const v = (gsKt * 1.852) / 3600; // km/s
  const vx = v * Math.sin(toRad(track));
  const vy = v * Math.cos(toRad(track));
  const t = -(px * vx + py * vy) / (vx * vx + vy * vy);
  if (t <= 0) return { approaching: false, cpaKm: distKm, inSec: 0 };
  const cx = px + vx * t, cy = py + vy * t;
  return { approaching: true, cpaKm: Math.hypot(cx, cy), inSec: t };
}

/** Lat/lon bounding box around a centre for a radius in km. */
export function boundsFor(lat: number, lon: number, radiusKm: number) {
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.max(0.05, Math.cos(toRad(lat))));
  return {
    north: Math.min(89.9, lat + dLat),
    south: Math.max(-89.9, lat - dLat),
    west: Math.max(-180, lon - dLon),
    east: Math.min(180, lon + dLon),
  };
}
