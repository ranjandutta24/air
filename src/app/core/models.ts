export type Provider = 'auto' | 'fr24' | 'adsblol' | 'demo';
export type Source = 'fr24' | 'adsblol' | 'demo';

/** One aircraft as reported by a data source (normalised). */
export interface Aircraft {
  id: string;
  hex: string;
  lat: number;
  lon: number;
  track: number;
  altFt: number | null;
  onGround: boolean;
  gsKt: number;
  vsFpm: number;
  squawk: string;
  typeCode: string;
  registration: string;
  callsign: string;
  flightNo: string;
  airlineIcao: string;
  origin: string;
  destination: string;
  /** epoch seconds of the reported position */
  ts: number;
  military: boolean;
  source: Source;
  descr?: string;
}

export interface Approach {
  approaching: boolean;
  /** minimum horizontal distance on current course, km */
  cpaKm: number;
  /** seconds until closest approach (0 if moving away) */
  inSec: number;
}

/** Aircraft enriched with user-relative geometry. */
export interface ViewAircraft extends Aircraft {
  distKm: number;
  bearing: number;
  slantKm: number;
  elevationDeg: number;
  approach: Approach | null;
  airlineName: string;
  modelName: string;
  interesting: string[];
  overhead: boolean;
}

export interface FlightDetails {
  airlineName?: string;
  modelText?: string;
  photo?: string;
  photoCredit?: string;
  photoLink?: string;
  originCode?: string;
  originName?: string;
  originCity?: string;
  destCode?: string;
  destName?: string;
  destCity?: string;
  status?: string;
  flightNo?: string;
  registration?: string;
  age?: string;
}

export interface UserLocation {
  lat: number;
  lon: number;
  label: string;
  accuracyM?: number;
}

export interface Settings {
  provider: Provider;
  radiusKm: number;
  refreshSec: number;
  hideGround: boolean;
  overheadKm: number;
  notifyBrowser: boolean;
  notifySound: boolean;
  ruleRare: boolean;
  ruleMilitary: boolean;
  ruleEmergency: boolean;
  ruleOverhead: boolean;
  ruleLow: boolean;
  lowFt: number;
  watchlist: string;
}

export const DEFAULT_SETTINGS: Settings = {
  provider: 'auto',
  radiusKm: 50,
  refreshSec: 10,
  hideGround: true,
  overheadKm: 5,
  notifyBrowser: true,
  notifySound: false,
  ruleRare: true,
  ruleMilitary: true,
  ruleEmergency: true,
  ruleOverhead: true,
  ruleLow: false,
  lowFt: 3000,
  watchlist: '',
};
