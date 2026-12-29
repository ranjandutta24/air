/** Airline ICAO designator → name. Biased toward South Asia + major international carriers. */
export const AIRLINES: Record<string, string> = {
  AIC: 'Air India', AXB: 'Air India Express', IGO: 'IndiGo', AKJ: 'Akasa Air', SEJ: 'SpiceJet', VTI: 'Vistara',
  IAD: 'AIX Connect', LLR: 'Alliance Air', FBL: 'FlyBig', BDA: 'Blue Dart Aviation', SDG: 'Star Air', QPA: 'Quikjet Cargo',
  UAE: 'Emirates', QTR: 'Qatar Airways', ETD: 'Etihad Airways', FDB: 'flydubai', ABY: 'Air Arabia', SVA: 'Saudia',
  OMA: 'Oman Air', GFA: 'Gulf Air', KAC: 'Kuwait Airways', JZR: 'Jazeera Airways', IAW: 'Iraqi Airways', IRA: 'Iran Air',
  SIA: 'Singapore Airlines', TGW: 'Scoot', THA: 'Thai Airways', TLM: 'Thai Lion Air', AIQ: 'Thai AirAsia', MAS: 'Malaysia Airlines',
  AXM: 'AirAsia', XAX: 'AirAsia X', MXD: 'Batik Air Malaysia', BTK: 'Batik Air', GIA: 'Garuda Indonesia', LNI: 'Lion Air',
  CPA: 'Cathay Pacific', HKE: 'HK Express', CES: 'China Eastern', CSN: 'China Southern', CCA: 'Air China', CHH: 'Hainan Airlines',
  CXA: 'Xiamen Airlines', CSC: 'Sichuan Airlines', CDG: 'Shandong Airlines', JAL: 'Japan Airlines', ANA: 'All Nippon Airways',
  KAL: 'Korean Air', AAR: 'Asiana Airlines', EVA: 'EVA Air', CAL: 'China Airlines', VJC: 'VietJet Air', HVN: 'Vietnam Airlines',
  PAL: 'Philippine Airlines', CEB: 'Cebu Pacific', QFA: 'Qantas', ANZ: 'Air New Zealand', VOZ: 'Virgin Australia',
  ALK: 'SriLankan Airlines', BBC: 'Biman Bangladesh', UBG: 'US-Bangla Airlines', NVQ: 'Novoair', RNA: 'Nepal Airlines',
  BHA: 'Buddha Air', DRK: 'Druk Air', BTN: 'Bhutan Airlines', PIA: 'Pakistan International', MLD: 'Maldivian', AFG: 'Ariana Afghan',
  UZB: 'Uzbekistan Airways', KZR: 'Air Astana', AFL: 'Aeroflot', THY: 'Turkish Airlines', PGT: 'Pegasus',
  BAW: 'British Airways', VIR: 'Virgin Atlantic', DLH: 'Lufthansa', AFR: 'Air France', KLM: 'KLM', SWR: 'Swiss',
  AUA: 'Austrian Airlines', FIN: 'Finnair', SAS: 'SAS', IBE: 'Iberia', ITY: 'ITA Airways', LOT: 'LOT Polish', EIN: 'Aer Lingus',
  UAL: 'United Airlines', AAL: 'American Airlines', DAL: 'Delta Air Lines', ACA: 'Air Canada', ETH: 'Ethiopian Airlines',
  KQA: 'Kenya Airways', MSR: 'EgyptAir', RAM: 'Royal Air Maroc', SAA: 'South African Airways',
  FDX: 'FedEx', UPS: 'UPS Airlines', GTI: 'Atlas Air', CLX: 'Cargolux', ABW: 'AirBridgeCargo', CKS: 'Kalitta Air',
  BOX: 'AeroLogic', DHK: 'DHL Air', DHX: 'DHL International', BCS: 'European Air Transport', SQC: 'Singapore Airlines Cargo',
  CAO: 'Air China Cargo', CKK: 'China Cargo Airlines', MPH: 'Martinair Cargo', TAY: 'ASL Airlines Belgium', ICL: 'CAL Cargo',
  QAC: 'Qatar Executive', VJT: 'VistaJet', NJE: 'NetJets Europe', EJA: 'NetJets',
  IFC: 'Indian Air Force', IAM: 'Italian Air Force', RCH: 'US Air Force (AMC)', RRR: 'Royal Air Force', CFC: 'Canadian Forces',
  GAF: 'German Air Force', FAF: 'French Air Force', ASY: 'Royal Australian Air Force', PAF: 'Pakistan Air Force',
};

/** ICAO aircraft type designator → readable model. */
export const TYPES: Record<string, string> = {
  A318: 'Airbus A318', A319: 'Airbus A319', A320: 'Airbus A320', A321: 'Airbus A321', A19N: 'Airbus A319neo',
  A20N: 'Airbus A320neo', A21N: 'Airbus A321neo', A332: 'Airbus A330-200', A333: 'Airbus A330-300', A338: 'Airbus A330-800neo',
  A339: 'Airbus A330-900neo', A342: 'Airbus A340-200', A343: 'Airbus A340-300', A345: 'Airbus A340-500', A346: 'Airbus A340-600',
  A359: 'Airbus A350-900', A35K: 'Airbus A350-1000', A388: 'Airbus A380-800', BCS1: 'Airbus A220-100', BCS3: 'Airbus A220-300',
  A306: 'Airbus A300-600', A310: 'Airbus A310', A3ST: 'Airbus Beluga', A337: 'Airbus BelugaXL', A400: 'Airbus A400M Atlas',
  B712: 'Boeing 717', B733: 'Boeing 737-300', B734: 'Boeing 737-400', B735: 'Boeing 737-500', B736: 'Boeing 737-600',
  B737: 'Boeing 737-700', B738: 'Boeing 737-800', B739: 'Boeing 737-900', B37M: 'Boeing 737 MAX 7', B38M: 'Boeing 737 MAX 8',
  B39M: 'Boeing 737 MAX 9', B3XM: 'Boeing 737 MAX 10', B742: 'Boeing 747-200', B744: 'Boeing 747-400', B748: 'Boeing 747-8',
  B74S: 'Boeing 747SP', B752: 'Boeing 757-200', B753: 'Boeing 757-300', B762: 'Boeing 767-200', B763: 'Boeing 767-300',
  B764: 'Boeing 767-400', B772: 'Boeing 777-200', B77L: 'Boeing 777-200LR/F', B773: 'Boeing 777-300', B77W: 'Boeing 777-300ER',
  B778: 'Boeing 777-8', B779: 'Boeing 777-9', B788: 'Boeing 787-8', B789: 'Boeing 787-9', B78X: 'Boeing 787-10',
  MD11: 'McDonnell Douglas MD-11', DC10: 'McDonnell Douglas DC-10', E170: 'Embraer E170', E175: 'Embraer E175',
  E75L: 'Embraer E175', E190: 'Embraer E190', E195: 'Embraer E195', E290: 'Embraer E190-E2', E295: 'Embraer E195-E2',
  AT43: 'ATR 42-300', AT45: 'ATR 42-500', AT72: 'ATR 72', AT75: 'ATR 72-500', AT76: 'ATR 72-600', DH8D: 'De Havilland Dash 8-400',
  DH8C: 'De Havilland Dash 8-300', CRJ2: 'Bombardier CRJ200', CRJ7: 'Bombardier CRJ700', CRJ9: 'Bombardier CRJ900',
  DHC6: 'DHC-6 Twin Otter', C208: 'Cessna 208 Caravan', C172: 'Cessna 172', PC12: 'Pilatus PC-12', B350: 'Beechcraft King Air 350',
  GLF5: 'Gulfstream V', GLF6: 'Gulfstream G650', GLEX: 'Bombardier Global Express', CL60: 'Bombardier Challenger 600',
  F2TH: 'Dassault Falcon 2000', FA7X: 'Dassault Falcon 7X', C68A: 'Cessna Citation Latitude', E55P: 'Embraer Phenom 300',
  C17: 'Boeing C-17 Globemaster III', C130: 'Lockheed C-130 Hercules', C30J: 'Lockheed C-130J Super Hercules',
  C5M: 'Lockheed C-5M Super Galaxy', IL76: 'Ilyushin Il-76', A124: 'Antonov An-124 Ruslan', A225: 'Antonov An-225 Mriya',
  AN12: 'Antonov An-12', AN32: 'Antonov An-32', AN26: 'Antonov An-26', K35R: 'Boeing KC-135 Stratotanker', KC2: 'Kawasaki C-2',
  P8: 'Boeing P-8 Poseidon', E3TF: 'Boeing E-3 Sentry', B52: 'Boeing B-52', DC3: 'Douglas DC-3', CONC: 'Concorde',
  SU30: 'Sukhoi Su-30', MG29: 'MiG-29', RFAL: 'Dassault Rafale', TEJS: 'HAL Tejas',
  H125: 'Airbus H125', AS50: 'Airbus AS350', EC35: 'Airbus H135', EC45: 'Airbus H145', B06: 'Bell 206', B412: 'Bell 412',
  S76: 'Sikorsky S-76', H60: 'Sikorsky UH-60 Black Hawk', ALH: 'HAL Dhruv', MI8: 'Mil Mi-8/17', A139: 'AgustaWestland AW139',
};

/** Types that are worth a notification on their own. */
export const RARE_TYPES: Record<string, string> = {
  A388: 'Airbus A380 — the double-decker', B748: 'Boeing 747-8 Queen of the Skies', B744: 'Boeing 747-400 jumbo',
  B742: 'Classic 747-200', B74S: 'Rare 747SP', A124: 'Antonov An-124 giant freighter', A225: 'Antonov An-225',
  A3ST: 'Airbus Beluga', A337: 'Airbus BelugaXL', MD11: 'MD-11 tri-jet', DC10: 'DC-10 tri-jet', CONC: 'Concorde!',
  A346: 'Airbus A340-600', A343: 'Airbus A340', B779: 'Boeing 777-9 (new)', DC3: 'Vintage DC-3', IL76: 'Ilyushin Il-76',
  C5M: 'C-5M Super Galaxy', C17: 'C-17 Globemaster', A400: 'A400M Atlas', B52: 'B-52 bomber', E3TF: 'AWACS E-3 Sentry',
};

export const MILITARY_TYPES = new Set([
  'C17', 'C130', 'C30J', 'C5M', 'IL76', 'A400', 'AN12', 'AN32', 'AN26', 'K35R', 'KC2', 'P8', 'E3TF', 'B52', 'SU30', 'MG29',
  'RFAL', 'TEJS', 'H60', 'ALH', 'MI8',
]);
export const MILITARY_PREFIXES = ['IFC', 'IAM', 'RCH', 'RRR', 'CFC', 'GAF', 'FAF', 'ASY', 'PAF', 'NAVY', 'CNV', 'VVIP'];

export const EMERGENCY_SQUAWKS: Record<string, string> = {
  '7500': 'Squawk 7500 — unlawful interference',
  '7600': 'Squawk 7600 — radio failure',
  '7700': 'Squawk 7700 — general emergency',
};

export function airlineName(icao: string, callsign: string): string {
  const code = icao || (/^[A-Z]{3}\d/.test(callsign) ? callsign.slice(0, 3) : '');
  return (code && AIRLINES[code]) || '';
}

export function modelName(typeCode: string, descr?: string): string {
  return TYPES[typeCode] || descr || typeCode || '';
}

/** Wide-body / heavy categories (wake category H or J, plus big military lifters). */
const HEAVY_RE = /^(A3[0-4]\d|A35K|A359|A388|B74|B76|B77|B78|MD11|DC10|IL76|IL96|A124|A225|C17|C5M|A400|B52|K35R|E3TF|KC10|A3ST|A337)/;
export function isHeavy(typeCode: string): boolean {
  return !!typeCode && HEAVY_RE.test(typeCode) && !/^A31|^A32/.test(typeCode);
}
