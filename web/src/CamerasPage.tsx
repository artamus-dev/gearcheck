import { PlusIcon, XIcon } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { hasShutter } from '../../server/src/kit.ts';
import { isOwned } from '../../server/src/lists.ts';
import { lastKnownByItem } from '../../server/src/movements.ts';
import { shotsPerMonth } from '../../server/src/shutter.ts';
import {
  useAddReading,
  useGear,
  useMovements,
  usePlaces,
  useReadings,
  useRemoveReading,
  useTrips,
  type Gear,
  type Place,
  type Reading,
  type Trip,
} from './api.ts';
import { age, CONDITION, count, isOver, longDate, number, shortDate, today } from './format.ts';
import { HideAmounts, Loading, Money, PageHead, Problem, Stored, useShared } from './ui.tsx';

export function CamerasPage() {
  const gear = useGear();
  const places = usePlaces();
  const trips = useTrips();
  const readings = useReadings();
  const queries = [gear, places, trips, readings];
  const error = queries.find((q) => q.error)?.error;

  const list = () => {
    if (error) return <Problem error={error} retry={() => queries.forEach((q) => q.refetch())} />;
    if (!gear.data || !places.data || !trips.data || !readings.data) return <Loading />;
    const everOwned = gear.data.filter((g) => g.category === 'camera');
    const cameras = everOwned
      .filter(isOwned)
      .sort(
        (a, b) =>
          Number(hasShutter(b)) - Number(hasShutter(a)) ||
          (b.priceCentavos ?? 0) - (a.priceCentavos ?? 0),
      );
    const retired = everOwned.length - cameras.length;
    const past = retired > 0 && (
      <p className="past">
        <Link to="/gear?category=camera&show=retired">{count(retired, 'retired camera')}</Link>
      </p>
    );
    if (!cameras.length)
      return (
        <div className="sheet empty-state">
          <h2>No cameras yet</h2>
          <p>Gear in the Cameras category shows up here with its age and shutter count.</p>
          <Link className="button" to="/gear?edit=new">
            Add gear
          </Link>
          {past}
        </div>
      );
    return (
      <>
        <div className="cameras">
          {cameras.map((camera) => (
            <Camera
              key={camera.id}
              camera={camera}
              gear={gear.data}
              places={places.data}
              trips={trips.data}
              readings={readings.data.filter((r) => r.gearId === camera.id)}
            />
          ))}
        </div>
        {past}
      </>
    );
  };

  return (
    <>
      <PageHead title="Cameras">
        <HideAmounts />
        <Link className="button primary" to="/gear?edit=new">
          <PlusIcon aria-hidden weight="bold" />
          Add gear
        </Link>
      </PageHead>
      {list()}
    </>
  );
}

function Camera(props: {
  camera: Gear;
  gear: Gear[];
  places: Place[];
  trips: Trip[];
  readings: Reading[];
}) {
  const { camera, gear, places, trips, readings } = props;
  const known = lastKnownByItem(useMovements().data ?? []).get(camera.id);
  const inside = gear.filter((g) => g.bodyId === camera.id);
  const next = trips.find((t) => !isOver(t) && t.items.some((i) => i.gearId === camera.id));
  const id = `camera-${camera.id}`;
  return (
    <section className="sheet camera" aria-labelledby={id}>
      <header>
        <h2 id={id}>{camera.name}</h2>
        <Link className="button" to={`/gear?edit=${camera.id}`}>
          Edit<span className="sr"> {camera.name}</span>
        </Link>
        <Stored item={camera} gear={gear} places={places} known={known} />
      </header>
      <dl>
        <div>
          <dt>Age</dt>
          <dd>
            {camera.purchaseDate ? (
              <>
                {age(camera.purchaseDate)}
                <small>since {shortDate(camera.purchaseDate)}</small>
              </>
            ) : (
              <span className="quiet">No purchase date</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Paid</dt>
          <dd>
            <Money centavos={camera.priceCentavos} />
          </dd>
        </div>
        <div>
          <dt>Condition</dt>
          <dd>{CONDITION[camera.condition]}</dd>
        </div>
        <div>
          <dt>Serial number</dt>
          <dd>{camera.serialNumber || <span className="quiet">Not recorded</span>}</dd>
        </div>
        <div>
          <dt>Stored with it</dt>
          <dd>
            {inside.length ? (
              <ul>
                {inside.map((g) => (
                  <li key={g.id}>{g.name}</li>
                ))}
              </ul>
            ) : (
              <span className="quiet">Nothing</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Next trip</dt>
          <dd>
            {next ? (
              <Link to={`/trips/${next.id}`}>{next.name}</Link>
            ) : (
              <span className="quiet">None planned</span>
            )}
          </dd>
        </div>
      </dl>
      {hasShutter(camera) && <Shutter camera={camera} readings={readings} />}
    </section>
  );
}

function Shutter({ camera, readings }: { camera: Gear; readings: Reading[] }) {
  const add = useAddReading(camera.id);
  const remove = useRemoveReading();
  const { setNotice } = useShared();
  const [shots, setShots] = useState('');
  const [date, setDate] = useState(today);
  const last = readings[0];
  const pace = shotsPerMonth(readings, camera.purchaseDate);
  const life = camera.shutterLife;
  const used = last && life ? last.count / life : null;

  const save = (event: FormEvent) => {
    event.preventDefault();
    add.mutate({ date, count: Number(shots) }, { onSuccess: () => setShots('') });
  };
  const takeOut = (reading: Reading) =>
    remove.mutate(reading.id, {
      onSuccess: () =>
        setNotice(
          <p>
            Removed the count of {number(reading.count)}.{' '}
            <button
              type="button"
              className="link"
              onClick={() => {
                add.mutate({ date: reading.date, count: reading.count });
                setNotice(null);
              }}
            >
              Undo
            </button>
          </p>,
          true,
        ),
    });

  return (
    <div className="shutter">
      <h3>Shutter count</h3>
      {last ? (
        <>
          <p className="shots">
            <strong>{number(last.count)}</strong> on {longDate(last.date)}
          </p>
          {used !== null && (
            <div className="life">
              <span className="bar" aria-hidden="true">
                <i style={{ inlineSize: `${Math.min(used, 1) * 100}%` }} />
              </span>
              <p>
                {Math.round(used * 100)}% of the {number(life!)} shots it is rated for
              </p>
            </div>
          )}
          <ul className="facts">
            {pace !== null && pace >= 1 && <li>About {number(Math.round(pace))} shots a month</li>}
            {pace !== null && pace >= 1 && life !== null && last.count < life && (
              <li>Reaches its rating in about {years((life - last.count) / pace)} at this pace</li>
            )}
            {camera.priceCentavos !== null && last.count > 0 && (
              <li>
                <Money centavos={Math.round(camera.priceCentavos / last.count)} /> paid per shot so
                far
              </li>
            )}
          </ul>
        </>
      ) : (
        <p className="quiet">
          No count yet. Enter one now and then to see how fast the shutter wears.
        </p>
      )}
      <form onSubmit={save}>
        <label>
          <span>Count</span>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            max="10000000"
            step="1"
            required
            value={shots}
            onChange={(e) => setShots(e.target.value)}
          />
        </label>
        <label>
          <span>Read on</span>
          <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="button primary" disabled={add.isPending}>
          {add.isPending ? 'Saving' : 'Save count'}
        </button>
      </form>
      <Problem error={add.error ?? remove.error} />
      {readings.length > 0 && (
        <details>
          <summary>{count(readings.length, 'saved count')}</summary>
          <ul>
            {readings.map((r) => (
              <li key={r.id}>
                <span>{shortDate(r.date)}</span>
                <strong>{number(r.count)}</strong>
                <button type="button" className="icon-button" onClick={() => takeOut(r)}>
                  <XIcon aria-hidden />
                  <span className="sr">Remove the count from {shortDate(r.date)}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const years = (months: number) =>
  months < 24
    ? count(Math.max(1, Math.round(months)), 'month')
    : `${Math.round(months / 12)} years`;
