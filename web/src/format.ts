import type { Gear, Trip, TripInput } from './api.ts';

export const PROTECTION: Record<Gear['protection'], string> = {
  unknown: 'Not known',
  none: 'None',
  resistant: 'Resistant',
  waterproof: 'Waterproof',
};

export const CONDITION: Record<Gear['condition'], string> = {
  new: 'New',
  'like-new': 'Like new',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
};

export const TEMPERATURE: Record<TripInput['weather']['temperature'], string> = {
  cold: 'Cold',
  mild: 'Mild',
  hot: 'Hot and humid',
};
export const RAIN: Record<TripInput['weather']['rain'], string> = {
  dry: 'Dry',
  maybe: 'A chance of rain',
  wet: 'Rain likely',
};
export const weatherText = ({ temperature, rain }: TripInput['weather']) =>
  `${TEMPERATURE[temperature]}, ${RAIN[rain].toLowerCase()}`;

export function pesos(centavos: number) {
  const whole = centavos % 100 === 0;
  return `₱${(centavos / 100).toLocaleString('en-PH', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Reads an amount typed in pesos. */
export const centavos = (typed: string) => Math.round(Number(typed) * 100);

export const weight = (grams: number) =>
  grams < 1000
    ? `${grams} g`
    : `${(grams / 1000).toLocaleString('en-PH', { maximumFractionDigits: 2 })} kg`;

export const number = (n: number) => n.toLocaleString('en-PH');

export const sum = (gear: Gear[]) => gear.reduce((total, g) => total + (g.priceCentavos ?? 0), 0);

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const shortDate = (iso: string) =>
  utc(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
export const longDate = (iso: string) =>
  utc(iso).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** A moment, in the time zone of this device. */
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

/** Today where the user is, as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString('sv-SE');

/** Time since a date in its two largest units, such as "2 years 3 months". */
export function age(iso: string) {
  const [from, now] = [utc(iso), utc(today())];
  const months =
    (now.getUTCFullYear() - from.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - from.getUTCMonth()) -
    Number(now.getUTCDate() < from.getUTCDate());
  if (months < 1)
    return count(Math.max(0, Math.round((now.getTime() - from.getTime()) / 86_400_000)), 'day');
  return [
    months >= 12 && count(Math.floor(months / 12), 'year'),
    months % 12 > 0 && count(months % 12, 'month'),
  ]
    .filter(Boolean)
    .join(' ');
}

export function isOver(trip: Trip) {
  const end = utc(trip.startDate);
  end.setUTCDate(end.getUTCDate() + trip.plan.days - 1);
  return end.toISOString().slice(0, 10) < today();
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
