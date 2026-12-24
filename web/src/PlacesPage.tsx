import { CheckIcon } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { needsPlace, PLACE_COLORS, type PlaceColor } from '../../server/src/lists.ts';
import { useDeletePlace, useGear, usePlaces, useSavePlace, type Gear, type Place } from './api.ts';
import { count, sum } from './format.ts';
import { suggestCode } from './places.ts';
import {
  ConfirmButton,
  HideAmounts,
  Loading,
  Money,
  PageHead,
  Plate,
  Problem,
  useWide,
} from './ui.tsx';

export function PlacesPage() {
  const gear = useGear();
  const places = usePlaces();
  const [editing, setEditing] = useState<number | null>(null);
  const error = gear.error ?? places.error;

  const list = () => {
    if (error)
      return <Problem error={error} retry={() => [gear, places].forEach((q) => q.refetch())} />;
    if (!gear.data || !places.data) return <Loading />;
    const lost = gear.data.filter(needsPlace);
    return (
      <div className="places">
        <ul className="sheet place-list">
          {places.data.map((place) =>
            editing === place.id ? (
              <li key={place.id} className="editing">
                <PlaceForm place={place} places={places.data} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <PlaceRow
                key={place.id}
                place={place}
                gear={gear.data.filter((g) => g.placeId === place.id)}
                onEdit={() => setEditing(place.id)}
              />
            ),
          )}
          {lost.length > 0 && <PlaceRow gear={lost} />}
          {!places.data.length && !lost.length && (
            <li className="hint">No places yet. Add the first one.</li>
          )}
        </ul>
        <section className="sheet add-place" aria-labelledby="add-place">
          <h2 id="add-place">Add a place</h2>
          <p className="quiet">
            A cabinet, a shelf, a drawer, a bag. The code is what you look for on packing lists, so
            you could label the real thing with it.
          </p>
          <PlaceForm key={places.data.length} places={places.data} />
        </section>
      </div>
    );
  };

  return (
    <>
      <PageHead title="Places">
        <HideAmounts />
      </PageHead>
      {list()}
    </>
  );
}

function PlaceRow({ place, gear, onEdit }: { place?: Place; gear: Gear[]; onEdit?: () => void }) {
  const listed = useWide() ? 24 : 3;
  return (
    <li>
      <Plate place={place} />
      <div className="place-about">
        <h2>{place?.name ?? 'No place yet'}</h2>
        <p className="quiet">
          {gear.length ? (
            <>
              {count(gear.length, 'item')}, <Money centavos={sum(gear)} />
            </>
          ) : (
            'Empty'
          )}
        </p>
        {gear.length > 0 && (
          <ul className="contents">
            {gear.slice(0, listed).map((g) => (
              <li key={g.id}>{g.name}</li>
            ))}
            {gear.length > listed && <li className="quiet">and {gear.length - listed} more</li>}
          </ul>
        )}
      </div>
      <div className="actions">
        {gear.length > 0 && (
          <Link
            className="button"
            to={place ? `/gear?place=${place.id}&show=all` : '/gear?place=none'}
          >
            {place ? 'Show gear' : 'Assign places'}
          </Link>
        )}
        {onEdit && (
          <button type="button" className="button" onClick={onEdit}>
            Edit<span className="sr"> {place?.name}</span>
          </button>
        )}
      </div>
    </li>
  );
}

function PlaceForm({
  place,
  places,
  onDone,
}: {
  place?: Place;
  places: Place[];
  onDone?: () => void;
}) {
  const save = useSavePlace();
  const remove = useDeletePlace();
  const [name, setName] = useState(place?.name ?? '');
  const [typed, setTyped] = useState<string | null>(place?.code ?? null);
  const taken = places.filter((p) => p.id !== place?.id).map((p) => p.code);
  const [color, setColor] = useState<PlaceColor>(
    place?.color ??
      PLACE_COLORS.find((c) => !places.some((p) => p.color === c)) ??
      PLACE_COLORS[places.length % PLACE_COLORS.length],
  );
  const code = typed ?? suggestCode(name, taken);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ id: place?.id, name, code, color }, { onSuccess: onDone });
  };
  return (
    <form className="place-form" onSubmit={submit}>
      <label>
        <span>Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Dry cabinet"
          required
          maxLength={80}
          autoFocus={Boolean(place)}
        />
      </label>
      <label className="code-field">
        <span>Code</span>
        <input
          value={code}
          onChange={(e) => setTyped(e.target.value.toUpperCase())}
          required
          pattern="[A-Z0-9]{3}"
          maxLength={3}
          title="Exactly three letters or digits"
          autoComplete="off"
        />
      </label>
      <fieldset>
        <legend>Color</legend>
        <div className="swatches">
          {PLACE_COLORS.map((c) => (
            <label key={c} data-color={c} title={c[0].toUpperCase() + c.slice(1)}>
              <input
                type="radio"
                name={`color-${place?.id ?? 'new'}`}
                checked={color === c}
                onChange={() => setColor(c)}
              />
              <span className="sr">{c}</span>
              {color === c && <CheckIcon aria-hidden weight="bold" />}
            </label>
          ))}
        </div>
      </fieldset>
      <Problem error={save.error ?? remove.error} />
      <footer>
        <button className="button primary" disabled={save.isPending}>
          {save.isPending ? 'Saving' : place ? 'Save place' : 'Add place'}
        </button>
        {place && (
          <>
            <button type="button" className="button" onClick={onDone}>
              Cancel
            </button>
            <ConfirmButton
              label="Delete"
              confirm="Delete place, keep its gear"
              pending={remove.isPending}
              onConfirm={() => remove.mutate(place.id, { onSuccess: onDone })}
            />
          </>
        )}
      </footer>
    </form>
  );
}
