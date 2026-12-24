import { PlusIcon } from '@phosphor-icons/react';
import { Link } from 'react-router';
import { useGear, usePlaces, useTrips, type Trip } from './api.ts';
import { count, isOver, longDate, weatherText } from './format.ts';
import { groupByPlace } from './places.ts';
import { Loading, PageHead, PlaceTag, Problem } from './ui.tsx';

export function TripsPage() {
  const trips = useTrips();
  const ahead = trips.data?.filter((t) => !isOver(t)) ?? [];
  const past = trips.data?.filter(isOver).reverse() ?? [];
  return (
    <>
      <PageHead title="Trips">
        <Link className="button primary" to="/trips/new">
          <PlusIcon aria-hidden weight="bold" />
          Plan a trip
        </Link>
      </PageHead>
      {trips.error ? (
        <Problem error={trips.error} retry={() => trips.refetch()} />
      ) : !trips.data ? (
        <Loading rows={3} />
      ) : (
        <div className={past.length ? 'trips split' : 'trips'}>
          <div>
            {ahead.length ? (
              <TripList trips={ahead} />
            ) : (
              <div className="sheet empty-state">
                <h2>No trip coming up</h2>
                <p>
                  Four short questions turn your next outing into a packing list from the gear you
                  own.
                </p>
              </div>
            )}
          </div>
          {past.length > 0 && (
            <div>
              <h2 className="section">Past trips</h2>
              <TripList trips={past} />
            </div>
          )}
        </div>
      )}
    </>
  );
}

function TripList({ trips }: { trips: Trip[] }) {
  const gear = useGear().data;
  const places = usePlaces().data;
  return (
    <ul className="sheet trip-list">
      {trips.map((trip) => {
        const packed = trip.items.filter((i) => i.packed).length;
        return (
          <li key={trip.id}>
            <div>
              <h3>
                <Link to={`/trips/${trip.id}`}>{trip.name}</Link>
              </h3>
              <p className="quiet">
                {longDate(trip.startDate)}, {count(trip.plan.days, 'day')}.{' '}
                {weatherText(trip.plan.weather)}.
              </p>
              <p className="trip-places">
                {gear &&
                  places &&
                  groupByPlace(trip, gear, places).map(({ place }) => (
                    <PlaceTag key={place?.id ?? 0} place={place} compact />
                  ))}
              </p>
            </div>
            <strong className={packed === trip.items.length ? 'packed' : undefined}>
              {packed === trip.items.length
                ? 'All packed'
                : `${packed} of ${trip.items.length} packed`}
            </strong>
          </li>
        );
      })}
    </ul>
  );
}
