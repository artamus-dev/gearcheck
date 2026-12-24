import { inUse, isOwned } from '../../server/src/lists.ts';
import { isOut, lastKnown, type Movement } from '../../server/src/movements.ts';
import { useMovements, useSeen, type Gear, type Place } from './api.ts';
import { count, dateTime } from './format.ts';
import { PlaceTag, Problem } from './ui.tsx';

/** The place as it is named now, or as it was named then if it has been deleted. */
function PlaceThen({ movement: m, places }: { movement: Movement; places: Place[] }) {
  const place = places.find((p) => p.id === m.placeId);
  if (place || m.place === null) return place && <PlaceTag place={place} />;
  return <PlaceTag place={{ id: 0, code: m.code!, name: `${m.place} (deleted)`, color: 'grey' }} />;
}

const what = (m: Movement) =>
  ({
    start: 'Here when tracking began',
    moved: m.place || m.body ? 'Moved here' : 'Place cleared',
    packed: `Packed for ${m.trip}`,
    back: `Back from ${m.trip}`,
    seen: 'Seen here',
    retired: 'Retired',
  })[m.kind];

export function Whereabouts({ item, places }: { item: Gear; places: Place[] }) {
  const movements = useMovements();
  const seen = useSeen();
  if (!movements.data) return <Problem error={movements.error} retry={() => movements.refetch()} />;
  const history = movements.data.filter((m) => m.gearId === item.id);
  const known = lastKnown(history);
  if (!known)
    return !inUse(item) ? null : (
      <p className="whereabouts quiet">
        No location recorded yet. Once this item has a place, every move is saved here.
      </p>
    );
  const out = isOut(known);
  const cleared = history[0] !== known;
  return (
    <section className="whereabouts" aria-labelledby="last-known">
      <h3 id="last-known">Last known location</h3>
      <div className="stored">
        <PlaceThen movement={known} places={places} />
        {known.body && <span>with {known.body}</span>}
      </div>
      <p>
        {what(known)}, {dateTime(known.at)}.
        {cleared && isOwned(item) && ` Its place was cleared ${dateTime(history[0].at)}.`}
        {known.kind === 'back' &&
          item.placeId === null &&
          inUse(item) &&
          ' It has no place yet, so pick one below.'}
      </p>
      {isOwned(item) && (out || item.placeId !== null || item.bodyId !== null) && (
        <button
          type="button"
          className="button"
          disabled={seen.isPending}
          onClick={() => seen.mutate([item.id])}
        >
          {out ? 'It is back' : 'I just saw it there'}
        </button>
      )}
      <Problem error={seen.error} />
      <details>
        <summary>{count(history.length, 'entry', 'entries')} in its history</summary>
        <ol>
          {history.map((m) => (
            <li key={m.id}>
              <span>
                {what(m)}
                {m.body && `, with ${m.body}`}
              </span>
              <PlaceThen movement={m} places={places} />
              <small>{dateTime(m.at)}</small>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
