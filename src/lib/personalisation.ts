import type {
  EligibilityScope,
  InstitutionEntry,
  Opportunity,
  PersonalizedDiscoveryBuckets,
  PersonalizedOpportunityItem,
} from '../shared/types.ts';

export interface InterestGroup {
  id: string;
  title: string;
  description: string;
  items: string[];
}

export const INTEREST_GROUPS: InterestGroup[] = [
  {
    id: 'academic-financial',
    title: 'Academic & Financial',
    description: 'Tuition awards, research grants, labs, and scholarly competitions.',
    items: [
      'Scholarships',
      'Grants and funding',
      'Research opportunities',
      'Academic competitions',
    ],
  },
  {
    id: 'career-professional',
    title: 'Career & Professional',
    description: 'Industry internships, early-career rotations, fellowships, and mentorship.',
    items: [
      'Internships',
      'Graduate programmes',
      'Fellowships',
      'Job opportunities',
      'Career development programmes',
    ],
  },
  {
    id: 'technology-innovation',
    title: 'Technology & Innovation',
    description: 'Engineering, AI, cybersecurity, design, robotics, and buildathons.',
    items: [
      'Software development',
      'Artificial intelligence',
      'Data science',
      'Cybersecurity',
      'Product design',
      'UI/UX design',
      'Robotics and innovation',
      'Technology competitions and hackathons',
    ],
  },
  {
    id: 'leadership-community',
    title: 'Leadership & Community',
    description: 'Civic leadership, campus governance, volunteering, and social impact.',
    items: [
      'Leadership programmes',
      'Volunteering',
      'Community service',
      'Social impact',
      'Youth development',
      'Advocacy',
    ],
  },
  {
    id: 'entrepreneurship-creativity',
    title: 'Entrepreneurship & Creativity',
    description: 'Venture building, startups, storytelling, media, and creative arts.',
    items: [
      'Entrepreneurship',
      'Business development',
      'Startups',
      'Creative competitions',
      'Media and communications',
      'Writing and publishing',
      'Design and creative arts',
    ],
  },
];

export const ALL_STANDARD_INTERESTS: string[] = INTEREST_GROUPS.flatMap((g) => g.items);

export function normalizeCustomInterest(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

export function validateCustomInterest(
  raw: string,
  existingStandard: string[] = [],
  existingCustom: string[] = []
): { ok: true; value: string } | { ok: false; error: string } {
  const cleaned = normalizeCustomInterest(raw);
  if (!cleaned) {
    return { ok: false, error: 'Enter an interest before adding.' };
  }
  if (cleaned.length < 2) {
    return { ok: false, error: 'Custom interest must be at least 2 characters.' };
  }
  if (cleaned.length > 40) {
    return { ok: false, error: 'Custom interest must be 40 characters or fewer.' };
  }
  if (!/^[\p{L}\p{N}\s&/+.-]+$/u.test(cleaned)) {
    return { ok: false, error: 'Use letters, numbers, spaces, or basic punctuation (& / + . -).' };
  }
  const lower = cleaned.toLowerCase();
  const isDuplicate =
    ALL_STANDARD_INTERESTS.some((item) => item.toLowerCase() === lower) ||
    existingStandard.some((item) => item.toLowerCase() === lower) ||
    existingCustom.some((item) => item.toLowerCase() === lower);

  if (isDuplicate) {
    return { ok: false, error: `"${cleaned}" is already in your interests.` };
  }
  return { ok: true, value: cleaned };
}

export function deduplicateInterests(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const cleaned = normalizeCustomInterest(item);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result;
}

export const SUPPORTED_COUNTRIES: string[] = [
  'Nigeria',
  'Ghana',
  'Kenya',
  'South Africa',
  'Rwanda',
  'Uganda',
  'United Kingdom',
  'United States',
  'Canada',
  'Germany',
  'Other',
];

export const NIGERIAN_STATES: string[] = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'FCT Abuja',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
];

export const NIGERIAN_STATE_CITIES: Record<string, string[]> = {
  Lagos: ['Akoka / Yaba', 'Lagos Mainland', 'Ikeja', 'Victoria Island', 'Lekki', 'Ojo', 'Epe', 'Ikorodu'],
  Oyo: ['Ibadan', 'Ogbomoso', 'Oyo Town'],
  Osun: ['Ile-Ife', 'Osogbo', 'Ede', 'Iwo'],
  Ogun: ['Abeokuta', 'Ota', 'Ilishan-Remo', 'Ago-Iwoye'],
  'FCT Abuja': ['Abuja', 'Gwagwalada', 'Bwari'],
  Enugu: ['Enugu', 'Nsukka'],
  Rivers: ['Port Harcourt', 'Choba'],
  Kaduna: ['Zaria', 'Kaduna'],
  Kano: ['Kano'],
  Ondo: ['Akure', 'Owo'],
  Edo: ['Benin City', 'Ekpoma'],
  Kwara: ['Ilorin', 'Offa'],
  Anambra: ['Awka', 'Nnewi', 'Onitsha'],
  'Akwa Ibom': ['Uyo', 'Ikot Ekpene'],
  Imo: ['Owerri', 'Orlu'],
  'Cross River': ['Calabar'],
  Niger: ['Minna', 'Suleja'],
  Adamawa: ['Yola'],
};

export interface CityCoords {
  city: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
}

export const KNOWN_CITY_COORDS: Record<string, CityCoords> = {
  lagos: { city: 'Lagos', state: 'Lagos', country: 'Nigeria', lat: 6.5244, lng: 3.3792 },
  yaba: { city: 'Akoka / Yaba', state: 'Lagos', country: 'Nigeria', lat: 6.5158, lng: 3.3898 },
  akoka: { city: 'Akoka / Yaba', state: 'Lagos', country: 'Nigeria', lat: 6.5158, lng: 3.3898 },
  ikeja: { city: 'Ikeja', state: 'Lagos', country: 'Nigeria', lat: 6.6018, lng: 3.3515 },
  'victoria island': { city: 'Victoria Island', state: 'Lagos', country: 'Nigeria', lat: 6.4281, lng: 3.4219 },
  ota: { city: 'Ota', state: 'Ogun', country: 'Nigeria', lat: 6.6716, lng: 3.1604 },
  abeokuta: { city: 'Abeokuta', state: 'Ogun', country: 'Nigeria', lat: 7.1475, lng: 3.3619 },
  ibadan: { city: 'Ibadan', state: 'Oyo', country: 'Nigeria', lat: 7.3775, lng: 3.947 },
  'ile-ife': { city: 'Ile-Ife', state: 'Osun', country: 'Nigeria', lat: 7.4905, lng: 4.5521 },
  nsukka: { city: 'Nsukka', state: 'Enugu', country: 'Nigeria', lat: 6.8578, lng: 7.3958 },
  enugu: { city: 'Enugu', state: 'Enugu', country: 'Nigeria', lat: 6.4402, lng: 7.4943 },
  abuja: { city: 'Abuja', state: 'FCT Abuja', country: 'Nigeria', lat: 9.0765, lng: 7.3986 },
  'port harcourt': { city: 'Port Harcourt', state: 'Rivers', country: 'Nigeria', lat: 4.8156, lng: 7.0498 },
  kano: { city: 'Kano', state: 'Kano', country: 'Nigeria', lat: 12.0022, lng: 8.592 },
  zaria: { city: 'Zaria', state: 'Kaduna', country: 'Nigeria', lat: 11.1514, lng: 7.6546 },
  ilorin: { city: 'Ilorin', state: 'Kwara', country: 'Nigeria', lat: 8.4966, lng: 4.5421 },
  akure: { city: 'Akure', state: 'Ondo', country: 'Nigeria', lat: 7.2571, lng: 5.2058 },
  benin: { city: 'Benin City', state: 'Edo', country: 'Nigeria', lat: 6.335, lng: 5.6037 },
  owerri: { city: 'Owerri', state: 'Imo', country: 'Nigeria', lat: 5.4891, lng: 7.0176 },
  uyo: { city: 'Uyo', state: 'Akwa Ibom', country: 'Nigeria', lat: 5.0377, lng: 7.9128 },
  awka: { city: 'Awka', state: 'Anambra', country: 'Nigeria', lat: 6.2105, lng: 7.072 },
  minna: { city: 'Minna', state: 'Niger', country: 'Nigeria', lat: 9.5836, lng: 6.5463 },
  accra: { city: 'Accra', state: 'Greater Accra', country: 'Ghana', lat: 5.6037, lng: -0.187 },
  nairobi: { city: 'Nairobi', state: 'Nairobi', country: 'Kenya', lat: -1.2921, lng: 36.8219 },
  'cape town': { city: 'Cape Town', state: 'Western Cape', country: 'South Africa', lat: -33.9249, lng: 18.4241 },
  kigali: { city: 'Kigali', state: 'Kigali', country: 'Rwanda', lat: -1.9441, lng: 30.0619 },
  london: { city: 'London', state: 'Greater London', country: 'United Kingdom', lat: 51.5072, lng: -0.1276 },
  oxford: { city: 'Oxford', state: 'Oxfordshire', country: 'United Kingdom', lat: 51.752, lng: -1.2577 },
  toronto: { city: 'Toronto', state: 'Ontario', country: 'Canada', lat: 43.6532, lng: -79.3832 },
  'new york': { city: 'New York', state: 'New York', country: 'United States', lat: 40.7128, lng: -74.006 },
  cambridge: { city: 'Cambridge', state: 'Massachusetts', country: 'United States', lat: 42.3736, lng: -71.1097 },
};

export const INSTITUTIONS_CATALOG: InstitutionEntry[] = [
  { id: 'unilag', name: 'University of Lagos', short_name: 'UNILAG', country: 'Nigeria', state: 'Lagos', city: 'Akoka / Yaba', kind: 'university', lat: 6.5158, lng: 3.3898 },
  { id: 'ui', name: 'University of Ibadan', short_name: 'UI', country: 'Nigeria', state: 'Oyo', city: 'Ibadan', kind: 'university', lat: 7.4443, lng: 3.8995 },
  { id: 'oau', name: 'Obafemi Awolowo University', short_name: 'OAU', country: 'Nigeria', state: 'Osun', city: 'Ile-Ife', kind: 'university', lat: 7.5177, lng: 4.5263 },
  { id: 'unn', name: 'University of Nigeria, Nsukka', short_name: 'UNN', country: 'Nigeria', state: 'Enugu', city: 'Nsukka', kind: 'university', lat: 6.867, lng: 7.4083 },
  { id: 'abu', name: 'Ahmadu Bello University', short_name: 'ABU Zaria', country: 'Nigeria', state: 'Kaduna', city: 'Zaria', kind: 'university', lat: 11.1514, lng: 7.6546 },
  { id: 'covenant', name: 'Covenant University', short_name: 'CU', country: 'Nigeria', state: 'Ogun', city: 'Ota', kind: 'university', lat: 6.6716, lng: 3.1604 },
  { id: 'lasu', name: 'Lagos State University', short_name: 'LASU', country: 'Nigeria', state: 'Lagos', city: 'Ojo', kind: 'university', lat: 6.467, lng: 3.2007 },
  { id: 'futa', name: 'Federal University of Technology, Akure', short_name: 'FUTA', country: 'Nigeria', state: 'Ondo', city: 'Akure', kind: 'university', lat: 7.307, lng: 5.1398 },
  { id: 'unilorin', name: 'University of Ilorin', short_name: 'UNILORIN', country: 'Nigeria', state: 'Kwara', city: 'Ilorin', kind: 'university', lat: 8.4799, lng: 4.6746 },
  { id: 'uniben', name: 'University of Benin', short_name: 'UNIBEN', country: 'Nigeria', state: 'Edo', city: 'Benin City', kind: 'university', lat: 6.3999, lng: 5.609 },
  { id: 'uniport', name: 'University of Port Harcourt', short_name: 'UNIPORT', country: 'Nigeria', state: 'Rivers', city: 'Port Harcourt', kind: 'university', lat: 4.9016, lng: 6.924 },
  { id: 'buk', name: 'Bayero University Kano', short_name: 'BUK', country: 'Nigeria', state: 'Kano', city: 'Kano', kind: 'university', lat: 11.9765, lng: 8.4239 },
  { id: 'uniabuja', name: 'University of Abuja', short_name: 'UNIABUJA', country: 'Nigeria', state: 'FCT Abuja', city: 'Abuja', kind: 'university', lat: 8.9808, lng: 7.1806 },
  { id: 'futo', name: 'Federal University of Technology, Owerri', short_name: 'FUTO', country: 'Nigeria', state: 'Imo', city: 'Owerri', kind: 'university', lat: 5.3885, lng: 6.9916 },
  { id: 'funaab', name: 'Federal University of Agriculture, Abeokuta', short_name: 'FUNAAB', country: 'Nigeria', state: 'Ogun', city: 'Abeokuta', kind: 'university', lat: 7.2305, lng: 3.4383 },
  { id: 'babcock', name: 'Babcock University', short_name: 'Babcock', country: 'Nigeria', state: 'Ogun', city: 'Ilishan-Remo', kind: 'university', lat: 6.8925, lng: 3.7186 },
  { id: 'pau', name: 'Pan-Atlantic University', short_name: 'PAU', country: 'Nigeria', state: 'Lagos', city: 'Lekki', kind: 'university', lat: 6.4896, lng: 3.854 },
  { id: 'nile', name: 'Nile University of Nigeria', short_name: 'Nile', country: 'Nigeria', state: 'FCT Abuja', city: 'Abuja', kind: 'university', lat: 9.0176, lng: 7.4017 },
  { id: 'unizik', name: 'Nnamdi Azikiwe University', short_name: 'UNIZIK', country: 'Nigeria', state: 'Anambra', city: 'Awka', kind: 'university', lat: 6.2459, lng: 7.1199 },
  { id: 'uniuyo', name: 'University of Uyo', short_name: 'UNIUYO', country: 'Nigeria', state: 'Akwa Ibom', city: 'Uyo', kind: 'university', lat: 5.0414, lng: 7.9219 },
  { id: 'yabatech', name: 'Yaba College of Technology', short_name: 'YABATECH', country: 'Nigeria', state: 'Lagos', city: 'Akoka / Yaba', kind: 'polytechnic', lat: 6.5177, lng: 3.3746 },
  { id: 'noun', name: 'National Open University of Nigeria', short_name: 'NOUN', country: 'Nigeria', state: 'FCT Abuja', city: 'Abuja', kind: 'university', lat: 9.0765, lng: 7.3986 },
  { id: 'ug', name: 'University of Ghana', short_name: 'UG Legon', country: 'Ghana', state: 'Greater Accra', city: 'Accra', kind: 'university', lat: 5.6506, lng: -0.187 },
  { id: 'ashesi', name: 'Ashesi University', short_name: 'Ashesi', country: 'Ghana', state: 'Eastern Region', city: 'Berekuso', kind: 'university', lat: 5.7595, lng: -0.2202 },
  { id: 'uon', name: 'University of Nairobi', short_name: 'UoN', country: 'Kenya', state: 'Nairobi', city: 'Nairobi', kind: 'university', lat: -1.2797, lng: 36.8165 },
  { id: 'uct', name: 'University of Cape Town', short_name: 'UCT', country: 'South Africa', state: 'Western Cape', city: 'Cape Town', kind: 'university', lat: -33.9577, lng: 18.4612 },
  { id: 'alu', name: 'African Leadership University', short_name: 'ALU', country: 'Rwanda', state: 'Kigali', city: 'Kigali', kind: 'university', lat: -1.9308, lng: 30.1536 },
  { id: 'oxford', name: 'University of Oxford', short_name: 'Oxford', country: 'United Kingdom', state: 'Oxfordshire', city: 'Oxford', kind: 'university', lat: 51.7548, lng: -1.2544 },
  { id: 'imperial', name: 'Imperial College London', short_name: 'Imperial', country: 'United Kingdom', state: 'Greater London', city: 'London', kind: 'university', lat: 51.4988, lng: -0.1749 },
  { id: 'ucl', name: 'University College London', short_name: 'UCL', country: 'United Kingdom', state: 'Greater London', city: 'London', kind: 'university', lat: 51.5246, lng: -0.134 },
  { id: 'mit', name: 'Massachusetts Institute of Technology', short_name: 'MIT', country: 'United States', state: 'Massachusetts', city: 'Cambridge', kind: 'university', lat: 42.3601, lng: -71.0942 },
  { id: 'stanford', name: 'Stanford University', short_name: 'Stanford', country: 'United States', state: 'California', city: 'Stanford', kind: 'university', lat: 37.4275, lng: -122.1697 },
  { id: 'uoft', name: 'University of Toronto', short_name: 'U of T', country: 'Canada', state: 'Ontario', city: 'Toronto', kind: 'university', lat: 43.6629, lng: -79.3957 },
];

export function searchInstitutions(query: string, countryFilter = ''): InstitutionEntry[] {
  const q = query.trim().toLowerCase();
  const c = countryFilter.trim().toLowerCase();
  return INSTITUTIONS_CATALOG.filter((inst) => {
    if (c && c !== 'other' && inst.country.toLowerCase() !== c) return false;
    if (!q) return true;
    return (
      inst.name.toLowerCase().includes(q) ||
      (inst.short_name || '').toLowerCase().includes(q) ||
      inst.city.toLowerCase().includes(q) ||
      inst.state.toLowerCase().includes(q) ||
      inst.country.toLowerCase().includes(q)
    );
  });
}

export function findInstitutionByNameOrId(nameOrId: string): InstitutionEntry | null {
  const q = nameOrId.trim().toLowerCase();
  if (!q) return null;
  return (
    INSTITUTIONS_CATALOG.find(
      (i) =>
        i.id === q ||
        i.name.toLowerCase() === q ||
        (i.short_name && i.short_name.toLowerCase() === q)
    ) || null
  );
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function resolveCoordinatesForLocation(params: {
  city?: string;
  state?: string;
  country?: string;
  institution?: string;
}): { lat: number; lng: number } | null {
  const cityKey = (params.city || '').trim().toLowerCase();
  if (cityKey) {
    if (KNOWN_CITY_COORDS[cityKey]) {
      return {
        lat: KNOWN_CITY_COORDS[cityKey].lat,
        lng: KNOWN_CITY_COORDS[cityKey].lng,
      };
    }
    for (const [k, coords] of Object.entries(KNOWN_CITY_COORDS)) {
      if (cityKey.includes(k) || k.includes(cityKey)) {
        return { lat: coords.lat, lng: coords.lng };
      }
    }
  }
  const inst = params.institution ? findInstitutionByNameOrId(params.institution) : null;
  if (inst && typeof inst.lat === 'number' && typeof inst.lng === 'number') {
    return { lat: inst.lat, lng: inst.lng };
  }
  const stateKey = (params.state || '').trim().toLowerCase();
  if (stateKey) {
    for (const coords of Object.values(KNOWN_CITY_COORDS)) {
      if (coords.state.toLowerCase() === stateKey) {
        return { lat: coords.lat, lng: coords.lng };
      }
    }
  }
  return null;
}

export function resolveLocationFromCoords(lat: number, lng: number): CityCoords | null {
  let closest: CityCoords | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const coords of Object.values(KNOWN_CITY_COORDS)) {
    const d = haversineDistanceKm(lat, lng, coords.lat, coords.lng);
    if (d < bestDist) {
      bestDist = d;
      closest = coords;
    }
  }
  if (!closest || bestDist > 220) return null;
  return closest;
}

function deriveOpportunityGeoAndScope(opp: Opportunity): {
  scope: EligibilityScope;
  eligibleInstitutions: string[];
  eligibleLocations: string[];
  city: string;
  state: string;
  country: string;
  lat: number | null;
  lng: number | null;
} {
  const instLower = opp.institution.toLowerCase();
  const locLower = opp.location.toLowerCase();
  const eligLower = opp.eligibility.toLowerCase();

  let scope: EligibilityScope = opp.eligibility_scope || 'national';
  if (!opp.eligibility_scope) {
    if (opp.mode === 'Online' && (instLower.includes('open') || instLower.includes('multi'))) {
      scope = eligLower.includes('nigerian') ? 'national' : 'remote';
    } else if (
      instLower.includes('multi-institution') ||
      instLower.includes('all accredited') ||
      instLower.includes('open')
    ) {
      scope = eligLower.includes('international') || locLower.includes('global')
        ? 'international'
        : 'national';
    } else if (
      instLower.includes('partner') ||
      instLower.includes(',') ||
      instLower.includes('&')
    ) {
      scope = 'multiple_institutions';
    } else {
      scope = 'specific_institution';
    }
  }

  const eligibleInstitutions: string[] = [...(opp.eligible_institutions || [])];
  if (eligibleInstitutions.length === 0) {
    for (const entry of INSTITUTIONS_CATALOG) {
      const n = entry.name.toLowerCase();
      const s = (entry.short_name || '').toLowerCase();
      if (
        instLower.includes(n) ||
        (s && s.length >= 2 && new RegExp(`\\b${s}\\b`, 'i').test(opp.institution))
      ) {
        eligibleInstitutions.push(entry.name);
      }
    }
    if (eligibleInstitutions.length === 0 && opp.institution) {
      eligibleInstitutions.push(opp.institution);
    }
  }

  let city = opp.opportunity_location?.city || '';
  let state = opp.opportunity_location?.state || '';
  let country = opp.opportunity_location?.country || '';
  let lat: number | null =
    typeof opp.opportunity_location?.lat === 'number' ? opp.opportunity_location.lat : null;
  let lng: number | null =
    typeof opp.opportunity_location?.lng === 'number' ? opp.opportunity_location.lng : null;

  if (!city && opp.mode !== 'Online') {
    for (const [key, coords] of Object.entries(KNOWN_CITY_COORDS)) {
      if (locLower.includes(key)) {
        city = coords.city;
        state = state || coords.state;
        country = country || coords.country;
        if (lat === null) lat = coords.lat;
        if (lng === null) lng = coords.lng;
        break;
      }
    }
  }
  if (!country) {
    if (
      locLower.includes('nigeria') ||
      locLower.includes('lagos') ||
      locLower.includes('ibadan') ||
      locLower.includes('abuja') ||
      locLower.includes('ile-ife') ||
      locLower.includes('nsukka') ||
      instLower.includes('lagos') ||
      instLower.includes('unilag') ||
      eligLower.includes('nigerian')
    ) {
      country = 'Nigeria';
    }
  }

  const eligibleLocations: string[] = [...(opp.eligible_locations || [])];
  if (eligibleLocations.length === 0) {
    if (scope === 'international' || scope === 'remote') {
      eligibleLocations.push('International', 'Remote');
    } else if (scope === 'national' || eligLower.includes('nigerian') || country === 'Nigeria') {
      eligibleLocations.push('Nigeria');
    } else if (state) {
      eligibleLocations.push(state);
    }
  }

  return {
    scope,
    eligibleInstitutions,
    eligibleLocations,
    city,
    state,
    country,
    lat,
    lng,
  };
}

const INTEREST_KEYWORDS_MAP: Record<string, string[]> = {
  scholarships: ['scholarship', 'tuition', 'bursary', 'merit award'],
  'grants and funding': ['grant', 'funding', 'micro-grant', 'endowment', 'stipend'],
  'research opportunities': ['research', 'thesis', 'proposal', 'lab', 'colloquium'],
  'academic competitions': ['academic', 'essay', 'case challenge', 'debate'],
  internships: ['internship', 'intern', 'siwes', 'placement'],
  'graduate programmes': ['graduate', 'analyst programme', 'nysc', 'rotational'],
  fellowships: ['fellowship', 'fellow', 'cohort'],
  'job opportunities': ['job', 'role', 'full-time', 'graduate role'],
  'career development programmes': ['career', 'cv', 'mentorship', 'workshop', 'interview'],
  'software development': ['software', 'coding', 'developer', 'programming', 'sql', 'hackathon'],
  'artificial intelligence': ['ai', 'artificial intelligence', 'machine learning', 'ml'],
  'data science': ['data', 'analytics', 'spreadsheet', 'data analysis', 'sql'],
  cybersecurity: ['cyber', 'security', 'infosec'],
  'product design': ['product', 'product design', 'prototyping', 'ux'],
  'ui/ux design': ['ux', 'ui', 'wireframing', 'figma', 'case study', 'design'],
  'robotics and innovation': ['robotics', 'hardware', 'innovation', 'engineering'],
  'technology competitions and hackathons': ['hackathon', 'build sprint', 'civictech', 'tech'],
  'leadership programmes': ['leadership', 'ambassador', 'guild', 'student society'],
  volunteering: ['volunteer', 'volunteering', 'outreach', 'literacy'],
  'community service': ['community', 'service', 'outreach', 'school'],
  'social impact': ['social impact', 'sdg', 'sustainable', 'civic', 'clean energy'],
  'youth development': ['youth', 'mentorship', 'student development'],
  advocacy: ['advocacy', 'policy', 'governance', 'civic'],
  entrepreneurship: ['entrepreneurship', 'venture', 'founder', 'pitch'],
  'business development': ['business', 'strategy', 'brand', 'commercial'],
  startups: ['startup', 'mvp', 'seed', 'incubator', 'accelerator'],
  'creative competitions': ['creative', 'design', 'storytelling', 'competition'],
  'media and communications': ['media', 'communications', 'brand', 'public speaking'],
  'writing and publishing': ['writing', 'publishing', 'editorial', 'brief'],
  'design and creative arts': ['creative arts', 'design', 'portfolio', 'sketching'],
};

export interface PersonalisationInput {
  interests: string[];
  customInterests?: string[];
  institution?: string;
  institutionCity?: string;
  institutionState?: string;
  institutionCountry?: string;
  country?: string;
  state?: string;
  city?: string;
  userLat?: number | null;
  userLng?: number | null;
  radiusKm?: number;
}

export function evaluateOpportunityPersonalisation(
  opp: Opportunity,
  input: PersonalisationInput
): PersonalizedOpportunityItem {
  const geo = deriveOpportunityGeoAndScope(opp);
  const userInterests = deduplicateInterests([
    ...(input.interests || []),
    ...(input.customInterests || []),
  ]);
  const oppHaystack = [
    opp.title,
    opp.summary,
    opp.description,
    opp.category,
    opp.eligibility,
    ...opp.interest_tags,
    ...opp.required_skills,
    ...opp.benefits,
    ...(opp.interest_keywords || []),
  ]
    .join(' ')
    .toLowerCase();

  const matchedInterests: string[] = [];
  for (const interest of userInterests) {
    const key = interest.toLowerCase();
    const synonyms = INTEREST_KEYWORDS_MAP[key] || [key];
    const directCategoryMatch =
      opp.category.toLowerCase().includes(key) ||
      key.includes(opp.category.toLowerCase().replace(/\s*programmes?$/, ''));
    const keywordMatch =
      oppHaystack.includes(key) || synonyms.some((syn) => oppHaystack.includes(syn));
    if (directCategoryMatch || keywordMatch) {
      matchedInterests.push(interest);
    }
  }

  // Institution eligibility check (distinguishes institution-specific vs open national/remote)
  const userInst = (input.institution || '').trim().toLowerCase();
  const userInstEntry = input.institution ? findInstitutionByNameOrId(input.institution) : null;
  const userCountry = (
    input.country ||
    input.institutionCountry ||
    userInstEntry?.country ||
    ''
  )
    .trim()
    .toLowerCase();
  const userState = (
    input.state ||
    input.institutionState ||
    userInstEntry?.state ||
    ''
  )
    .trim()
    .toLowerCase();
  const userCity = (
    input.city ||
    input.institutionCity ||
    userInstEntry?.city ||
    ''
  )
    .trim()
    .toLowerCase();

  let explicitInstitutionMatch = false;
  if (userInst) {
    explicitInstitutionMatch = geo.eligibleInstitutions.some((inst) => {
      const iLower = inst.toLowerCase();
      if (iLower.includes(userInst) || userInst.includes(iLower)) return true;
      if (userInstEntry?.short_name) {
        return new RegExp(`\\b${userInstEntry.short_name}\\b`, 'i').test(inst);
      }
      return false;
    });
  }

  const eligibleForInstitution =
    explicitInstitutionMatch ||
    geo.scope === 'national' ||
    geo.scope === 'international' ||
    geo.scope === 'remote';

  // Location & distance check (NEVER invent distances; only compute km when both coords exist)
  const isRemoteAccessible = opp.mode === 'Online' || opp.mode === 'Hybrid';
  const hasRealUserCoords =
    typeof input.userLat === 'number' && typeof input.userLng === 'number';
  const fallbackUserCoords = hasRealUserCoords
    ? { lat: input.userLat!, lng: input.userLng! }
    : resolveCoordinatesForLocation({
        city: userCity,
        state: userState,
        country: userCountry,
        institution: input.institution,
      });

  let internalDistanceKm: number | null = null;
  if (
    opp.mode !== 'Online' &&
    fallbackUserCoords &&
    geo.lat !== null &&
    geo.lng !== null
  ) {
    internalDistanceKm = haversineDistanceKm(
      fallbackUserCoords.lat,
      fallbackUserCoords.lng,
      geo.lat,
      geo.lng
    );
  }
  const distanceKm: number | null = hasRealUserCoords ? internalDistanceKm : null;

  const radius = input.radiusKm && input.radiusKm > 0 ? input.radiusKm : 80;
  const cityMatch = Boolean(
    userCity &&
      opp.mode !== 'Online' &&
      (geo.city.toLowerCase().includes(userCity) ||
        userCity.includes(geo.city.toLowerCase()) ||
        opp.location.toLowerCase().includes(userCity))
  );
  const stateMatch = Boolean(
    userState &&
      opp.mode !== 'Online' &&
      (geo.state.toLowerCase() === userState ||
        opp.location.toLowerCase().includes(userState.replace('fct ', '')))
  );
  const isPhysicalNearby =
    opp.mode !== 'Online' &&
    (cityMatch ||
      stateMatch ||
      (internalDistanceKm !== null && internalDistanceKm <= radius));

  const eligibleForLocation =
    geo.scope === 'international' ||
    geo.scope === 'remote' ||
    (geo.scope === 'national' &&
      (!userCountry || !geo.country || userCountry === geo.country.toLowerCase())) ||
    isPhysicalNearby;

  // Build grounded explanation reasons
  const reasons: string[] = [];
  if (matchedInterests.length > 0) {
    reasons.push(`Matches your interest in ${matchedInterests.slice(0, 2).join(' & ')}`);
  }
  if (explicitInstitutionMatch && input.institution) {
    reasons.push(`Open to students at ${userInstEntry?.short_name || input.institution}`);
  } else if (geo.scope === 'national' && geo.country === 'Nigeria') {
    reasons.push('Open to students across Nigerian universities');
  } else if (geo.scope === 'international') {
    reasons.push('Open internationally to eligible students');
  }
  if (isPhysicalNearby) {
    if (distanceKm !== null && hasRealUserCoords) {
      reasons.push(
        `In-person venue${geo.city ? ` in ${geo.city}` : ''} (~${distanceKm} km away)`
      );
    } else if (cityMatch && geo.city) {
      reasons.push(`Available in ${geo.city}${geo.state ? `, ${geo.state}` : ''}`);
    } else if (stateMatch && geo.state) {
      reasons.push(`Available in ${geo.state} State`);
    } else if (internalDistanceKm !== null) {
      reasons.push(`In ${geo.city || geo.state || 'your region'}`);
    }
  } else if (opp.mode === 'Online') {
    reasons.push(
      geo.scope === 'national' && geo.country
        ? `Remote opportunity open across ${geo.country}`
        : 'Remote opportunity open from anywhere'
    );
  }

  let score = 0;
  score += matchedInterests.length * 14;
  if (explicitInstitutionMatch) score += 12;
  else if (eligibleForInstitution) score += 4;
  if (isPhysicalNearby) score += 10;
  if (isRemoteAccessible && eligibleForLocation) score += 3;
  if (opp.featured) score += 2;
  if (!opp.is_sample) score += 2;

  return {
    opportunity: opp,
    score,
    reasons: reasons.slice(0, 3),
    distanceKm,
    eligibleForInstitution,
    eligibleForLocation,
    isRemoteAccessible,
    isPhysicalNearby,
  };
}

export function buildPersonalizedDashboard(
  opportunities: Opportunity[],
  input: PersonalisationInput
): PersonalizedDiscoveryBuckets {
  const openOnly = opportunities.filter((o) => o.status === 'published');
  const evaluated = openOnly.map((opp) => evaluateOpportunityPersonalisation(opp, input));

  const recommendedForYou = [...evaluated]
    .filter((item) => item.score > 0 && item.eligibleForLocation)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const hasInterests =
    (input.interests?.length || 0) + (input.customInterests?.length || 0) > 0;
  const byInterests = hasInterests
    ? evaluated
        .filter((item) =>
          item.reasons.some((r) => r.startsWith('Matches your interest in'))
        )
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
    : [];

  const nearby = evaluated
    .filter((item) => item.isPhysicalNearby)
    .sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      return b.score - a.score;
    })
    .slice(0, 6);

  const hasInstitution = Boolean(input.institution?.trim());
  const forInstitution = hasInstitution
    ? evaluated
        .filter((item) => item.eligibleForInstitution)
        .sort((a, b) => {
          const aExplicit = itemExplicitScore(a);
          const bExplicit = itemExplicitScore(b);
          if (aExplicit !== bExplicit) return bExplicit - aExplicit;
          return b.score - a.score;
        })
        .slice(0, 6)
    : [];

  const remote = evaluated
    .filter((item) => item.isRemoteAccessible && item.eligibleForLocation)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return {
    recommendedForYou,
    byInterests,
    nearby,
    forInstitution,
    remote,
  };
}

function itemExplicitScore(item: PersonalizedOpportunityItem): number {
  return item.reasons.some((r) => r.startsWith('Open to students at ')) ? 1 : 0;
}
