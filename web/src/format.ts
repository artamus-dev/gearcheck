import type { Gear, Trip, TripInput } from './api.ts';

export const CATEGORY: Record<Gear['category'], string> = {
  camera: 'Cameras',
  lens: 'Lenses',
  accessory: 'Accessories',
  storage: 'Memory cards',
  lighting: 'Lighting',
  audio: 'Audio',
  other: 'Other',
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

/** Today where the user is, as YYYY-MM-DD. */
export const today = () => new Date().toLocaleDateString('sv-SE');

export function isOver(trip: Trip) {
  const end = utc(trip.startDate);
  end.setUTCDate(end.getUTCDate() + trip.plan.days - 1);
  return end.toISOString().slice(0, 10) < today();
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
