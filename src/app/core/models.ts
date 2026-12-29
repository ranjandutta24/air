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
  /** earlier positions, oldest first */
  trail: [number, number][];
  heavy: boolean;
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
  /** spatial radar blips + sweep ping */
  radarSound: boolean;
  ambience: boolean;
  /** 0..1 master volume */
  volume: number;
  sweepSec: number;
  trails: boolean;
  view: 'map' | 'sky';
  sortBy: SortKey;
  theme: Theme;
}

export type Theme = 'blue' | 'phosphor';

export type SortKey = 'distance' | 'altitude' | 'speed' | 'approach';
export type FilterKey = 'all' | 'interesting' | 'climbing' | 'descending' | 'heavy' | 'military';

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
  radarSound: false,
  ambience: false,
  volume: 0.6,
  sweepSec: 4,
  trails: true,
  view: 'map',
  sortBy: 'distance',
  theme: 'blue',
};

export interface LogEntry {
  key: string;
  name: string;
  callsign: string;
  registration: string;
  typeCode: string;
  model: string;
  airline: string;
  route: string;
  firstSeen: number;
  lastSeen: number;
  closestKm: number;
  maxAltFt: number;
  sightings: number;
  tags: string[];
  demo: boolean;
}
