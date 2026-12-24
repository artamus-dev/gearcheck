import type { TripInput } from './api.ts';

type Weather = TripInput['weather'];
type Season = [temperature: Weather['temperature'], rain: Weather['rain']];

/** Usual weather by month, January first. General assumptions, not a forecast. */
const year = (months: string, seasons: Record<string, Season>) =>
  [...months].map((m) => seasons[m]);

export const REGIONS: Record<string, { label: string; months: Season[] }> = {
  'ph-lowland': {
    label: 'Philippines, lowlands and coast',
    months: year('cchhhwwwwwmc', {
      c: ['mild', 'dry'],
      h: ['hot', 'dry'],
      w: ['hot', 'wet'],
      m: ['hot', 'maybe'],
    }),
  },
  'ph-highland': {
    label: 'Philippines, highlands (Baguio, Sagada)',
    months: year('cccmwwwwwwmc', { c: ['mild', 'dry'], m: ['mild', 'maybe'], w: ['mild', 'wet'] }),
  },
  tropical: {
    label: 'Elsewhere in the tropics',
    months: year('hhhhhhhhhhhh', { h: ['hot', 'maybe'] }),
  },
  north: {
    label: 'Four seasons, north (Japan, Korea, Europe)',
    months: year('wwwsshhhhssw', {
      w: ['cold', 'maybe'],
      s: ['mild', 'maybe'],
      h: ['hot', 'maybe'],
    }),
  },
  south: {
    label: 'Four seasons, south (Australia, New Zealand)',
    months: year('hhssswwwsssh', { w: ['cold', 'maybe'], s: ['mild', 'maybe'], h: ['hot', 'dry'] }),
  },
  desert: {
    label: 'Desert',
    months: year('mmmhhhhhhhmm', { m: ['mild', 'dry'], h: ['hot', 'dry'] }),
  },
};

export function usualWeather(region: string, date: string): Weather {
  const [temperature, rain] = REGIONS[region].months[Number(date.slice(5, 7)) - 1];
  return { temperature, rain };
}
