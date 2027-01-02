/** Time zone helpers, so a lead is contacted inside their own working day. */

const CITY_ZONES: Record<string, string> = {
  // India
  pune: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', 'new delhi': 'Asia/Kolkata', delhi: 'Asia/Kolkata', gurugram: 'Asia/Kolkata',
  gurgaon: 'Asia/Kolkata', bengaluru: 'Asia/Kolkata', bangalore: 'Asia/Kolkata', hyderabad: 'Asia/Kolkata', chennai: 'Asia/Kolkata',
  kolkata: 'Asia/Kolkata', kochi: 'Asia/Kolkata', ahmedabad: 'Asia/Kolkata', jaipur: 'Asia/Kolkata', india: 'Asia/Kolkata',
  // Europe
  london: 'Europe/London', paris: 'Europe/Paris', madrid: 'Europe/Madrid', berlin: 'Europe/Berlin', milan: 'Europe/Rome',
  rome: 'Europe/Rome', stockholm: 'Europe/Stockholm', amsterdam: 'Europe/Amsterdam', dublin: 'Europe/Dublin',
  // Americas
  'new york': 'America/New_York', boston: 'America/New_York', toronto: 'America/Toronto', chicago: 'America/Chicago',
  'san francisco': 'America/Los_Angeles', 'los angeles': 'America/Los_Angeles', seattle: 'America/Los_Angeles', vancouver: 'America/Vancouver',
  // Asia Pacific and Middle East
  singapore: 'Asia/Singapore', dubai: 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai', tokyo: 'Asia/Tokyo', sydney: 'Australia/Sydney',
  melbourne: 'Australia/Melbourne', 'hong kong': 'Asia/Hong_Kong',
};

/** The zones a person can pick for a lead. */
export const TIMEZONE_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'Asia/Kolkata', label: 'India (Kolkata)' },
  { id: 'Asia/Dubai', label: 'Dubai' },
  { id: 'Asia/Singapore', label: 'Singapore' },
  { id: 'Asia/Tokyo', label: 'Tokyo' },
  { id: 'Australia/Sydney', label: 'Sydney' },
  { id: 'Europe/London', label: 'London' },
  { id: 'Europe/Paris', label: 'Paris, Madrid, Berlin, Rome' },
  { id: 'Europe/Stockholm', label: 'Stockholm' },
  { id: 'America/New_York', label: 'New York' },
  { id: 'America/Chicago', label: 'Chicago' },
  { id: 'America/Los_Angeles', label: 'Los Angeles' },
  { id: 'America/Vancouver', label: 'Vancouver' },
];

export function workspaceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** The zone for a place such as "Paris" or "Pune, India". Undefined when the place is not known. */
export function zoneForLocation(location?: string): string | undefined {
  if (!location) return undefined;
  const text = location.toLowerCase();
  const hit = Object.keys(CITY_ZONES)
    .sort((a, b) => b.length - a.length)
    .find(city => text.includes(city));
  return hit ? CITY_ZONES[hit] : undefined;
}

export interface ZonedParts {
  year: number;
  month: number; // 0 to 11
  day: number;
  hour: number;
  minute: number;
  /** 0 is Sunday. */
  weekday: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short',
    });
    formatters.set(zone, f);
  }
  return f;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** The wall-clock parts of an instant in a zone. */
export function zonedParts(date: Date, zone: string): ZonedParts {
  const p: Record<string, string> = {};
  for (const part of formatter(zone).formatToParts(date)) p[part.type] = part.value;
  return {
    year: Number(p.year),
    month: Number(p.month) - 1,
    day: Number(p.day),
    hour: Number(p.hour) % 24,
    minute: Number(p.minute),
    weekday: WEEKDAYS.indexOf(p.weekday),
  };
}

/** The instant at which the wall clock in `zone` reads the given date and time. */
export function zonedToDate(year: number, month: number, day: number, hour: number, minute: number, zone: string): Date {
  let guess = Date.UTC(year, month, day, hour, minute);
  // Two passes settle the offset, including across daylight saving changes.
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(guess), zone);
    const shown = Date.UTC(p.year, p.month, p.day, p.hour, p.minute);
    guess += Date.UTC(year, month, day, hour, minute) - shown;
  }
  return new Date(guess);
}

/** A readable name for a zone, such as "Paris". */
export function zoneCity(zone: string): string {
  const option = TIMEZONE_OPTIONS.find(o => o.id === zone);
  if (zone === 'Asia/Kolkata') return 'India';
  if (option && !option.label.includes(',') && !option.label.includes('(')) return option.label;
  return (zone.split('/')[1] || zone).replace(/_/g, ' ');
}

/** The time of day in a zone, for example "2:30 PM". */
export function timeIn(date: Date, zone: string): string {
  return date.toLocaleTimeString('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' });
}
