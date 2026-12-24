import { CheckIcon, WarningIcon, XIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  useAddItem,
  useDeleteTrip,
  useGear,
  usePackItem,
  usePlaces,
  useRemakeTrip,
  useRemoveItem,
  useTrips,
  type Gear,
  type Place,
  type Trip,
} from './api.ts';
import { count, longDate, weatherText } from './format.ts';
import { groupByPlace, type Stop } from './places.ts';
import { ConfirmButton, Loading, PageHead, PlaceTag, Problem, useShared } from './ui.tsx';

export function TripPage() {
  const id = Number(useParams().id);
  const trips = useTrips();
  const gear = useGear();
  const places = usePlaces();
  const error = trips.error ?? gear.error ?? places.error;
  if (error)
    return (
      <Problem error={error} retry={() => [trips, gear, places].forEach((q) => q.refetch())} />
    );
  if (!trips.data || !gear.data || !places.data) return <Loading />;
  const trip = trips.data.find((t) => t.id === id);
  if (!trip)
    return (
      <>
        <PageHead title="Trip not found" />
        <p>
          It may have been deleted on another device. <Link to="/trips">See all trips</Link>.
        </p>
      </>
    );
  return <Packing trip={trip} gear={gear.data} places={places.data} />;
}

const stopId = (stop: Stop) => `place-${stop.place?.id ?? 'none'}`;
const isPacked = (stop: Stop) => stop.items.every((i) => i.packed);

function Packing({ trip, gear, places }: { trip: Trip; gear: Gear[]; places: Place[] }) {
  const navigate = useNavigate();
  const pack = usePackItem(trip.id);
  const add = useAddItem(trip.id);
  const removeItem = useRemoveItem(trip.id);
  const remake = useRemakeTrip();
  const remove = useDeleteTrip();
  const stops = groupByPlace(trip, gear, places);
  const packed = trip.items.filter((i) => i.packed).length;
  const { setNotice } = useShared();

  const takeOff = ({ gear: g, reason, packed }: Stop['items'][number]) =>
    removeItem.mutate(g.id, {
      onSuccess: () =>
        setNotice(
          <p>
            Took {g.name} off the list.{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                add.mutate({ gearId: g.id, reason, packed });
                setNotice(null);
              }}
            >
              Undo
            </button>
          </p>,
          true,
        ),
    });

  // On a phone the route is wider than the screen, so keep the next place to visit in view.
  const route = useRef<HTMLOListElement>(null);
  const next = stops.findIndex((stop) => !isPacked(stop));
  useEffect(() => {
    const showNext = () => {
      const stop = route.current?.children[next] as HTMLElement | undefined;
      route.current?.scrollTo({ left: stop ? stop.offsetLeft - 24 : 0 });
    };
    showNext();
    // The chips widen when the code font arrives.
    void document.fonts.ready.then(showNext);
  }, [next]);

  return (
    <>
      <PageHead title={trip.name} />
      <p className="trip-facts">
        {longDate(trip.startDate)}, {count(trip.plan.days, 'day')}. {weatherText(trip.plan.weather)}
        .
      </p>
      <Problem
        error={pack.error ?? add.error ?? removeItem.error ?? remake.error ?? remove.error}
      />

      <nav className="route" aria-label="Places to visit">
        <strong role="status">
          {trip.items.length > 0 && packed === trip.items.length
            ? 'All packed'
            : `${packed} of ${trip.items.length} packed`}
        </strong>
        <ol ref={route}>
          {stops.map((stop) => (
            <li
              key={stopId(stop)}
              data-done={isPacked(stop) || undefined}
              data-unknown={!stop.place || undefined}
            >
              <a href={`#${stopId(stop)}`}>
                {stop.place?.code ?? '?'}
                <span className="sr">
                  {stop.place?.name ?? 'No place yet'}
                  {isPacked(stop) && ', packed'}
                </span>
                {isPacked(stop) ? (
                  <CheckIcon aria-hidden weight="bold" />
                ) : (
                  <span className="left">{stop.items.filter((i) => !i.packed).length}</span>
                )}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <div className="packing">
        <div className="stops">
          {trip.gaps.length > 0 && (
            <section className="gaps" aria-labelledby="gaps">
              <WarningIcon aria-hidden weight="fill" />
              <div>
                <h2 id="gaps">Check this kit</h2>
                <ul>
                  {trip.gaps.map((gap) => (
                    <li key={gap}>{gap}</li>
                  ))}
                </ul>
              </div>
            </section>
          )}
          {!stops.length && (
            <div className="sheet empty-state">
              <h2>Nothing on this list</h2>
              <p>Add gear yourself, or make a new list.</p>
            </div>
          )}
          {stops.map((stop) => (
            <section
              key={stopId(stop)}
              id={stopId(stop)}
              className="tag stop"
              data-done={isPacked(stop) || undefined}
              aria-labelledby={`${stopId(stop)}-name`}
            >
              <header>
                <span className={stop.place ? 'big-code' : 'big-code none'} aria-hidden="true">
                  {stop.place?.code ?? '?'}
                </span>
                <h2 id={`${stopId(stop)}-name`}>{stop.place?.name ?? 'No place yet'}</h2>
                <strong>
                  {isPacked(stop)
                    ? 'Packed'
                    : `${stop.items.filter((i) => i.packed).length} of ${stop.items.length}`}
                </strong>
              </header>
              <ul>
                {stop.items.map((item) => {
                  const { gear: g, reason, packed } = item;
                  return (
                    <li key={g.id} data-packed={packed || undefined}>
                      <label>
                        <input
                          type="checkbox"
                          checked={packed}
                          onChange={(e) => pack.mutate({ gearId: g.id, packed: e.target.checked })}
                        />
                        <span className="words">
                          <strong>{g.name}</strong>
                          <small>{reason}</small>
                        </span>
                      </label>
                      <button
                        type="button"
                        className="icon-button"
                        title="Take off the list"
                        onClick={() => takeOff(item)}
                      >
                        <XIcon aria-hidden />
                        <span className="sr">Take {g.name} off the list</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <aside>
          {trip.checks.length > 0 && (
            <section>
              <h2>Before you leave</h2>
              <ul className="checks">
                {trip.checks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            </section>
          )}
          <AddMore
            trip={trip}
            gear={gear}
            places={places}
            pending={add.isPending}
            onAdd={(gearId) => add.mutate({ gearId })}
          />
          {trip.leftBehind.length > 0 && (
            <section>
              <h2>Staying home</h2>
              <ul className="home">
                {trip.leftBehind.map(({ gearId, reason }) => {
                  const g = gear.find((x) => x.id === gearId);
                  return (
                    g && (
                      <li key={gearId}>
                        <span className="words">
                          <strong>{g.name}</strong>
                          <small>{reason}</small>
                        </span>
                        <button
                          type="button"
                          className="button"
                          disabled={add.isPending}
                          onClick={() => add.mutate({ gearId })}
                        >
                          Bring<span className="sr"> {g.name}</span>
                        </button>
                      </li>
                    )
                  );
                })}
              </ul>
            </section>
          )}
          <section>
            <h2>About this list</h2>
            <p>{trip.summary}</p>
            <p className="quiet small">
              {trip.source === 'model'
                ? 'Chosen by a language model from your inventory. Look it over before you go.'
                : 'The language model was not available, so the built-in rules made this list.'}
            </p>
            <div className="actions">
              <ConfirmButton
                label={remake.isPending ? 'Making a new list' : 'Make a new list'}
                confirm="Replace this list"
                pending={remake.isPending}
                onConfirm={() => remake.mutate(trip.id)}
              />
              <ConfirmButton
                label="Delete trip"
                confirm="Delete for good"
                pending={remove.isPending}
                onConfirm={() =>
                  remove.mutate(trip.id, { onSuccess: () => navigate('/trips', { replace: true }) })
                }
              />
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

function AddMore(props: {
  trip: Trip;
  gear: Gear[];
  places: Place[];
  pending: boolean;
  onAdd: (gearId: number) => void;
}) {
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const listed = new Set(props.trip.items.map((i) => i.gearId));
  const found = words.length
    ? props.gear
        .filter(
          (g) =>
            !listed.has(g.id) &&
            words.every((w) => `${g.name} ${g.brand}`.toLowerCase().includes(w)),
        )
        .slice(0, 6)
    : [];
  return (
    <section>
      <h2>Add something else</h2>
      <label className="field">
        <span>Search your gear</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tripod"
        />
      </label>
      {words.length > 0 && !found.length && (
        <p className="quiet">Nothing left in your gear matches.</p>
      )}
      {found.length > 0 && (
        <ul className="home">
          {found.map((g) => (
            <li key={g.id}>
              <span className="words">
                <strong>{g.name}</strong>
                <PlaceTag place={props.places.find((p) => p.id === g.placeId)} />
              </span>
              <button
                type="button"
                className="button"
                disabled={props.pending}
                onClick={() => {
                  props.onAdd(g.id);
                  setQuery('');
                }}
              >
                Add<span className="sr"> {g.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
